import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType, addNotification } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, doc, getDoc, getDocs, updateDoc, deleteDoc, where } from 'firebase/firestore';
import { Card, CardContent } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { PaginationControl } from '../../../components/ui/pagination-control';
import { cn, isZakhoBranch } from "@/lib/utils";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Cell,
  CartesianGrid,
  Legend
} from 'recharts';
import { 
  Activity,
  Beaker, 
  Search, 
  FileCheck, 
  Clock, 
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Plus,
  Minus,
  Pencil,
  Trash2,
  Eye,
  MoreVertical,
  Hash,
  AlertCircle,
  ChevronDown,
  Building2,
  MapPin,
  Calendar,
  UserCheck,
  X,
  Construction,
  Layers,
  FileText,
  Receipt,
  Hourglass,
  Archive,
  Sparkles
} from 'lucide-react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogTrigger
} from "../../../components/ui/dialog";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "../../../components/ui/select";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { getPermissions } from '../../lib/permissions';
import { Label } from "../../../components/ui/label";
import { SampleDetailsDialog } from './sample-details-dialog';

interface Sample {
  id: string;
  labCode: string;
  testCode?: string;
  resultName?: string;
  receivedDate: string;
  companyName: string;
  projectName: string;
  testName: string;
  station?: string;
  layer?: string;
  status: 'pending' | 'processing' | 'completed';
  departmentId: string;
  departmentName: string;
  createdAt: any;
  branchName?: string;
  branchCode?: string;
  branchId?: string;
  testNumber?: string;
  reportDate?: string;
}

const CustomChartTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 p-2.5 rounded-xl shadow-lg text-right font-sans" dir="rtl">
        <p className="text-[12px] font-black text-slate-950 dark:text-slate-50 mb-1">{data.name}</p>
        <div className="flex items-center gap-1.5 justify-end">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: data.color }} />
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            ژمارەیا نمونەیان: <span className="font-black text-slate-900 dark:text-slate-50 font-mono">{data.value}</span>
          </p>
        </div>
      </div>
    );
  }
  return null;
};

export function SectionSamplesView({ 
  currentUserProfile, 
  departmentId, 
  departmentName 
}: { 
  currentUserProfile: any, 
  departmentId: string, 
  departmentName: string 
}) {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showPerformanceChart, setShowPerformanceChart] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedSampleForDetails, setSelectedSampleForDetails] = useState<Sample | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    resultName: '',
    labCode: '',
    companyName: '',
    projectName: '',
    testNumber: '',
    price: '',
    reportDate: new Date().toISOString().split('T')[0],
    isRetest: false,
    retestLabCode: '',
  });

  const [showRetestSuggestions, setShowRetestSuggestions] = useState(false);
  const [payments, setPayments] = useState<Record<string, boolean>>({});
  
  // Data for adding samples
  const [companies, setCompanies] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [workers, setWorkers] = useState<{id: string, name: string}[]>([]);
  const [isSampleDialogOpen, setIsSampleDialogOpen] = useState(false);
  const [sampleErrors, setSampleErrors] = useState<Record<string, string>>({});
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [editingSample, setEditingSample] = useState<any | null>(null);

  const [newSample, setNewSample] = useState({
    labCode: '',
    receivedDate: new Date().toISOString().split('T')[0],
    companyId: '',
    companyName: '',
    projectId: '',
    projectName: '',
    branchId: '',
    branchName: '',
    branchCode: '',
    testLocation: '',
    departmentId: departmentId,
    departmentName: departmentName,
    testId: '',
    testName: '',
    castingDate: '',
    reportDate: new Date().toISOString().split('T')[0],
    testCount: 1,
    workerName: '',
    workerId: '',
    supervisorId: '',
    supervisorName: '',
    station: '',
    layer: '',
    isRetest: false,
    retestLabCode: '',
  });

  const isCubeTest = (tName?: string, dName?: string) => {
    const deptN = (dName || departmentName || '').toLowerCase();
    const testN = (tName || '').toLowerCase();
    
    const isCubeType = testN.includes('مکعب') || 
                       testN.includes('مكعب') || 
                       testN.includes('cube') || 
                       testN.includes('cubes') ||
                       testN.includes('قالب') ||
                       deptN.includes('مکعب') ||
                       deptN.includes('مكعب') ||
                       deptN.includes('cube') ||
                       deptN.includes('cubes') ||
                       deptN.includes('قالب');
                       
    return isCubeType;
  };
  
  const isActionableDepartment = true;

  useEffect(() => {
    if (!currentUserProfile) return;
    const branches = currentUserProfile?.allowedBranches || [];
    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

    let q = query(collection(db, 'payments'));
    if (!isAdmin) {
      if (branches.length === 0) {
        setPayments({});
        return;
      }
      q = query(collection(db, 'payments'), where('branchId', 'in', branches));
    }

    const unsubPayments = onSnapshot(q, (snapshot) => {
      const payMap: Record<string, boolean> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.labCode) {
          payMap[data.labCode] = data.status === 'paid';
        }
      });
      setPayments(payMap);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments');
    });
    return () => unsubPayments();
  }, [currentUserProfile?.uid]);

  // Fetch all necessary data for sample creation
  useEffect(() => {
    if (!currentUserProfile) return;

    const unsubCompanies = onSnapshot(collection(db, 'companies'), (s) => setCompanies(s.docs.map(d => ({ id: d.id, name: d.data().name, code: d.data().code }))));
    const unsubProjects = onSnapshot(collection(db, 'projects'), (s) => setProjects(s.docs.map(d => ({ id: d.id, projectName: d.data().projectName, companyId: d.data().companyId, projectCode: d.data().projectCode }))));
    const unsubTests = onSnapshot(query(collection(db, 'tests'), where('departmentId', '==', departmentId)), (s) => setTests(s.docs.map(d => ({ id: d.id, testName: d.data().testName, departmentId: d.data().departmentId }))));
    const unsubSupervisors = onSnapshot(collection(db, 'supervisors'), (s) => setSupervisors(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsubWorkers = onSnapshot(collection(db, 'workers'), (s) => setWorkers(s.docs.map(d => ({ id: d.id, name: d.data().name }))));
    
    const allowedBranches = currentUserProfile.allowedBranches || [];
    const branchesQ = (currentUserProfile.role === 'admin' || allowedBranches.length === 0)
      ? query(collection(db, 'branches'))
      : query(collection(db, 'branches'), where('__name__', 'in', allowedBranches));
      
    const unsubBranches = onSnapshot(branchesQ, (s) => {
      const bList = s.docs.map(d => ({ id: d.id, name: d.data().name, code: d.data().code }));
      setBranches(bList);
      if (bList.length === 1 && !newSample.branchId) {
        setNewSample(prev => ({ ...prev, branchId: bList[0].id, branchName: bList[0].name, branchCode: bList[0].code }));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'branches');
    });

    return () => {
      unsubCompanies();
      unsubProjects();
      unsubTests();
      unsubSupervisors();
      unsubWorkers();
      unsubBranches();
    };
  }, [currentUserProfile?.uid, departmentId]);

  const openEditSampleDialog = (sample: any) => {
    setEditingSample(sample);
    
    const foundCompany = companies.find(c => c.name === sample.companyName || c.id === sample.companyId);
    const companyIdVal = foundCompany ? foundCompany.id : (sample.companyId || '');

    const foundProject = projects.find(p => p.projectName === sample.projectName || p.id === sample.projectId);
    const projectIdVal = foundProject ? foundProject.id : (sample.projectId || '');

    const foundBranch = branches.find(b => b.code === sample.branchCode || b.id === sample.branchId);
    const branchIdVal = foundBranch ? foundBranch.id : (sample.branchId || '');

    const foundTest = tests.find(t => t.testName === sample.testName || t.id === sample.testId);
    const testIdVal = foundTest ? foundTest.id : (sample.testId || '');

    setNewSample({
      labCode: sample.labCode || '',
      receivedDate: sample.receivedDate || new Date().toISOString().split('T')[0],
      companyId: companyIdVal,
      companyName: sample.companyName || '',
      projectId: projectIdVal,
      projectName: sample.projectName || '',
      branchId: branchIdVal,
      branchName: sample.branchName || '',
      branchCode: sample.branchCode || '',
      testLocation: sample.testLocation || '',
      departmentId: sample.departmentId || departmentId,
      departmentName: sample.departmentName || departmentName,
      testId: testIdVal,
      testName: sample.testName || '',
      castingDate: sample.castingDate || '',
      reportDate: sample.reportDate || new Date().toISOString().split('T')[0],
      testCount: sample.testCount || 1,
      workerName: sample.workerName || '',
      workerId: sample.workerId || '',
      supervisorId: sample.supervisorId || '',
      supervisorName: sample.supervisorName || '',
      station: sample.station || '',
      layer: sample.layer || '',
      isRetest: sample.isRetest || false,
      retestLabCode: sample.retestLabCode || '',
    });
    setIsSampleDialogOpen(true);
  };

  const handleCreateSample = async (stayOpen: boolean = false) => {
    const errors: Record<string, string> = {};
    if (!newSample.labCode.trim()) errors.labCode = "کۆدێ تاقیگەهێ یێ پێتڤییە!";
    
    if (newSample.isRetest) {
      if (!newSample.retestLabCode.trim()) {
        errors.retestLabCode = "کۆدێ تاقیگەهێ یێ کۆن یێ پێتڤییە!";
      } else if (!/^\d+$/.test(newSample.retestLabCode.trim())) {
        errors.retestLabCode = "کۆدێ تاقیگەهێ یێ کۆن دڤێت ب تنێ ژمارە بن!";
      }
    }
    
    if (!newSample.companyId) errors.companyId = "کۆمپانیەکێ هەلبژێره!";
    if (!newSample.projectId) errors.projectId = "پڕۆژەیەکێ هەلبژێره!";
    if (!newSample.branchId) errors.branchId = "لقەکێ هەلبژێره!";
    if (!newSample.testId) errors.testId = "تێستەکێ هەلبژێره!";

    if (isCubeTest(newSample.testName, departmentName)) {
      if (newSample.castingDate) {
        const casting = new Date(newSample.castingDate);
        const received = new Date(newSample.receivedDate);
        casting.setHours(0,0,0,0);
        received.setHours(0,0,0,0);
        const diffTime = received.getTime() - casting.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
        if (isNaN(diffDays) || diffDays < 1) {
          errors.castingDate = "پێتڤی یە رێکەفتا قالب کرنێ کێمتر بیت ژ مێژوویا وەرگرتنێ ب ل کێمی ڤە ١ ڕۆژێ!";
          
          toast.error("ئیشعارا تاقیگەهێ ⚠️", {
            description: "پێتڤی یە رێکەفتا قالب کرنێ ب کێمی ڤە ١ ڕۆژێ بچووکتر (کۆنتر) بیت ژ مێژوویا وەرگرتنێ!",
            duration: 7000,
          });
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      setSampleErrors(errors);
      return;
    }

    try {
      setIsSubmitting(true);
      const currentYear = newSample.receivedDate?.split('-')[0] || '';
      
      // Check for duplicates only if creating or if lab code/branch/year changed
      const needsDuplicateCheck = !editingSample || 
          (editingSample.labCode !== newSample.labCode) || 
          (editingSample.branchId !== newSample.branchId) ||
          (editingSample.receivedDate?.split('-')[0] !== currentYear);

      if (needsDuplicateCheck) {
        const q = query(
          collection(db, 'samples'), 
          where('branchId', '==', newSample.branchId),
          where('labCode', '==', newSample.labCode)
        );
        const snapshot = await getDocs(q);
        const isDuplicate = snapshot.docs.some(doc => 
          doc.id !== editingSample?.id && (doc.data().receivedDate?.split('-')[0] || '') === currentYear
        );

        if (isDuplicate) {
          setDuplicateError(`کۆدێ تاقیگەهێ (${newSample.labCode}) بۆ سالا (${currentYear}) ل ڤی لقی پێشتر هاتیە تۆمارکرن!`);
          setIsSubmitting(false);
          return;
        }
      }

      if (editingSample) {
        await updateDoc(doc(db, 'samples', editingSample.id), {
          ...newSample,
          departmentId,
          departmentName,
          updatedAt: serverTimestamp()
        });
        await addNotification(
          'دەستکاریکرنا نمونێ',
          `نمونە ب کۆدێ ${newSample.labCode} ل بەشێ ${departmentName} هاتە دەستکاریکرن`,
          'info',
          newSample.branchId
        );
        toast.success("گۆڕانکاری ب سەرکەفتی هاتنە پاراستن");
      } else {
        await addDoc(collection(db, 'samples'), {
          ...newSample,
          departmentId,
          departmentName,
          status: 'pending',
          createdAt: serverTimestamp(),
          createdBy: currentUserProfile.uid
        });
        await addNotification(
          'تۆمارکرنا نمونێ',
          `نمونەیەکا نوو ب کۆدێ ${newSample.labCode} ل بەشێ ${departmentName} هاتە تۆمارکرن`,
          'success',
          newSample.branchId
        );
        toast.success("نمونە ب سەرکەفتی هاتە تۆمارکرن");
      }

      if (stayOpen && !editingSample) {
        setNewSample(prev => ({
          ...prev,
          labCode: '',
          testLocation: '',
          testId: '',
          testName: '',
          testCount: 1,
          workerName: '',
          workerId: '',
          station: '',
          layer: '',
          isRetest: false,
          retestLabCode: '',
        }));
      } else {
        setIsSampleDialogOpen(false);
        resetSampleForm();
      }
    } catch (error) {
      handleFirestoreError(error, editingSample ? OperationType.UPDATE : OperationType.CREATE, 'samples');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetSampleForm = () => {
    setNewSample({
      labCode: '',
      receivedDate: new Date().toISOString().split('T')[0],
      companyId: '',
      companyName: '',
      projectId: '',
      projectName: '',
      branchId: branches.length === 1 ? branches[0].id : '',
      branchName: branches.length === 1 ? branches[0].name : '',
      branchCode: branches.length === 1 ? branches[0].code : '',
      testLocation: '',
      departmentId: departmentId,
      departmentName: departmentName,
      testId: '',
      testName: '',
      castingDate: '',
      reportDate: new Date().toISOString().split('T')[0],
      testCount: 1,
      workerName: '',
      workerId: '',
      supervisorId: '',
      supervisorName: '',
      station: '',
      layer: '',
      isRetest: false,
      retestLabCode: ''
    });
    setSampleErrors({});
    setDuplicateError(null);
    setEditingSample(null);
  };

  const formatRetestLabCode = (sample: Sample) => {
    const code = sample.labCode || '';
    const branch = isZakhoBranch(sample.branchCode) ? 'ZA' : (sample.branchCode || '---');
    const year = sample.receivedDate ? sample.receivedDate.split('-')[0] : '---';
    return `${code} - ${branch} - ${year}`;
  };

  const getRetestSuggestions = () => {
    const rawTyped = formData.retestLabCode.trim();
    const typed = (rawTyped.includes(' - ') ? rawTyped.split(' - ')[0] : rawTyped).toLowerCase();
    if (!typed) return [];

    const matched = samples.filter(s => {
      if (!s.labCode) return false;
      return s.labCode.toLowerCase().includes(typed);
    });

    const uniqueMap = new Map<string, Sample>();
    matched.forEach(s => {
      if (!uniqueMap.has(s.labCode)) {
        uniqueMap.set(s.labCode, s);
      }
    });

    return Array.from(uniqueMap.values()).slice(0, 8);
  };

  const itemsPerPage = 10;

  const handleSearchSample = async () => {
    if (!formData.labCode) return;
    
    try {
      let q = query(collection(db, 'samples'), where('labCode', '==', formData.labCode));
      if (currentUserProfile?.role !== 'admin' && currentUserProfile?.allowedBranches && currentUserProfile.allowedBranches.length > 0) {
        q = query(collection(db, 'samples'), 
          where('branchId', 'in', currentUserProfile.allowedBranches),
          where('labCode', '==', formData.labCode)
        );
      }
      const snapshot = await getDocs(q).catch(err => {
        handleFirestoreError(err, OperationType.GET, 'samples');
        throw err;
      });
      
      if (!snapshot.empty) {
        const docSnap = snapshot.docs[0];
        const docData = docSnap.data();
        setSelectedSampleId(docSnap.id);
        setFormData(prev => ({
          ...prev,
          companyName: docData.companyName || '',
          projectName: docData.projectName || '',
          isRetest: docData.isRetest || false,
          retestLabCode: docData.retestLabCode || '',
        }));
        toast.success("پێزانین ل هەمبەر ڤی کۆدی هاتنە دیتن");
      } else {
        toast.error("ئەڤ کۆدە نەهاتە دیتن د سیستەمی دا یان تە دەستهەلات نینە");
        setFormData(prev => ({ ...prev, companyName: '', projectName: '', isRetest: false, retestLabCode: '' }));
      }
    } catch (error) {
      console.error("Error searching sample:", error);
      toast.error("خەلەتیەک هەبوو د لێگەریانێ دا");
    }
  };

  const generateTestCode = () => {
    const now = new Date();
    const year = now.getFullYear().toString().slice(-2);
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const randomSuffix = Math.floor(10 + Math.random() * 90);
    return `TST-${year}${month}${randomSuffix}`;
  };

  const permissions = getPermissions(currentUserProfile?.role, `section-${departmentId}`, currentUserProfile?.permissions, currentUserProfile?.allowedBranches);
  const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

  useEffect(() => {
    if (!departmentId || !currentUserProfile) return;
    const branches = currentUserProfile?.allowedBranches || [];
    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

    let q = query(
      collection(db, 'samples'), 
      where('departmentId', '==', departmentId)
    );

    if (!isAdmin && branches.length > 0) {
      q = query(
        collection(db, 'samples'), 
        where('departmentId', '==', departmentId),
        where('branchId', 'in', branches)
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const samplesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Sample[];
      
      // Memory sort
      const sortedSamples = [...samplesData].sort((a, b) => {
        const timeA = a.createdAt?.seconds || 0;
        const timeB = b.createdAt?.seconds || 0;
        if (timeA !== timeB) return timeB - timeA;
        return (b.labCode || '').localeCompare(a.labCode || '');
      });

      setSamples(sortedSamples);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'samples');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [departmentId]);

  const filteredSamples = samples.filter(s => {
    // Search filter
    const matchesSearch = !searchTerm ? true : (
      (s.resultName && s.resultName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.labCode && s.labCode.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.companyName && s.companyName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.projectName && s.projectName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.testName && s.testName.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    // Date range filter based on reportDate or receivedDate
    const targetDate = s.reportDate || s.receivedDate || '';
    let matchesDate = true;
    if (filterStartDate && targetDate < filterStartDate) {
      matchesDate = false;
    }
    if (filterEndDate && targetDate > filterEndDate) {
      matchesDate = false;
    }

    return matchesSearch && matchesDate;
  });

  const totalPages = Math.ceil(filteredSamples.length / itemsPerPage);
  const currentSamples = filteredSamples.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const showCubesColumns = React.useMemo(() => {
    return currentSamples.some(s => isCubeTest(s.testName, departmentName || s.departmentName));
  }, [currentSamples, departmentName]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStartDate, filterEndDate]);

  const totalLabCodesCount = filteredSamples.length;
  const accountingPaidCount = filteredSamples.filter(s => payments[s.labCode] === true).length;
  const waitingResultsCount = filteredSamples.filter(s => s.status === 'pending' || s.status === 'processing').length;
  const archiveCount = 0;

  const chartData = React.useMemo(() => {
    const pendingCount = filteredSamples.filter(s => s.status === 'pending' || s.status === 'processing').length;
    const completedCount = filteredSamples.filter(s => s.status === 'completed' && s.resultName !== 'غير مطابق').length;
    const rejectedCount = filteredSamples.filter(s => s.resultName === 'غير مطابق').length;

    return [
      { name: 'قيد الانتظار', value: pendingCount, color: '#f59e0b' },
      { name: 'مكتملة', value: completedCount, color: '#10b981' },
      { name: 'مرفوضة', value: rejectedCount, color: '#ef4444' }
    ];
  }, [filteredSamples]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      {/* Header aligned with SamplesView */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <Construction className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>بەشێ {departmentName}</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span>بەش</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">بەشێ {departmentName}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Search Box */}
          <div className="relative group w-full sm:w-[240px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="لێگەڕیان ب کۆدی..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          {/* Report Date Filter */}
          <div className="flex items-center gap-1 border border-slate-200/60 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 px-3 h-11 text-[11px] font-bold text-slate-700 dark:text-slate-300 shadow-xs">
            <Calendar className="h-4 w-4 text-primary opacity-70" />
            <span className="opacity-50 select-none mr-1 text-[10px]">ژ مێژووا:</span>
            <input 
              type="date" 
              value={filterStartDate} 
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="bg-transparent border-none outline-none text-[11px] font-bold text-slate-800 dark:text-slate-200 w-[110px] text-right [color-scheme:light] dark:[color-scheme:dark]"
            />
            <span className="opacity-50 select-none mx-1 text-[10px]">بۆ:</span>
            <input 
              type="date" 
              value={filterEndDate} 
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="bg-transparent border-none outline-none text-[11px] font-bold text-slate-800 dark:text-slate-200 w-[110px] text-right [color-scheme:light] dark:[color-scheme:dark]"
            />
            {(filterStartDate || filterEndDate) && (
              <button 
                type="button"
                onClick={() => { setFilterStartDate(''); setFilterEndDate(''); }}
                className="text-slate-400 hover:text-rose-500 transition-colors p-1 cursor-pointer ml-1"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: 4 Beautiful Metric Cards for Samples overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-2.5 shrink-0">
        {[
          { label: 'کۆدێ تاقیگەهێ', value: totalLabCodesCount.toLocaleString(), sub: 'کۆد', icon: FileText, color: 'sky', bg: 'bg-sky-500/10 dark:bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5' },
          { label: 'ژمێریاری', value: accountingPaidCount.toLocaleString(), sub: 'تەواوکراو', icon: Receipt, color: 'emerald', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5' },
          { label: 'ل هیڤیا ئەنجامان', value: waitingResultsCount.toLocaleString(), sub: 'ب کارڤە', icon: Hourglass, color: 'amber', bg: 'bg-amber-500/10 dark:bg-amber-500/20', text: 'text-amber-600 dark:text-amber-400', glow: 'shadow-amber-500/5' },
          { label: 'ئەرشیف', value: archiveCount.toLocaleString(), sub: 'کۆما گشتی', icon: Archive, color: 'indigo', bg: 'bg-indigo-500/10 dark:bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', glow: 'shadow-indigo-500/5' },
        ].map((item, idx) => (
          <div
            key={idx}
            className={cn(
              "relative bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl p-2.5 py-2 flex items-center gap-3 transition-all duration-300 overflow-hidden min-h-[64px] h-auto hover:-translate-y-1 hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)]",
              item.glow
            )}
          >
            {/* Visual bottom status line indicator */}
            <div className={cn("absolute bottom-0 left-0 right-0 h-1", 
              item.color === 'emerald' ? "bg-emerald-500" :
              item.color === 'sky' ? "bg-sky-500" :
              item.color === 'amber' ? "bg-amber-500" : "bg-indigo-500"
            )} />

            <div className={cn(
              "h-9 w-9 rounded-xl flex items-center justify-center transition-all duration-300 shrink-0",
              item.bg,
              item.text
            )}>
              <item.icon className="h-4.5 w-4.5" />
            </div>
            
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none truncate">{item.label}</p>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-50 tabular-nums leading-none">{item.value}</span>
                <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Data Table Area aligned with SamplesView */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">کۆدێ تاقیگەهێ</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">پارەدان</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">کۆمپانیا</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">پڕۆژە</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">تێست</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">ئیعاده فحص</TableHead>
                {showCubesColumns && (
                  <>
                    <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">مێكسەر</TableHead>
                    <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">ڕێکەفتا قالبکرنێ</TableHead>
                  </>
                )}
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">ئەنجام</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">ڕێکەفت</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-11 text-muted-foreground/40">بارودۆخ</TableHead>
                {(isActionableDepartment || permissions.canEdit || permissions.canDelete) && (
                  <TableHead className="text-center text-[10px] font-black h-11 pl-6 w-12"></TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10">
                    {Array.from({ length: 12 }).map((_, j) => (
                      <TableCell key={j} className="h-14"><div className="h-2 w-16 bg-muted rounded-full"></div></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (!isAdmin && (currentUserProfile?.allowedBranches || []).length === 0) ? (
                <TableRow>
                  <TableCell colSpan={15} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 italic">
                      <AlertCircle className="h-10 w-10 text-amber-500 opacity-40" />
                      <p className="text-xs font-bold text-amber-600/60 uppercase tracking-wider">هیچ لقەک (فرع) بۆ تە نەهاتیە دیارکرن</p>
                      <p className="text-[10px] text-muted-foreground/40">تکایە داخواز بکە ژ رێڤەبەرێ لقەکی بۆ تە دیار بکەت داکو داتا دیار بن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredSamples.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={20} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20 italic">
                      <Beaker className="h-10 w-10 text-muted-foreground" />
                      <p className="text-xs font-bold uppercase tracking-wider">نەهاتە دیتن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                currentSamples.map((sample, index) => {
                  const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                  return (
                    <TableRow 
                      key={sample.id} 
                      className="hover:bg-muted/30 transition-colors border-border/20 group cursor-pointer"
                      onClick={() => {
                        setSelectedSampleForDetails(sample);
                        setIsDetailsOpen(true);
                      }}
                    >
                      {/* # */}
                      <TableCell className="font-bold text-muted-foreground/30 text-[11px] pr-6 tabular-nums">
                        {serialNumber.toString().padStart(3, '0')}
                      </TableCell>

                      {/* Lab Code */}
                      <TableCell className="h-10 py-1">
                        <span className="font-semibold text-foreground text-[13px] tracking-tight">
                          {isZakhoBranch(sample.branchCode) ? (
                            <>
                              {sample.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> ZA <span className="mx-1 opacity-20 text-[10px]">-</span> {sample.receivedDate?.split('-')[0]}
                            </>
                          ) : (
                            <>
                              {sample.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> {sample.branchCode || '---'} <span className="mx-1 opacity-20 text-[10px]">-</span> {sample.receivedDate?.split('-')[0]}
                            </>
                          )}
                        </span>
                      </TableCell>

                      {/* Financial Status badge right after code */}
                      <TableCell>
                        <div className="flex justify-start">
                          {payments[sample.labCode] ? (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 dark:border-emerald-500/10 h-6">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                              </span>
                              <span>هاتیەدان</span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 dark:border-rose-500/10 h-6">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500"></span>
                              </span>
                              <span>نەهاتیەدان</span>
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {/* Company */}
                      <TableCell>
                        <span className="font-bold text-[12px] text-foreground leading-tight truncate max-w-[180px] block">
                          {sample.companyName}
                        </span>
                      </TableCell>

                      {/* Project */}
                      <TableCell>
                        <span className="text-[11px] font-medium text-muted-foreground/70 truncate max-w-[180px] block">
                          {sample.projectName || '---'}
                        </span>
                      </TableCell>

                      {/* Test */}
                      <TableCell>
                        <span className="font-bold text-[11px] text-foreground/80">{sample.testName || '---'}</span>
                      </TableCell>

                      {/* Re-test */}
                      <TableCell>
                        {sample.isRetest ? (
                          <span className="inline-flex px-2.5 py-1 rounded-lg text-[11px] font-mono font-black bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-500/15">
                            {(() => {
                              const code = sample.retestLabCode || '';
                              if (code.includes(' - ')) return code;
                              const branch = isZakhoBranch(sample.branchCode) ? 'ZA' : (sample.branchCode || '---');
                              const year = sample.receivedDate ? sample.receivedDate.split('-')[0] : '---';
                              return code ? `${code} - ${branch} - ${year}` : '---';
                            })()}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mr-2">نەخێر</span>
                        )}
                      </TableCell>

                      {/* Mixer & Casting Date for Departments that support it */}
                      {showCubesColumns && (
                        <>
                          <TableCell>
                            <span className="text-[10px] font-bold text-muted-foreground/60">
                              {isCubeTest(sample.testName, departmentName) ? (sample.workerName || '---') : '---'}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="text-[10px] font-bold text-muted-foreground/60">
                              {isCubeTest(sample.testName, departmentName) ? (sample.castingDate || '---') : '---'}
                            </span>
                          </TableCell>
                        </>
                      )}

                      {/* Result */}
                      <TableCell>
                        <span className={cn(
                          "text-[9px] font-bold inline-flex px-3 py-1 rounded-full border h-5 min-w-[80px] items-center justify-center uppercase tracking-widest leading-none",
                          sample.resultName === 'مطابق' ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : 
                          sample.resultName === 'غير مطابق' ? "bg-rose-500/10 text-rose-600 border-rose-500/20" : 
                          "bg-muted/40 text-muted-foreground/60 border-border/10"
                        )}>
                          {sample.resultName || 'پاشکەفتی'}
                        </span>
                      </TableCell>

                      {/* Date */}
                      <TableCell>
                        <span className="text-muted-foreground/60 font-bold tabular-nums text-[9px]">
                          {sample.reportDate || '---'}
                        </span>
                      </TableCell>

                          {/* Actions */}
                      {(isActionableDepartment || permissions.canEdit || permissions.canDelete || true) && (
                        <TableCell className="pl-6 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5 flex-row-reverse">

                          {isActionableDepartment && !sample.resultName && (
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation();
                                setSelectedSampleId(sample.id);
                                let price = '';
                                try {
                                  const resultQuery = query(
                                    collection(db, 'results'), 
                                    where('branchId', '==', sample.branchId || ''),
                                    where('labCode', '==', sample.labCode),
                                    where('departmentId', '==', departmentId)
                                  );
                                  const resultSnapshot = await getDocs(resultQuery);
                                  if (!resultSnapshot.empty) {
                                    price = resultSnapshot.docs[0].data().resultValue || '';
                                  }
                                } catch (err) {
                                  console.error("Error fetching price:", err);
                                }

                                setFormData({
                                  resultName: sample.resultName || '',
                                  isRetest: sample.isRetest || false,
                                  retestLabCode: sample.retestLabCode || '',
                                  labCode: sample.labCode || '',
                                  companyName: sample.companyName || '',
                                  projectName: sample.projectName || '',
                                  testNumber: sample.testNumber || '',
                                  price: sample.price || price || '',
                                  reportDate: sample.reportDate || new Date().toISOString().split('T')[0],
                                });
                                setIsFormOpen(true);
                              }}
                              className="h-8 w-8 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-xs active:scale-95"
                              title="تۆمارکرن/دەستکاریکرنا ئەنجامی"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          )}
                          
                          {permissions.canEdit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditSampleDialog(sample);
                              }}
                              className="h-8 w-8 rounded-lg border border-primary/25 bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-xs active:scale-95"
                              title="دەستکاریکردن"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}

                          {permissions.canDelete && (
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (window.confirm("ئەرێ د پشت راستی ژ رێبرنا ڤێ نمونێ؟")) {
                                  try {
                                    await deleteDoc(doc(db, 'samples', sample.id));
                                    await addNotification(
                                      'ژێبرنا نمونێ',
                                      `نمونە ب کۆدێ ${sample.labCode} ژ بەشێ ${departmentName} هاتە ژێبرن ژ سیستەمی`,
                                      'warning',
                                      sample.branchId
                                    );
                                    toast.success("نمونە ب سەرکەفتی هاتە ژێبرن");
                                  } catch (err) {
                                    handleFirestoreError(err, OperationType.DELETE, 'samples');
                                  }
                                }
                              }}
                              className="h-8 w-8 rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-xs active:scale-95"
                              title="ژێبرن"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Simplified Pagination matching accounting-view */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between shrink-0">
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              <span className="text-slate-700 dark:text-slate-300">{filteredSamples.length}</span> نمونە
            </div>
            
            <div className="flex items-center gap-1.5">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} 
                disabled={currentPage === 1}
                className="h-8 w-8 rounded-lg cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              
              <div className="text-[10px] font-bold bg-slate-50 dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800/60 text-slate-600 dark:text-slate-400">
                <span className="text-primary">{currentPage}</span> / {totalPages}
              </div>

              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} 
                disabled={currentPage === totalPages}
                className="h-8 w-8 rounded-lg cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>



      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-xl p-0 overflow-hidden rounded-2xl border border-border bg-background shadow-lg" dir="rtl" showCloseButton={false}>
          <div className="p-8 border-b border-border bg-muted/30">
            <DialogTitle className="text-xl font-bold">
              تۆمارکرنا ئەنجامێن پشکنینێ
            </DialogTitle>
          </div>

          <div className="p-8 space-y-6 text-right overflow-y-auto max-h-[80vh] no-scrollbar">
            <div className="space-y-6">
              {/* Lab Code Search Section */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground mr-1">ناسنامەیا نمونێ (Sample ID)</Label>
                <div className="flex gap-2">
                  <Input 
                    readOnly={!!selectedSampleId}
                    value={formData.labCode}
                    onChange={(e) => setFormData({...formData, labCode: e.target.value})}
                    placeholder="کۆدێ تاقیگەهێ بنڤیسە..."
                    className={cn(
                      "h-10 rounded-xl border-border bg-background text-right text-sm font-mono text-primary",
                      !!selectedSampleId && "cursor-default opacity-80"
                    )}
                  />
                  {!selectedSampleId && (
                    <Button 
                      type="button"
                      disabled={!formData.labCode}
                      onClick={handleSearchSample}
                      className="h-10 px-4 rounded-xl bg-primary text-white shadow-sm hover:opacity-90 active:scale-95 transition-all text-sm shrink-0 font-bold"
                    >
                      لێگەڕیان
                    </Button>
                  )}
                </div>
                
                <AnimatePresence>
                  {formData.companyName && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-3 grid grid-cols-2 gap-4 p-4 rounded-xl bg-muted/20 border border-border/40 text-right"
                    >
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-muted-foreground">کۆمپانیا بەڵێندەر</span>
                        <p className="text-sm font-semibold text-foreground truncate">{formData.companyName}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-muted-foreground">پڕۆژە</span>
                        <p className="text-sm font-semibold text-foreground truncate">{formData.projectName || '---'}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Price and Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-muted-foreground mr-1">بهایێ تێستێ (Price)</Label>
                  <Input 
                    type="text"
                    value={formData.price}
                    onChange={(e) => setFormData({...formData, price: e.target.value})}
                    className="h-10 rounded-xl border-border bg-background text-sm text-right font-medium"
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-muted-foreground mr-1">مێژوویا راپۆرتێ</Label>
                  <Input 
                    type="date"
                    value={formData.reportDate}
                    onChange={(e) => setFormData({...formData, reportDate: e.target.value})}
                    className="h-10 rounded-xl border-border bg-background text-sm text-right font-medium"
                  />
                </div>
              </div>

              {/* Test Number */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground mr-1">ژمارا تێستێ (Test Serial)</Label>
                <Input 
                  type="text"
                  value={formData.testNumber}
                  onChange={(e) => setFormData({...formData, testNumber: e.target.value})}
                  placeholder="ژمارە لێرە بنڤیسە..."
                  className="h-10 rounded-xl border-border bg-background text-sm text-right font-medium"
                />
              </div>

              {/* Re-test Question */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground mr-1 flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 stroke-[2] text-amber-500 opacity-90" />
                  ئایا ئەڤ کۆدە دووبارە تیستە (Re-test)؟
                </Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, isRetest: false, retestLabCode: '' })}
                    className={cn(
                      "h-10 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all cursor-pointer shadow-sm",
                      !formData.isRetest
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-400"
                        : "bg-background border-slate-200/85 text-muted-foreground hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
                    )}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    نەخێر (فحسا ئاسایی)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, isRetest: true })}
                    className={cn(
                      "h-10 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all cursor-pointer shadow-sm",
                      formData.isRetest
                        ? "bg-amber-500/10 text-amber-600 border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-400"
                        : "bg-background border-slate-200/85 text-muted-foreground hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
                    )}
                  >
                    <Activity className="h-4 w-4" />
                    بەڵێ (ئیعاده فحص)
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {formData.isRetest && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -5 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -5 }}
                    className="space-y-2"
                  >
                    <Label htmlFor="retestLabCode" className="text-xs font-bold text-amber-600 dark:text-amber-400 mr-1 flex items-center gap-1.5">
                      <Hash className="h-3 w-3 stroke-[2]" />
                      کۆدێ تاقیگەهێ یێ بەری نوو (Original Lab Code)
                    </Label>
                    <div className="relative">
                      <Input 
                        id="retestLabCode"
                        value={formData.retestLabCode} 
                        onChange={(e) => {
                          setFormData({...formData, retestLabCode: e.target.value});
                          setShowRetestSuggestions(true);
                        }}
                        onFocus={() => setShowRetestSuggestions(true)}
                        onBlur={() => {
                          setTimeout(() => setShowRetestSuggestions(false), 200);
                        }}
                        className="h-10 rounded-xl text-center text-sm border-amber-500/30 bg-amber-500/[0.02] dark:bg-amber-500/[0.04] focus:ring-amber-500/10 focus:border-amber-500/50 font-mono text-base shadow-sm"
                        placeholder="کۆدێ نمونەیا جارا ئێکێ بنڤیسە"
                        autoComplete="off"
                      />
                      {showRetestSuggestions && getRetestSuggestions().length > 0 && (
                        <div className="absolute z-50 left-0 right-0 mt-1 bg-popover/95 backdrop-blur-md border border-border rounded-xl shadow-xl max-h-60 overflow-y-auto p-1 text-right divide-y divide-border/50">
                          {getRetestSuggestions().map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onMouseDown={() => {
                                setFormData({ ...formData, retestLabCode: formatRetestLabCode(s) });
                                setShowRetestSuggestions(false);
                              }}
                              className="w-full text-right px-3 py-2 hover:bg-accent/85 rounded-lg flex flex-col gap-0.5 transition-all cursor-pointer"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-black text-amber-600 dark:text-amber-400">
                                  {formatRetestLabCode(s)}
                                </span>
                                <span className="text-[10px] font-black text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                  {s.receivedDate}
                                </span>
                              </div>
                              <div className="text-[11px] font-bold text-foreground truncate max-w-full">
                                {s.companyName}
                              </div>
                              <div className="text-[10px] text-muted-foreground truncate max-w-full flex items-center gap-1 justify-end">
                                <span>{s.testName}</span>
                                <Beaker className="h-2.5 w-2.5 opacity-60" />
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Result Select */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground mr-1">ئەنجامێ کوتایی (Final Result)</Label>
                <Select 
                  onValueChange={(value) => setFormData({...formData, resultName: value})}
                  value={formData.resultName || ""}
                >
                  <SelectTrigger className="h-10 rounded-xl border-border bg-background text-sm text-right flex-row-reverse" dir="rtl">
                    <SelectValue placeholder="ئەنجامی لێرە هەلبژێرە..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-border bg-background shadow-xl p-1" dir="rtl">
                    {['مطابق', 'غير مطابق', 'ضمن حدود مسموحة', 'تقارن نتائج', 'لا يمكن تقييم'].map((option) => (
                      <SelectItem key={option} value={option} className="text-right font-bold py-2.5 rounded-lg text-sm">{option}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="p-6 bg-muted/30 flex items-center justify-between gap-4 border-t border-border">
            <Button 
              variant="ghost" 
              onClick={() => setIsFormOpen(false)} 
              className="rounded-xl h-10 px-6 font-bold text-sm"
            >
              پەشیمانبون
            </Button>
            <Button 
              disabled={isSubmitting}
              onClick={async () => {
                if (!formData.resultName) {
                  toast.error("تکایە ئەنجامی هەلبژێرە");
                  return;
                }
                
                setIsSubmitting(true);
                try {
                  if (selectedSampleId) {
                    const sampleRef = doc(db, 'samples', selectedSampleId);
                    await updateDoc(sampleRef, {
                      ...formData,
                      status: 'completed',
                      updatedAt: serverTimestamp(),
                      resultAddedAt: serverTimestamp(),
                    });
                    await addNotification(
                      'تۆمارکرنا ئەنجامان',
                      `ئەنجام ب ناڤێ (${formData.resultName}) هاتە تۆمارکرن بۆ کۆدێ ب ساناهی: ${formData.labCode} ل بەشێ ${departmentName}`,
                      'success',
                      currentUserProfile?.branchId || null
                    );
                    toast.success("ئەنجام لسەر ڤی نمونەی هاتە زێدەکرن");
                  } else {
                    await addDoc(collection(db, 'samples'), {
                      ...formData,
                      status: 'completed',
                      departmentId,
                      departmentName,
                      userId: currentUserProfile.uid,
                      createdAt: serverTimestamp(),
                      branchId: currentUserProfile.branchId || (currentUserProfile.allowedBranches && currentUserProfile.allowedBranches.length > 0 ? currentUserProfile.allowedBranches[0] : null),
                    });
                    await addNotification(
                      'راپۆرتەکا نوو',
                      `راپۆرتەکا پشکنین و ئەنجام یێ نووی بۆ کۆدێ ب ساناهی: ${formData.labCode} ل بەشێ ${departmentName} هاتە تۆمارکرن.`,
                      'success',
                      currentUserProfile?.branchId || null
                    );
                    toast.success("ئەنجام ب سەرکەفتی هاتە تۆمارکرن");
                  }
                  setIsFormOpen(false);
                  setFormData({
                    resultName: '',
                    labCode: '',
                    companyName: '',
                    projectName: '',
                    testNumber: '',
                    price: '',
                    reportDate: new Date().toISOString().split('T')[0],
                    isRetest: false,
                    retestLabCode: '',
                  });
                  setSelectedSampleId(null);
                } catch (e: any) {
                  toast.error(e.message || "خەلەتیەک پەیدابوو");
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="rounded-xl h-10 px-6 font-bold bg-primary text-white shadow-sm hover:opacity-90 active:scale-95 transition-all text-sm flex-1 md:flex-initial"
            >
              {isSubmitting ? 'تۆمارکرن...' : 'تۆمارکرن'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isSampleDialogOpen} onOpenChange={(open) => {
        setIsSampleDialogOpen(open);
        if (!open) resetSampleForm();
      }}>
        <DialogContent showCloseButton={false} className="sm:max-w-4xl p-0 overflow-hidden rounded-2xl border border-slate-200/60 dark:border-slate-800/80 bg-background shadow-2xl" dir="rtl">
          {/* Title Header with Gradient */}
          <div className="p-5 border-b border-border bg-gradient-to-l from-primary/5 via-background to-background relative overflow-hidden flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shadow-inner">
                <Beaker className="h-5.5 w-5.5 animate-pulse" />
              </div>
              <div>
                <DialogTitle className="text-lg md:text-xl font-black text-foreground text-right font-sans">
                  {editingSample ? 'دەستکاریکرنا پێزانینێن نمونێ' : 'تۆمارکرنا نمونەیا نووی'}
                </DialogTitle>
                <p className="text-xs text-muted-foreground/80 mt-1 text-right font-sans">زانیاری یێن نمونێ و جورێ پشکنینێ داخڵ بکە</p>
              </div>
            </div>
            <div className="absolute top-0 right-0 h-32 w-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />
          </div>
          
          <div className="p-6 space-y-5 text-right overflow-y-auto max-h-[75vh] no-scrollbar" dir="rtl">
            {duplicateError && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 rounded-lg bg-destructive/10 text-destructive text-[11px] font-bold flex items-center gap-2.5 border border-destructive/20"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {duplicateError}
              </motion.div>
            )}

            {/* Section 1: Basic & ID Reference */}
            <div className="p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/60 bg-muted/5 space-y-4 text-right">
              <div className="flex items-center gap-2 border-b border-border/40 pb-2 mb-1">
                <span className="w-1.5 h-4 bg-primary/80 rounded-full" />
                <h4 className="text-[13px] font-black text-slate-700 dark:text-slate-300">١. زانیاریێن گشتی و لق</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4.5">
                <div className="space-y-1.5">
                  <Label className={cn("text-xs font-black uppercase tracking-wide mr-1", sampleErrors.labCode ? "text-destructive" : "text-muted-foreground")}>
                    کۆدێ تاقیگەهێ
                  </Label>
                  <Input 
                    autoFocus
                    disabled={!!editingSample}
                    value={newSample.labCode} 
                    onChange={(e) => {
                      setNewSample({...newSample, labCode: e.target.value});
                      if (sampleErrors.labCode) setSampleErrors(prev => { const n = {...prev}; delete n.labCode; return n; });
                    }}
                    className={cn("h-11 rounded-xl text-right text-sm border-border bg-background font-mono text-primary disabled:opacity-75 disabled:bg-muted/40 disabled:cursor-not-allowed text-base", sampleErrors.labCode && "border-destructive/50 bg-destructive/5")} 
                    placeholder="2024-001"
                  />
                  {sampleErrors.labCode && <p className="text-[10px] font-bold text-destructive px-1">{sampleErrors.labCode}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label className={cn("text-xs font-black uppercase tracking-wide mr-1", sampleErrors.receivedDate ? "text-destructive" : "text-muted-foreground")}>مێژوویا وەرگرتنێ</Label>
                  <Input 
                    type="date"
                    value={newSample.receivedDate}
                    onChange={(e) => {
                      setNewSample({...newSample, receivedDate: e.target.value});
                      if (sampleErrors.receivedDate) setSampleErrors(prev => { const n = {...prev}; delete n.receivedDate; return n; });
                    }}
                    className={cn("h-11 rounded-xl text-right text-sm border-border bg-background text-base", sampleErrors.receivedDate && "border-destructive/50 bg-destructive/5")} 
                  />
                  {sampleErrors.receivedDate && (
                    <p className="text-[10px] font-bold text-destructive text-right mt-1">{sampleErrors.receivedDate}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className={cn("text-xs font-black uppercase tracking-wide mr-1", sampleErrors.branchId ? "text-destructive" : "text-muted-foreground")}>
                    کۆدێ لقێ
                  </Label>
                  <Select 
                    value={newSample.branchId} 
                    onValueChange={(val) => {
                      const b = branches.find(x => x.id === val);
                      if (b) setNewSample({...newSample, branchId: b.id, branchName: b.name, branchCode: b.code});
                      if (sampleErrors.branchId) setSampleErrors(prev => { const n = {...prev}; delete n.branchId; return n; });
                    }}
                  >
                    <SelectTrigger className={cn("h-11 rounded-xl text-right flex-row-reverse text-sm border-border bg-background", sampleErrors.branchId && "border-destructive/50 text-destructive")}>
                      <span className="truncate">
                        {newSample.branchId ? (branches.find(x => x.id === newSample.branchId)?.code || "هەلبژێره") : "هەلبژێره"}
                      </span>
                    </SelectTrigger>
                    <SelectContent dir="rtl" className="rounded-lg border-border shadow-xl p-1 bg-background">
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.id} className="text-right font-bold py-2 rounded-md cursor-pointer text-sm">
                          {branch.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {sampleErrors.branchId && <p className="text-[10px] font-bold text-destructive px-1">{sampleErrors.branchId}</p>}
                </div>
              </div>
            </div>

            {/* Section 2: Associated Parties */}
            <div className="p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/60 bg-muted/5 space-y-4 text-right">
              <div className="flex items-center gap-2 border-b border-border/40 pb-2 mb-1">
                <span className="w-1.5 h-4 bg-primary/80 rounded-full" />
                <h4 className="text-[13px] font-black text-slate-700 dark:text-slate-300">٢. کۆمپانیا بەڵێندەر و پڕۆژە</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4.5">
                <div className="space-y-1.5">
                  <Label className={cn("text-xs font-black uppercase tracking-wide mr-1", sampleErrors.companyId ? "text-destructive" : "text-muted-foreground")}>
                    کۆمپانی (بەڵێندەر)
                  </Label>
                  <Select 
                    value={newSample.companyId} 
                    onValueChange={(val) => {
                      const c = companies.find(x => x.id === val);
                      if (c) setNewSample({...newSample, companyId: c.id, companyName: c.name, projectId: '', projectName: ''});
                      if (sampleErrors.companyId) setSampleErrors(prev => { const n = {...prev}; delete n.companyId; return n; });
                    }}
                  >
                    <SelectTrigger className={cn("h-11 rounded-xl text-right flex-row-reverse text-sm border-border bg-background", sampleErrors.companyId && "border-destructive/50 text-destructive")}>
                      <span className="truncate">
                        {newSample.companyId ? (companies.find(x => x.id === newSample.companyId)?.name || "هەلبژێره") : "هەلبژێره"}
                      </span>
                    </SelectTrigger>
                    <SelectContent dir="rtl" className="rounded-lg border-border shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={company.id} className="text-right font-bold py-2 rounded-md cursor-pointer text-sm">
                          {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {sampleErrors.companyId && <p className="text-[10px] font-bold text-destructive px-1">{sampleErrors.companyId}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-black text-muted-foreground uppercase tracking-wide mr-1">سەرپەرشتیار</Label>
                  <Select 
                    value={newSample.supervisorId} 
                    onValueChange={(val) => {
                      const s = supervisors.find(x => x.id === val);
                      if (s) setNewSample({...newSample, supervisorId: s.id, supervisorName: s.name});
                    }}
                  >
                    <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-border bg-background">
                      <span className="truncate">
                        {newSample.supervisorId ? (supervisors.find(x => x.id === newSample.supervisorId)?.name || "هەلبژێره") : "هەلبژێره"}
                      </span>
                    </SelectTrigger>
                    <SelectContent dir="rtl" className="rounded-lg border-border shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                      {supervisors.map((supervisor) => (
                        <SelectItem key={supervisor.id} value={supervisor.id} className="text-right font-bold py-2 rounded-md cursor-pointer text-sm">
                          {supervisor.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Full row for Project */}
              <div className="space-y-1.5">
                <Label className={cn("text-xs font-black uppercase tracking-wide mr-1", sampleErrors.projectId ? "text-destructive" : "text-muted-foreground")}>
                  پڕۆژە (Project)
                </Label>
                <Select 
                  disabled={!newSample.companyId}
                  value={newSample.projectId} 
                  onValueChange={(val) => {
                    const p = projects.find(x => x.id === val);
                    if (p) setNewSample({...newSample, projectId: p.id, projectName: p.projectName});
                    if (sampleErrors.projectId) setSampleErrors(prev => { const n = {...prev}; delete n.projectId; return n; });
                  }}
                >
                  <SelectTrigger className={cn("h-11 rounded-xl text-right flex-row-reverse text-sm border-border bg-background w-full", sampleErrors.projectId && "border-destructive/50 text-destructive")}>
                    <span className="truncate">
                      {newSample.projectId ? (projects.find(x => x.id === newSample.projectId)?.projectName || "پڕۆژەکێ هەلبژێره") : (newSample.companyId ? "پڕۆژەکێ هەلبژێره" : "کۆمپانیەکێ دیار بكە")}
                    </span>
                  </SelectTrigger>
                  <SelectContent dir="rtl" className="rounded-lg border-border shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                    {projects.filter(p => p.companyId === newSample.companyId).map((project) => (
                      <SelectItem key={project.id} value={project.id} className="text-right font-bold py-2 rounded-md cursor-pointer text-sm">
                        {project.projectName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {sampleErrors.projectId && <p className="text-[10px] font-bold text-destructive px-1">{sampleErrors.projectId}</p>}
              </div>
            </div>

            {/* Section 3: Test Specifications */}
            <div className="p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/60 bg-muted/5 space-y-4 text-right">
              <div className="flex items-center gap-2 border-b border-border/40 pb-2 mb-1">
                <span className="w-1.5 h-4 bg-primary/80 rounded-full" />
                <h4 className="text-[13px] font-black text-slate-700 dark:text-slate-300">٣. پێزانینێن تاقیکردنێ</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4.5">
                <div className="space-y-1.5">
                  <Label className={cn("text-xs font-black uppercase tracking-wide mr-1", sampleErrors.testId ? "text-destructive" : "text-muted-foreground")}>جورێ تێستێ</Label>
                  <Select 
                    value={newSample.testId} 
                    onValueChange={(val) => {
                      const t = tests.find(x => x.id === val);
                      if (t) setNewSample({...newSample, testId: t.id, testName: t.testName});
                      if (sampleErrors.testId) setSampleErrors(prev => { const n = {...prev}; delete n.testId; return n; });
                    }}
                  >
                    <SelectTrigger className={cn("h-11 rounded-xl text-right flex-row-reverse text-sm border-border bg-background", sampleErrors.testId && "border-destructive/50 text-destructive")}>
                      <span className="truncate">
                        {newSample.testId ? (tests.find(x => x.id === newSample.testId)?.testName || "هەلبژێره") : "هەلبژێره"}
                      </span>
                    </SelectTrigger>
                    <SelectContent dir="rtl" className="rounded-lg border-border shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                      {tests.map((test) => (
                        <SelectItem key={test.id} value={test.id} className="text-right font-bold py-2 rounded-md cursor-pointer text-sm">{test.testName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {sampleErrors.testId && <p className="text-[10px] font-bold text-destructive px-1">{sampleErrors.testId}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-black text-muted-foreground mr-1 flex items-center gap-1.5">
                    <Hash className="h-3 w-3 stroke-[2] opacity-75" />
                    ژمارا دانەیان (Test Count)
                  </Label>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between h-11 px-3 bg-slate-50/50 dark:bg-slate-900/40 border border-border rounded-xl shadow-3xs hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 focus-within:ring-2 focus-within:ring-primary/10 focus-within:border-primary">
                      <button
                        type="button"
                        onClick={() => setNewSample(prev => ({...prev, testCount: Math.max(1, prev.testCount - 1)}))}
                        className="h-7 w-7 rounded-lg bg-background hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-200 flex items-center justify-center border border-slate-200/50 dark:border-slate-800/80 shadow-3xs transition-all active:scale-90 cursor-pointer"
                      >
                        <Minus className="h-3 w-3 stroke-[3]" />
                      </button>
                      <Input 
                        type="number" 
                        value={newSample.testCount} 
                        onChange={(e) => setNewSample({...newSample, testCount: Math.max(1, Number(e.target.value) || 1)})}
                        className="h-full w-16 text-center text-sm font-black font-mono text-primary bg-transparent border-none shadow-none focus-visible:ring-0 p-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                      />
                      <button
                        type="button"
                        onClick={() => setNewSample(prev => ({...prev, testCount: prev.testCount + 1}))}
                        className="h-7 w-7 rounded-lg bg-background hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-200 flex items-center justify-center border border-slate-200/50 dark:border-slate-800/80 shadow-3xs transition-all active:scale-90 cursor-pointer"
                      >
                        <Plus className="h-3 w-3 stroke-[3]" />
                      </button>
                    </div>

                    {/* Common presets for easy one-tap selection */}
                    <div className="flex items-center gap-1.5">
                      {[1, 3, 6, 9].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setNewSample({...newSample, testCount: num})}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-extrabold font-mono transition-all duration-200 border cursor-pointer ${
                            newSample.testCount === num
                              ? "bg-primary/10 border-primary/40 text-primary shadow-3xs"
                              : "bg-background border-slate-200/60 dark:border-slate-800/60 text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:hover:bg-slate-900"
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-black text-muted-foreground uppercase tracking-wide mr-1">شوێنێ تێستێ (Location)</Label>
                <Input 
                  value={newSample.testLocation} 
                  onChange={(e) => setNewSample({...newSample, testLocation: e.target.value})}
                  className="h-11 rounded-xl text-right text-sm border-border bg-background text-base" 
                  placeholder="ناڤونیشان بنڤیسە..."
                />
              </div>

            {/* SECTION 4: PRODUCTION & WORK INFO (پێزانینێن قالبکرن و کار) */}
            <div className="p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/60 bg-muted/5 space-y-4 text-right">
              <div className="flex items-center gap-2 border-b border-border/40 pb-2 mb-1">
                <Construction className="h-4 w-4 text-primary shrink-0" />
                <h4 className="text-[13px] font-black text-slate-700 dark:text-slate-300">٤. پێزانینێن قالبکرن</h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4.5">
                {/* Mixer (Worker) */}
                <div className="space-y-1.5 sm:col-span-1">
                  <Label className="text-xs font-black text-muted-foreground mr-1 flex items-center gap-1.5">
                    <UserCheck className="h-3 w-3 stroke-[2] opacity-75" />
                    مێکسەر (خباطه)
                  </Label>
                  <Select 
                    value={newSample.workerId || ""} 
                    onValueChange={(val) => {
                      const w = workers.find(x => x.id === val);
                      if (w) setNewSample({...newSample, workerId: w.id, workerName: w.name});
                    }}
                  >
                    <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-border bg-background">
                      <span className="truncate">
                        {newSample.workerId ? (workers.find(x => x.id === newSample.workerId)?.name || "هەلبژێره") : "هەلبژێره"}
                      </span>
                    </SelectTrigger>
                    <SelectContent dir="rtl" className="rounded-lg border-border shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                      {workers.map((worker) => (
                        <SelectItem key={worker.id} value={worker.id} className="text-right font-bold py-2 rounded-md cursor-pointer text-sm">
                          {worker.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Casting Date */}
                <div className="space-y-1.5 sm:col-span-1">
                  <Label className={cn("text-xs font-black mr-1 flex items-center gap-1.5", sampleErrors.castingDate ? "text-destructive" : "text-muted-foreground")}>
                    <Calendar className="h-3 w-3 stroke-[2] opacity-75" />
                    رێکەفتا قالب کرنێ
                  </Label>
                  <Input 
                    type="date"
                    value={newSample.castingDate || ''}
                    onChange={(e) => {
                      setNewSample({...newSample, castingDate: e.target.value});
                      if (sampleErrors.castingDate) setSampleErrors(prev => { const n = {...prev}; delete n.castingDate; return n; });
                    }}
                    className={cn("h-11 rounded-xl text-right text-sm border-border bg-background font-mono", sampleErrors.castingDate && "border-destructive/50 bg-destructive/5")} 
                  />
                  {sampleErrors.castingDate && <p className="text-[10px] font-bold text-destructive px-1">{sampleErrors.castingDate}</p>}
                </div>
              </div>
            </div>

            {/* Retest Toggle and Input inside Section View */}
            <div className="p-5 rounded-2xl border border-slate-200/50 dark:border-slate-800/60 bg-muted/5 space-y-4 text-right">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-xs font-black text-slate-800 dark:text-slate-200">ئایا ئەڤ پشکنینە دووبارەیە؟ (ئیعادە فەحس)</Label>
                  <p className="text-[10px] text-slate-500 font-semibold">ئەگەر پشکنینە پاش تێکچوونێ هاتۆتەوە دووبارەکردنەوە</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNewSample(prev => ({
                      ...prev,
                      isRetest: !prev.isRetest,
                      retestLabCode: !prev.isRetest ? prev.retestLabCode : ''
                    }));
                  }}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none shadow-inner",
                    newSample.isRetest ? "bg-primary" : "bg-slate-200 dark:bg-slate-800"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out",
                      newSample.isRetest ? "-translate-x-5" : "translate-x-0"
                    )}
                  />
                </button>
              </div>

              {newSample.isRetest && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="space-y-1.5 pt-2"
                >
                  <Label className={cn("text-xs font-black mr-1 flex items-center gap-1.5", sampleErrors.retestLabCode ? "text-destructive" : "text-muted-foreground")}>
                    کۆدێ تاقیگەهێ یێ کۆن (Old Lab Code)
                  </Label>
                  <Input 
                    value={newSample.retestLabCode}
                    onChange={(e) => {
                      setNewSample({...newSample, retestLabCode: e.target.value});
                      if (sampleErrors.retestLabCode) setSampleErrors(prev => { const n = {...prev}; delete n.retestLabCode; return n; });
                    }}
                    placeholder="بۆ نموونە: 1205"
                    className={cn("h-11 rounded-xl text-right text-sm border-border bg-background font-mono", sampleErrors.retestLabCode && "border-destructive/50 bg-destructive/5")}
                  />
                  {sampleErrors.retestLabCode && <p className="text-[10px] font-bold text-destructive px-1">{sampleErrors.retestLabCode}</p>}
                </motion.div>
              )}
            </div>
            </div>
          </div>

          <div className="p-5 bg-slate-50 dark:bg-slate-950/40 flex items-center justify-between gap-4 border-t border-border">
            <Button variant="ghost" type="button" onClick={() => setIsSampleDialogOpen(false)} className="rounded-xl h-11 px-6 font-bold text-sm shrink-0 hover:bg-slate-200/50 dark:hover:bg-slate-800/80">پەشیمانبون</Button>
            <div className="flex gap-2.5 flex-1 justify-end">
              {!editingSample && (
                <Button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleCreateSample(true)}
                  className="relative rounded-2xl h-11 px-5 font-black border border-indigo-500/15 bg-indigo-500/5 hover:bg-indigo-500/10 text-indigo-650 dark:text-indigo-400 dark:border-indigo-500/20 active:scale-[0.98] transition-all duration-300 text-xs shrink-0 flex items-center gap-2 group"
                >
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500 group-hover:animate-pulse" />
                  <span>تۆمارکرن و نمونەیا نووی</span>
                </Button>
              )}
              <Button 
                disabled={isSubmitting}
                onClick={() => handleCreateSample(false)} 
                className="relative overflow-hidden rounded-2xl h-11 px-7 font-black bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 hover:brightness-105 text-white shadow-[0_4px_16px_rgba(99,102,241,0.2)] hover:shadow-[0_6px_20px_rgba(99,102,241,0.28)] transition-all duration-300 text-sm flex-1 md:flex-initial group border-none cursor-pointer"
              >
                <div className="absolute inset-0 w-1/4 h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12 -translate-x-full group-hover:translate-x-[350%] transition-transform duration-1000 ease-out" />
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {isSubmitting ? (
                    <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4.5 w-4.5" />
                  )}
                  <span>{isSubmitting ? 'تۆمارکرن...' : editingSample ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا نمونەیا نووی'}</span>
                </span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <SampleDetailsDialog 
        sample={selectedSampleForDetails} 
        isOpen={isDetailsOpen} 
        onOpenChange={setIsDetailsOpen} 
      />
    </div>
  );
}

function StatItem({ title, value, icon, color, bgColor }: { title: string, value: number, icon: React.ReactNode, color: string, bgColor: string }) {
  return (
    <div className="p-4 rounded-2xl border border-border/40 bg-card/30 backdrop-blur-sm relative group overflow-hidden">
      <div className="flex items-center justify-between relative z-10">
        <div className="space-y-1 text-right">
          <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em]">{title}</p>
          <p className="text-2xl font-display font-bold tracking-tight text-foreground">{value}</p>
        </div>
        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shadow-sm transition-all duration-500 group-hover:scale-110", bgColor, color)}>
          {icon}
        </div>
      </div>
    </div>
  );
}
