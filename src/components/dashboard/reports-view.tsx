import * as React from 'react';
import { useState, useEffect, useMemo } from 'react';
import { db, auth, handleFirestoreError, OperationType, addNotification } from '../../lib/firebase';
import { collection, onSnapshot, query, doc, updateDoc, getDocs, where, deleteField } from 'firebase/firestore';
import { Card, CardContent } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogTitle } from "../../../components/ui/dialog";
import { Label } from "../../../components/ui/label";
import { motion, AnimatePresence } from "motion/react";
import { cn, isZakhoBranch, downloadReportFile, openReportInNewTab, getSafePreviewUrl, numberToKurdishWords } from "@/lib/utils";
import { 
  FileText, 
  Search, 
  Plus, 
  Download, 
  MoreVertical, 
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Printer,
  BarChart3,
  History,
  FileCheck,
  Building2,
  Archive,
  FolderArchive,
  CheckCircle2,
  XCircle,
  Hash,
  Activity,
  Calendar,
  Wallet2,
  UploadCloud,
  FileUp,
  FileSearch,
  Trash2,
  AlertTriangle,
  AlertCircle,
  Eye,
  ArrowUpDown,
  ExternalLink,
  Copy,
  Check
} from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { getPermissions } from '../../lib/permissions';
import { PaginationControl } from '../../../components/ui/pagination-control';
import { toast } from 'sonner';
import { SampleDetailsDialog } from './sample-details-dialog';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

interface Company { id: string; name: string; }
interface Project { id: string; projectName: string; companyId: string; }

const isCubeTest = (testName?: string, departmentName?: string) => {
  const dName = (departmentName || '').toLowerCase();
  const tName = (testName || '').toLowerCase();
  
  const isConcreteDept = dName.includes('كونكریت') || 
                         dName.includes('كۆنكریت') || 
                         dName.includes('کۆنکریت') || 
                         dName.includes('concrete');
                         
  const isCubeType = tName.includes('مکعب') || 
                     tName.includes('مكعب') || 
                     tName.includes('cube') || 
                     tName.includes('cubes');
                     
  return isConcreteDept && isCubeType;
};

export function ReportsView({ currentUserProfile, onNavigate }: { currentUserProfile: any, onNavigate: (tab: string) => void }) {
  const [samples, setSamples] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [systemConfig, setSystemConfig] = useState<any>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [reportMode, setReportMode] = useState<'samples' | 'companies'>('samples');
  
  // Filters
  const [filterCompany, setFilterCompany] = useState<{id: string, name: string} | null>(null);
  const [filterProject, setFilterProject] = useState<{id: string, name: string} | null>(null);
  const [filterDepartment, setFilterDepartment] = useState<{id: string, name: string} | null>(null);
  const [filterPayment, setFilterPayment] = useState<'all' | 'paid' | 'unpaid' | 'not_reached_accounting'>('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [filterSupervisor, setFilterSupervisor] = useState<{id: string, name: string} | null>(null);
  const [filterTestLocation, setFilterTestLocation] = useState<string>('');

  const permissions = getPermissions(currentUserProfile?.role, 'reports', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);
  const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
  
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [reportToDelete, setReportToDelete] = useState<any | null>(null);
  const [editingReport, setEditingReport] = useState<any | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [searchCode, setSearchCode] = useState('');
  const [foundSample, setFoundSample] = useState<any | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [newReport, setNewReport] = useState({
    pdfUrl: '',
    verifiedBy: '',
    note: ''
  });

  const [selectedSampleForDetails, setSelectedSampleForDetails] = useState<any | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewLabCode, setPreviewLabCode] = useState<string>('');
  const [previewItem, setPreviewItem] = useState<any | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [safeUrl, setSafeUrl] = useState<string>('');
  const [showDetailsSidebar, setShowDetailsSidebar] = useState(true);

  useEffect(() => {
    if (!previewPdfUrl) {
      setSafeUrl('');
      return;
    }
    const url = getSafePreviewUrl(previewPdfUrl);
    setSafeUrl(url);
    return () => {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    };
  }, [previewPdfUrl]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'receivedDate', direction: 'desc' });

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const branches = currentUserProfile?.allowedBranches || [];

    let q = query(collection(db, 'samples'));
    let paymentsQ = query(collection(db, 'payments'));
    let resultsQ = query(collection(db, 'results'));
    if (!isAdmin && branches.length > 0) {
      q = query(collection(db, 'samples'), where('branchId', 'in', branches));
      paymentsQ = query(collection(db, 'payments'), where('branchId', 'in', branches));
      resultsQ = query(collection(db, 'results'), where('branchId', 'in', branches));
    }

    const unsubSamples = onSnapshot(q, (s) => {
      setSamples(s.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'samples');
      setLoading(false);
    });

    const unsubPayments = onSnapshot(paymentsQ, (s) => {
      setPayments(s.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments');
    });

    const unsubResults = onSnapshot(resultsQ, (s) => {
      setResults(s.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'results');
    });

    const unsubCompanies = onSnapshot(collection(db, 'companies'), (s) => {
      setCompanies(s.docs.map(d => ({ id: d.id, name: d.data().name })));
    });

    const unsubProjects = onSnapshot(collection(db, 'projects'), (s) => {
      setProjects(s.docs.map(d => ({ id: d.id, projectName: d.data().projectName, companyId: d.data().companyId })));
    });

    const unsubDepartments = onSnapshot(collection(db, 'departments'), (s) => {
      setDepartments(s.docs.map(d => ({ id: d.id, name: d.data().name })));
    });

    const unsubSupervisors = onSnapshot(collection(db, 'supervisors'), (s) => {
      setSupervisors(s.docs.map(d => ({ id: d.id, name: d.data().name })));
    });

    const docRef = doc(db, 'system_settings', 'global');
    const unsubSystem = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        setSystemConfig(snapshot.data());
      }
    }, (error) => {
      console.error("Error loading system settings in ReportsView:", error);
    });

    return () => {
      unsubSamples();
      unsubPayments();
      unsubResults();
      unsubCompanies();
      unsubProjects();
      unsubDepartments();
      unsubSupervisors();
      unsubSystem();
    };
  }, [currentUserProfile?.uid, currentUserProfile?.role, JSON.stringify(currentUserProfile?.allowedBranches)]);

  const combinedData = useMemo(() => {
    let data = samples
      .map(s => {
        const payment = payments.find(p => p.labCode === s.labCode);
        const result = results.find(r => r.labCode === s.labCode);
        const priceStr = String(s.price || result?.resultValue || '0');
        const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
        const paidAmount = payment ? (payment.amount || 0) : 0;
        const isPaid = payment?.status === 'paid';
        const remaining = isPaid ? 0 : (numericPrice - paidAmount);
        
        const isCompleted = s.status === 'completed';
        const reachedAccounting = payment !== undefined;
        const notReachedAccounting = isCompleted && !reachedAccounting;

        const foundCompany = companies.find(c => c.id === s.companyId || c.name === s.companyName || c.id === s.companyName);
        const companyName = foundCompany?.name || s.companyName || '---';
        const foundProject = projects.find(p => p.id === s.projectId || p.projectName === s.projectName || p.id === s.projectName);
        const projectName = foundProject?.projectName || s.projectName || '---';

        return {
          ...s,
          companyName,
          projectName,
          isPaid,
          remainingAmount: remaining > 0 ? remaining : 0,
          notReachedAccounting,
          resultValue: result?.resultValue || '',
          resultName: result?.resultName || s.resultName || ''
        };
      });

    // Apply Filters
    if (globalSearch) {
      const low = globalSearch.toLowerCase();
      data = data.filter(item => 
        item.labCode?.toLowerCase().includes(low) || 
        item.companyName?.toLowerCase().includes(low) ||
        item.projectName?.toLowerCase().includes(low)
      );
    }

    if (filterCompany) data = data.filter(item => item.companyId === filterCompany.id || item.companyName === filterCompany.name);
    
    if (filterDepartment) {
      data = data.filter(item => item.departmentId === filterDepartment.id || item.departmentName === filterDepartment.name);
    }

    if (filterStartDate) {
      data = data.filter(item => {
        if (!item.receivedDate) return false;
        return item.receivedDate >= filterStartDate;
      });
    }

    if (filterEndDate) {
      data = data.filter(item => {
        if (!item.receivedDate) return false;
        return item.receivedDate <= filterEndDate;
      });
    }

    if (filterPayment !== 'all') {
      if (filterPayment === 'paid') {
        data = data.filter(item => item.isPaid);
      } else if (filterPayment === 'unpaid') {
        data = data.filter(item => !item.isPaid);
      } else if (filterPayment === 'not_reached_accounting') {
        data = data.filter(item => item.notReachedAccounting);
      }
    }

    if (filterSupervisor) {
      data = data.filter(item => item.supervisorId === filterSupervisor.id || item.supervisorName === filterSupervisor.name);
    }

    if (filterTestLocation) {
      data = data.filter(item => item.testLocation === filterTestLocation);
    }

    return data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  }, [samples, payments, results, globalSearch, filterCompany, filterDepartment, filterStartDate, filterEndDate, filterPayment, filterSupervisor, filterTestLocation, companies, projects]);

  const uniqueLocations = useMemo(() => {
    const locs = new Set<string>();
    samples.forEach(s => {
      if (filterCompany) {
        const isMatch = s.companyId === filterCompany.id || s.companyName === filterCompany.name;
        if (!isMatch) return;
      }
      if (s.testLocation && s.testLocation.trim()) {
        locs.add(s.testLocation.trim());
      }
    });
    return Array.from(locs).sort();
  }, [samples, filterCompany]);

  const companySummary = useMemo(() => {
    const summary: Record<string, any> = {};
    combinedData.forEach(item => {
      const key = item.companyId || item.companyName;
      if (!summary[key]) {
        summary[key] = {
          companyId: item.companyId,
          companyName: item.companyName,
          reportCount: 0,
          totalDebt: 0,
          paidCount: 0,
          unpaidCount: 0
        };
      }
      summary[key].reportCount++;
      if (item.isPaid) summary[key].paidCount++;
      else {
        summary[key].unpaidCount++;
        summary[key].totalDebt += item.remainingAmount;
      }
    });
    return Object.values(summary).sort((a, b) => b.reportCount - a.reportCount);
  }, [combinedData]);

  const totalRemaining = useMemo(() => {
    return combinedData.reduce((acc, curr) => acc + (curr.isPaid ? 0 : curr.remainingAmount), 0);
  }, [combinedData]);

  const totalPaid = useMemo(() => {
    return combinedData.reduce((acc, curr) => {
      const payment = payments.find(p => p.labCode === curr.labCode);
      return acc + (payment?.amount || 0);
    }, 0);
  }, [combinedData, payments]);

  const totalUnpaidCount = useMemo(() => {
    return combinedData.filter(i => !i.isPaid && !i.notReachedAccounting).length;
  }, [combinedData]);

  const totalPaidCount = useMemo(() => {
    return combinedData.filter(i => i.isPaid).length;
  }, [combinedData]);

  const totalAllUnpaidCount = useMemo(() => {
    return combinedData.filter(i => !i.isPaid).length;
  }, [combinedData]);

  const totalNotReachedCount = useMemo(() => {
    return combinedData.filter(i => i.notReachedAccounting).length;
  }, [combinedData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [reportMode, globalSearch, filterCompany, filterDepartment, filterStartDate, filterEndDate, filterPayment, filterSupervisor, filterTestLocation]);

  const sortedSamples = useMemo(() => {
    if (!sortConfig) return combinedData;

    const sorted = [...combinedData].sort((a, b) => {
      let aVal: any = a[sortConfig.key];
      let bVal: any = b[sortConfig.key];

      if (sortConfig.key === 'company' || sortConfig.key === 'companyName') {
        aVal = a.companyName;
        bVal = b.companyName;
      } else if (sortConfig.key === 'project' || sortConfig.key === 'projectName') {
        aVal = a.projectName;
        bVal = b.projectName;
      } else if (sortConfig.key === 'payment') {
        const aPayment = a.isPaid ? 'paid' : (a.notReachedAccounting ? 'not_reached' : 'unpaid');
        const bPayment = b.isPaid ? 'paid' : (b.notReachedAccounting ? 'not_reached' : 'unpaid');
        aVal = aPayment;
        bVal = bPayment;
      } else if (sortConfig.key === 'status') {
        aVal = a.status;
        bVal = b.status;
      }

      if (aVal === undefined) aVal = '';
      if (bVal === undefined) bVal = '';

      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [combinedData, sortConfig]);

  const currentData = useMemo(() => {
    const data = reportMode === 'samples' ? sortedSamples : companySummary;
    const startIndex = (currentPage - 1) * itemsPerPage;
    return data.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedSamples, companySummary, reportMode, currentPage]);

  const totalPages = Math.ceil((reportMode === 'samples' ? sortedSamples.length : companySummary.length) / itemsPerPage);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (foundSample && !foundSample.isPaid) {
      toast.error("تۆمارکردن یان بارکردنا ڕاپۆرتێ بۆ تاقیکردنەوەیا نەدراو ڕێگەپێنەدراوە!");
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.type !== 'application/pdf') {
      toast.error("تکایە تەنها فایلا PDF باربکە!");
      return;
    }
    
    if (file.size > 1.5 * 1024 * 1024) {
      toast.error("فایل زۆر مەزنە! لوتفەن فایلەکێ کێمتر ژ 1.5 مێگابایت هەلبژێرە یان لینکەک دابنێ.");
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setNewReport(prev => ({ ...prev, pdfUrl: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (foundSample && !foundSample.isPaid) return;
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (foundSample && !foundSample.isPaid) {
      toast.error("تۆمارکردن یان بارکردنا ڕاپۆرتێ بۆ تاقیکردنەوەیا نەدراو ڕێگەپێنەدراوە!");
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast.error("تکایە تەنها فایلا PDF باربکە!");
      return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
      toast.error("فایل زۆر مەزنە! لوتفەن فایلەکێ کێمتر ژ 1.5 مێگابایت هەلبژێرە یان لینکەک دابنێ.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setNewReport(prev => ({ ...prev, pdfUrl: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setSearchCode('');
    setFoundSample(null);
    setDuplicateError(null);
    setEditingReport(null);
    setNewReport({ pdfUrl: '', verifiedBy: '', note: '' });
    setIsDragging(false);
  };

  const handleSearchSample = (codeOverride?: string) => {
    const code = (codeOverride || searchCode).trim();
    if (!code) return;
    
    const normalizedTyped = code.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()).toLowerCase();
    
    const sample = combinedData.find(s => {
      if (!s.labCode) return false;
      const normalizedSample = s.labCode.toString().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()).toLowerCase().trim();
      return normalizedSample === normalizedTyped;
    });

    if (sample) {
      if (sample.report && !editingReport) {
        setDuplicateError("ئەڤ کۆدە پێشتر ڕاپۆرتا وێ هاتیە بارکرن!");
        setFoundSample(null);
      } else {
        setFoundSample(sample);
        setDuplicateError(null);
      }
    } else {
      setFoundSample(null);
      setDuplicateError("چ نمونە ب ڤی کۆدی نەهاتنە دیتن!");
    }
  };

  const matchingSamples = useMemo(() => {
    if (!searchCode.trim()) return [];
    const normalized = searchCode.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString()).toLowerCase();
    return combinedData.filter(s => 
      ((s.labCode?.toLowerCase().includes(normalized)) ||
       (s.companyName?.toLowerCase().includes(normalized)) ||
       (s.projectName?.toLowerCase().includes(normalized))) && 
      (!s.report || editingReport)
    ).slice(0, 5);
  }, [combinedData, searchCode, editingReport]);

  const handleSaveReport = async () => {
    if (!foundSample || !newReport.pdfUrl) return;
    if (!foundSample.isPaid) {
      toast.error("تۆمارکردن یان بارکردنا ڕاپۆرتێ بۆ تاقیکردنەوەیا نەدراو ڕێگەپێنەدراوە!");
      return;
    }
    setIsUploading(true);
    try {
      const qrTextData = (newReport.pdfUrl && newReport.pdfUrl.startsWith('http')) 
        ? newReport.pdfUrl 
        : JSON.stringify({
            labCode: foundSample.labCode,
            company: foundSample.companyName,
            project: foundSample.projectName,
            test: foundSample.testName,
            date: foundSample.receivedDate || '',
            url: newReport.pdfUrl
          });
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(qrTextData)}`;

      await updateDoc(doc(db, 'samples', foundSample.id), {
        status: 'completed', // automatically complete/archive since it's paid and report is uploaded!
        report: {
          ...newReport,
          qrCode: qrUrl,
          uploadedAt: new Date().toISOString(),
          uploadedBy: auth.currentUser?.email
        }
      });
      await addNotification(
        'بارکرنا راپۆرتێ',
        `راپۆرتا پشکنینێ بۆ نمونا کۆدێ ${foundSample.labCode} ب سەرکەفتی هاتە بارکرن و ئەرشیفکرن و کۆدێ QR بۆ هاتە زێدەکرن`,
        'success',
        foundSample.branchId
      );
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `samples/${foundSample.id}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleArchiveSample = async (item: any) => {
    const pdfLink = item.report?.pdfUrl || '';
    const qrTextData = (pdfLink && pdfLink.startsWith('http'))
      ? pdfLink
      : JSON.stringify({
          labCode: item.labCode,
          company: item.companyName,
          project: item.projectName,
          test: item.testName,
          date: item.receivedDate || '',
          url: pdfLink
        });
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(qrTextData)}`;

    try {
      const reportData = item.report || {};
      await updateDoc(doc(db, 'samples', item.id), {
        status: 'completed',
        report: {
          ...reportData,
          qrCode: qrUrl,
          archivedAt: new Date().toISOString(),
          archivedBy: auth.currentUser?.email || 'N/A'
        }
      });

      await addNotification(
        'ئەرشیفکرنا ڕاپۆرتێ',
        `ڕاپۆرتا پشکنینێ بۆ نمونا کۆدێ ${item.labCode} و کۆدێ QR ب سەرکەفتی هاتە ئەرشیفکرن`,
        'success',
        item.branchId
      );

      toast.success("ڕاپۆرت ب سەرکەفتی هاتە ئەرشیفکرن و کۆدێ QR بۆ هاتە زێدەکرن!");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `samples/${item.id}`);
    }
  };

  const exportToPDF = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading("جام ساغکرنا ڕاپۆرتا PDF...");
    
    try {
      const printContainer = document.createElement('div');
      printContainer.style.position = 'fixed';
      printContainer.style.left = '-9999px';
      printContainer.style.top = '0';
      printContainer.style.width = '1200px'; 
      printContainer.style.backgroundColor = '#ffffff';
      printContainer.style.color = '#000000';
      printContainer.style.padding = '40px';
      printContainer.style.direction = 'rtl';
      printContainer.style.fontFamily = '"Vazirmatn", "Inter", sans-serif';

      const curLabName = systemConfig?.labName || "رێڤەبەریا تاقیگەها بیناسازی زاخۆ";
      const curPhone = systemConfig?.phoneNumber || "+964 750 123 4567";
      const curFooterKurdish = systemConfig?.reportFooterKurdish || "ئەم پشکنینە پشتی پێ بەستراوە بە پێوەرێن جیهانی و تاقیکردنەوەیا ئەندازیاری";
      const curFooterEnglish = systemConfig?.reportFooterEnglish || "This technical report is generated in accordance with international laboratory test procedures.";

      let filterDescParts = [];
      if (globalSearch) filterDescParts.push('گەران: "' + globalSearch + '"');
      if (filterCompany) filterDescParts.push('کۆمپانیا: "' + filterCompany.name + '"');
      if (filterDepartment) filterDescParts.push('بەش: "' + filterDepartment.name + '"');
      if (filterSupervisor) filterDescParts.push('سەرپەرشتیار: "' + filterSupervisor.name + '"');
      if (filterTestLocation) filterDescParts.push('شوێنێ تێستێ: "' + filterTestLocation + '"');
      if (filterStartDate || filterEndDate) {
        let dateRange = 'ڕێکەفت: ';
        if (filterStartDate && filterEndDate) dateRange += `${filterStartDate} تا ${filterEndDate}`;
        else if (filterStartDate) dateRange += `ژ ${filterStartDate}`;
        else if (filterEndDate) dateRange += `تا ${filterEndDate}`;
        filterDescParts.push(dateRange);
      }
      const filterDescription = filterDescParts.length > 0 
        ? '<p style="font-size: 11px; font-weight: bold; color: #475569; margin: 8px 0 0 0;">فلتەر: ' + filterDescParts.join(' | ') + '</p>'
        : '';

      if (reportMode === 'samples') {
        const totalCount = sortedSamples.length;
        const paidCount = sortedSamples.filter(s => s.isPaid).length;
        const unpaidCount = totalCount - paidCount;
        const uploadedCount = sortedSamples.filter(s => s.report?.pdfUrl).length;

        const tableRows = sortedSamples.map((item, index) => {
          let statusText = 'د کاردا';
          let statusBg = '#e0f2fe';
          let statusColor = '#0369a1';
          
          if (item.status === 'completed') {
            statusText = item.isPaid ? 'ئەرشیف' : 'ژمێریار';
            statusBg = item.isPaid ? '#ecfdf5' : '#fef2f2';
            statusColor = item.isPaid ? '#047857' : '#b91c1c';
          } else if (item.status === 'pending') {
            statusText = 'ل هیڤیێ';
            statusBg = '#fef3c7';
            statusColor = '#d97706';
          }

          const labCodeDisplay = isZakhoBranch(item.branchCode) 
            ? item.labCode + " - ZA - " + (item.receivedDate?.split('-')[0] || '')
            : item.labCode + " - " + (item.branchCode || '---') + " - " + (item.receivedDate?.split('-')[0] || '');

          const reportStatusText = item.report?.pdfUrl ? 'یا بارکرییە (PDF)' : 'نەهاتیە بارکرن';
          const reportStatusColor = item.report?.pdfUrl ? '#047857' : '#94a3b8';

          return ' \
            <tr style="border-bottom: 1px solid #e2e8f0; background-color: #ffffff;"> \
              <td style="padding: 10px; font-size: 10.5px; font-weight: bold; color: #64748b; text-align: center; border: 1px solid #e2e8f0; font-family: monospace;">' + (index + 1) + '</td> \
              <td style="padding: 10px; font-size: 11.5px; font-weight: 900; color: #0f172a; border: 1px solid #e2e8f0; direction: ltr; text-align: right; font-family: monospace;">' + labCodeDisplay + '</td> \
              <td style="padding: 10px; border: 1px solid #e2e8f0;"> \
                <p style="font-size: 11.5px; font-weight: bold; color: #0f172a; margin: 0; line-height: 1.3;">' + (item.companyName || '---') + '</p> \
                <p style="font-size: 9.5px; font-weight: 500; color: #64748b; margin: 2px 0 0 0; line-height: 1.1;">' + (item.projectName || '---') + '</p> \
              </td> \
              <td style="padding: 10px; font-size: 10.5px; font-weight: bold; color: #334155; border: 1px solid #e2e8f0;">' + (item.testName || '---') + '</td> \
              <td style="padding: 10px; font-size: 10.5px; border: 1px solid #e2e8f0; font-family: monospace; text-align: right;">' + (item.receivedDate || '---') + '</td> \
              <td style="padding: 10px; text-align: center; border: 1px solid #e2e8f0;"> \
                <span style="display: inline-block; padding: 2px 8px; font-size: 9.5px; font-weight: 900; border-radius: 9999px; background-color: ' + (item.isPaid ? '#ecfdf5' : '#fef2f2') + '; color: ' + (item.isPaid ? '#047857' : '#b91c1c') + '; border: 1px solid ' + (item.isPaid ? '#d1fae5' : '#fee2e2') + ';"> \
                  ' + (item.isPaid ? 'هاتیەدان' : 'نەهاتیەدان') + ' \
                </span> \
              </td> \
              <td style="padding: 10px; text-align: center; border: 1px solid #e2e8f0; font-size: 10.5px; font-weight: bold; color: ' + reportStatusColor + ';"> \
                ' + reportStatusText + ' \
              </td> \
              <td style="padding: 10px; text-align: center; border: 1px solid #e2e8f0;"> \
                <span style="display: inline-block; padding: 2px 8px; font-size: 9.5px; font-weight: 900; border-radius: 9999px; background-color: ' + statusBg + '; color: ' + statusColor + ';"> \
                  ' + statusText + ' \
                </span> \
              </td> \
            </tr> \
          ';
        }).join('');

        printContainer.innerHTML = ' \
          <div style="width: 100%; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; background-color: #ffffff;"> \
             \
            <!-- Header Banner --> \
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #10b981; padding-bottom: 16px; margin-bottom: 20px;"> \
              <div style="display: flex; align-items: center; gap: 16px;"> \
                <img src="/images/logo26.png" style="height: 64px; width: 64px; object-fit: contain;" alt="Logo" onerror="this.src=\'/images/logo-1.png\'" /> \
                <div style="text-align: right;"> \
                  <h1 style="font-size: 18px; font-weight: 900; color: #1e293b; margin: 0; line-height: 1.2;">' + curLabName + '</h1> \
                  <p style="font-size: 11px; font-weight: 700; color: #64748b; margin: 4px 0 0 0;">ڕاپۆرتا کورتکریا دۆسیێن تاقیگەهێ / Lab Reports Summary</p> \
                </div> \
              </div> \
              <div style="text-align: left; font-size: 10px; color: #64748b; line-height: 1.5; direction: ltr;"> \
                <p style="margin: 0; font-weight: bold; text-align: right;">ڕێکەفت: ' + new Date().toLocaleDateString('ku-IQ', { year: 'numeric', month: 'long', day: 'numeric' }) + '</p> \
                <p style="margin: 2px 0 0 0; font-weight: bold; font-family: monospace; text-align: right;">Time: ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) + '</p> \
                <p style="margin: 2px 0 0 0; font-weight: bold; text-align: right; direction: rtl;">مۆبایل: ' + curPhone + '</p> \
              </div> \
            </div> \
             \
            <!-- Report Title and Context --> \
            <div style="text-align: center; margin-bottom: 20px;"> \
              <h2 style="font-size: 15px; font-weight: 900; color: #059669; text-decoration: underline; margin: 0;">کورتیا لایستێ ڕاپۆرتێن پشکنینان (Tests Reports Summary List)</h2> \
              ' + filterDescription + ' \
            </div> \
 \
            <!-- KPI Summary Cards --> \
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 20px;"> \
              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center;"> \
                <p style="font-size: 10px; font-weight: bold; color: #64748b; margin: 0;">کۆملا دۆسیان (Total Samples)</p> \
                <h3 style="font-size: 16px; font-weight: 900; color: #0f172a; margin: 4px 0 0 0;">' + totalCount + '</h3> \
              </div> \
              <div style="background-color: #ecfdf5; border: 1px solid #d1fae5; border-radius: 8px; padding: 10px; text-align: center;"> \
                <p style="font-size: 10px; font-weight: bold; color: #065f46; margin: 0;">ڕاپۆرتێن بارکری (Uploaded Reports)</p> \
                <h3 style="font-size: 16px; font-weight: 900; color: #047857; margin: 4px 0 0 0;">' + uploadedCount + '</h3> \
              </div> \
              <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; padding: 10px; text-align: center;"> \
                <p style="font-size: 10px; font-weight: bold; color: #92400e; margin: 0;">پێشەکیا پارەدانی (Paid Samples)</p> \
                <h3 style="font-size: 16px; font-weight: 900; color: #d97706; margin: 4px 0 0 0;">' + paidCount + '</h3> \
              </div> \
              <div style="background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 8px; padding: 10px; text-align: center;"> \
                <p style="font-size: 10px; font-weight: bold; color: #991b1b; margin: 0;">فایلێن مایی (Unrecorded/Unpaid)</p> \
                <h3 style="font-size: 16px; font-weight: 900; color: #b91c1c; margin: 4px 0 0 0;">' + unpaidCount + '</h3> \
              </div> \
            </div> \
             \
            <!-- Table --> \
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; direction: rtl; text-align: right;"> \
              <thead> \
                <tr style="background-color: #059669; color: #ffffff;"> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: center; width: 40px;">#</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: right; width: 140px;">کۆدێ تاقیگەهێ</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: right;">کۆمپانیا & پڕۆژە</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: right; width: 180px;">جۆرێ تێستی</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: right; width: 100px;">ڕێکەفت</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: center; width: 100px;">پارەدان</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: center; width: 120px;">ڕاپۆرتا PDF</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #059669; text-align: center; width: 100px;">بارودۆخ</th> \
                </tr> \
              </thead> \
              <tbody> \
                ' + tableRows + ' \
              </tbody> \
            </table> \
             \
            <!-- Bottom Signatures --> \
            <div style="margin-top: 30px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; text-align: center; margin-bottom: 20px;"> \
              <div> \
                <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">پشکنەر / Engineer</p> \
                <div style="height: 35px;"></div> \
                <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p> \
              </div> \
              <div> \
                <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">مۆر و مۆرکرن / Seal</p> \
                <div style="height: 35px;"></div> \
                <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p> \
              </div> \
              <div> \
                <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">ڕێڤەبەرێ تاقیگەهێ / Director</p> \
                <div style="height: 35px;"></div> \
                <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p> \
              </div> \
            </div> \
 \
            <!-- Footers --> \
            <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 24px; text-align: center; font-size: 9px; color: #64748b; line-height: 1.6;"> \
              <p style="margin: 0; font-weight: bold; color: #475569;">' + curFooterKurdish + '</p> \
              <p style="margin: 4px 0 0 0; font-weight: bold; font-family: sans-serif;">' + curFooterEnglish + '</p> \
              <p style="margin: 8px 0 0 0; font-size: 8px; font-weight: bold; color: #94a3b8;">ئەڤ کورتەیە ب شێوازەکێ فەرمی ژ سیستەما ڕێکخستنا رێڤەبەریا تاقیگەها بیناسازی زاخۆ هاتیە هەناردەکرن</p> \
            </div> \
          </div> \
        ';
      } else {
        // Companies report mode
        const totalComps = companySummary.length;
        const totalReportsCount = companySummary.reduce((acc, curr) => acc + curr.reportCount, 0);
        const totalDebtAmount = companySummary.reduce((acc, curr) => acc + curr.totalDebt, 0);

        const tableRows = companySummary.map((item, index) => {
          return ' \
            <tr style="border-bottom: 1px solid #e2e8f0; background-color: #ffffff;"> \
              <td style="padding: 10px; font-size: 11px; font-weight: bold; color: #64748b; text-align: center; border: 1px solid #e2e8f0; font-family: monospace;">' + (index + 1) + '</td> \
              <td style="padding: 10px; font-size: 11.5px; font-weight: bold; color: #0f172a; border: 1px solid #e2e8f0; text-align: right;">' + (item.companyName || '---') + '</td> \
              <td style="padding: 10px; font-size: 11px; border: 1px solid #e2e8f0; text-align: center; font-weight: bold;">' + item.reportCount + '</td> \
              <td style="padding: 10px; font-size: 11px; border: 1px solid #e2e8f0; text-align: center; font-weight: bold; color: #047857;">' + item.paidCount + '</td> \
              <td style="padding: 10px; font-size: 11px; border: 1px solid #e2e8f0; text-align: center; font-weight: bold; color: #b91c1c;">' + item.unpaidCount + '</td> \
              <td style="padding: 10px; font-size: 11px; border: 1px solid #e2e8f0; text-align: left; font-weight: 900; color: #0f172a; direction: ltr; font-family: monospace;">' + item.totalDebt.toLocaleString(undefined, { minimumFractionDigits: 0 }) + ' IQD</td> \
            </tr> \
          ';
        }).join('');

        printContainer.innerHTML = ' \
          <div style="width: 100%; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; background-color: #ffffff;"> \
             \
            <!-- Header Banner --> \
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #6366f1; padding-bottom: 16px; margin-bottom: 20px;"> \
              <div style="display: flex; align-items: center; gap: 16px;"> \
                <img src="/images/logo26.png" style="height: 64px; width: 64px; object-fit: contain;" alt="Logo" onerror="this.src=\'/images/logo-1.png\'" /> \
                <div style="text-align: right;"> \
                  <h1 style="font-size: 18px; font-weight: 900; color: #1e293b; margin: 0; line-height: 1.2;">' + curLabName + '</h1> \
                  <p style="font-size: 11px; font-weight: 700; color: #64748b; margin: 4px 0 0 0;">کورتیا دارایی یا کۆمپانیایان / Companies Financial Summary</p> \
                </div> \
              </div> \
              <div style="text-align: left; font-size: 10px; color: #64748b; line-height: 1.5; direction: ltr;"> \
                <p style="margin: 0; font-weight: bold; text-align: right;">ڕێکەفت: ' + new Date().toLocaleDateString('ku-IQ', { year: 'numeric', month: 'long', day: 'numeric' }) + '</p> \
                <p style="margin: 2px 0 0 0; font-weight: bold; font-family: monospace; text-align: right;">Time: ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) + '</p> \
                <p style="margin: 2px 0 0 0; font-weight: bold; text-align: right; direction: rtl;">مۆبایل: ' + curPhone + '</p> \
              </div> \
            </div> \
             \
            <!-- Report Title and Context --> \
            <div style="text-align: center; margin-bottom: 20px;"> \
              <h2 style="font-size: 15px; font-weight: 900; color: #4f46e5; text-decoration: underline; margin: 0;">ڕاپۆرتا پوختەیا جۆرێ کارکرن و قەرزێن کۆمپانیایان (Companies Liabilities Summary)</h2> \
              ' + filterDescription + ' \
            </div> \
 \
            <!-- KPI Summary Cards --> \
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 20px;"> \
              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center;"> \
                <p style="font-size: 10px; font-weight: bold; color: #64748b; margin: 0;">کۆملا کۆمپانیایان (Active Companies)</p> \
                <h3 style="font-size: 16px; font-weight: 900; color: #0f172a; margin: 4px 0 0 0;">' + totalComps + '</h3> \
              </div> \
              <div style="background-color: #ecfdf5; border: 1px solid #d1fae5; border-radius: 8px; padding: 10px; text-align: center;"> \
                <p style="font-size: 10px; font-weight: bold; color: #065f46; margin: 0;">کۆملا پشکنینان (Total Laboratory Tests)</p> \
                <h3 style="font-size: 16px; font-weight: 900; color: #047857; margin: 4px 0 0 0;">' + totalReportsCount + '</h3> \
              </div> \
              <div style="background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 8px; padding: 10px; text-align: center;"> \
                <p style="font-size: 10px; font-weight: bold; color: #991b1b; margin: 0;">کۆملا قەرزێن مایی (Total Outstanding Balances)</p> \
                <h3 style="font-size: 16px; font-weight: 900; color: #b91c1c; margin: 4px 0 0 0; direction: ltr; font-family: monospace;">' + totalDebtAmount.toLocaleString(undefined, { minimumFractionDigits: 0 }) + ' IQD</h3> \
                <p style="font-size: 9px; font-weight: bold; color: #7f1d1d; margin: 4px 0 0 0; direction: rtl; line-height: 1.3;">تەنێ (' + numberToKurdishWords(totalDebtAmount) + ') دینارێن عێراقی</p> \
              </div> \
            </div> \
             \
            <!-- Table --> \
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; direction: rtl; text-align: right;"> \
              <thead> \
                <tr style="background-color: #4f46e5; color: #ffffff;"> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #4f46e5; text-align: center; width: 40px;">#</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #4f46e5; text-align: right;">ناڤێ کۆمپانیێ / Company Name</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #4f46e5; text-align: center; width: 150px;">کۆملا کاران (Tests)</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #4f46e5; text-align: center; width: 120px;">هاتیەدان (Paid)</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #4f46e5; text-align: center; width: 120px;">نەهاتیەدان (Unpaid)</th> \
                  <th style="padding: 10px; font-size: 11px; font-weight: 900; border: 1px solid #4f46e5; text-align: left; width: 160px;">کۆملا قەرزان (Liabilities)</th> \
                </tr> \
              </thead> \
              <tbody> \
                ' + tableRows + ' \
              </tbody> \
            </table> \
             \
            <!-- Written Debt Summary Statement --> \
            <div style="border: 1px dashed #f59e0b; background-color: #fffbeb; border-radius: 8px; padding: 10px 14px; margin-bottom: 20px; direction: rtl; text-align: right; line-height: 1.5;"> \
              <span style="font-size: 11px; font-weight: bold; color: #b45309;">کۆژمێ گشتی یێ قەرزێن مایی ب نڤیسین (Written Outstanding Balance):</span> \
              <span style="font-size: 12px; font-weight: 900; color: #78350f; margin-right: 6px;">تەنێ (' + numberToKurdishWords(totalDebtAmount) + ') دینارێن عێراقی ل سەر کۆمپانیێن ناڤبری ماینە.</span> \
            </div> \
             \
            <!-- Signatures --> \
            <div style="margin-top: 30px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; text-align: center; margin-bottom: 20px;"> \
              <div> \
                <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">پشکنەر / Engineer</p> \
                <div style="height: 35px;"></div> \
                <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p> \
              </div> \
              <div> \
                <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">مۆر و مۆرکرن / Seal</p> \
                <div style="height: 35px;"></div> \
                <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p> \
              </div> \
              <div> \
                <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">ڕێڤەبەرێ تاقیگەهێ / Director</p> \
                <div style="height: 35px;"></div> \
                <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p> \
              </div> \
            </div> \
 \
            <!-- Footer terms --> \
            <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 24px; text-align: center; font-size: 9px; color: #64748b; line-height: 1.6;"> \
              <p style="margin: 0; font-weight: bold; color: #475569;">' + curFooterKurdish + '</p> \
              <p style="margin: 4px 0 0 0; font-weight: bold; font-family: sans-serif;">' + curFooterEnglish + '</p> \
            </div> \
          </div> \
        ';
      }

      document.body.appendChild(printContainer);

      const canvas = await html2canvas(printContainer, {
        scale: 2, 
        useCORS: true, 
        allowTaint: true,
        backgroundColor: '#ffffff'
      });

      document.body.removeChild(printContainer);

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });

      const imgWidth = 297; 
      const pageHeight = 210; 
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const pdfFileName = reportMode === 'samples' 
        ? "Reports_Summary_" + new Date().toISOString().split('T')[0] + ".pdf"
        : "Companies_Liabilities_" + new Date().toISOString().split('T')[0] + ".pdf";
        
      pdf.save(pdfFileName);
      toast.success("ڕاپۆرت ب سەرکەفتی هاتە دورستکرن و دابرکان!");
    } catch (err) {
      console.error("Failed to generate summary PDF: ", err);
      toast.error("تێکچوونەک هەیە د دورستکرنا ڕاپۆرتێ دا");
    } finally {
      setIsExporting(false);
      toast.dismiss(toastId);
    }
  };

  const renderSamplesTable = () => (
    <div className="overflow-x-auto no-scrollbar">
      <Table>
        <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
          <TableRow className="border-none hover:bg-transparent">
            <TableHead className="hidden md:table-cell text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
            <TableHead 
              className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors animate-fade-in"
              onClick={() => requestSort('labCode')}
            >
              <div className="flex items-center gap-1.5 justify-end">
                <span>کۆدێ تاقیگەهێ</span>
                <ArrowUpDown className="h-3 w-3 opacity-20" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
              onClick={() => requestSort('payment')}
            >
              <div className="flex items-center gap-1.5 justify-end">
                <span>پارەدان</span>
                <ArrowUpDown className="h-3 w-3 opacity-20" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
              onClick={() => requestSort('companyName')}
            >
              <div className="flex items-center gap-1.5 justify-end">
                <span>کۆمپانیا & پڕۆژە</span>
                <ArrowUpDown className="h-3 w-3 opacity-20" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
              onClick={() => requestSort('testName')}
            >
              <div className="flex items-center gap-1.5 justify-end">
                <span>جۆرێ تێستی</span>
                <ArrowUpDown className="h-3 w-3 opacity-20" />
              </div>
            </TableHead>
            <TableHead className="hidden md:table-cell text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">مێكسەر</TableHead>
            <TableHead className="hidden md:table-cell text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">قالب کردنێ</TableHead>
            <TableHead 
              className="hidden sm:table-cell text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
              onClick={() => requestSort('receivedDate')}
            >
              <div className="flex items-center gap-1.5 justify-end">
                <span>ڕێکەفت</span>
                <ArrowUpDown className="h-3 w-3 opacity-20" />
              </div>
            </TableHead>
            <TableHead 
              className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
              onClick={() => requestSort('status')}
            >
              <div className="flex items-center gap-1.5 justify-end">
                <span>بارودۆخ</span>
                <ArrowUpDown className="h-3 w-3 opacity-20" />
              </div>
            </TableHead>
            <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-28">ڕاپۆرت</TableHead>
            <TableHead className="text-center text-[10px] font-black h-10 pl-6 w-12"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from({ length: 10 }).map((_, i) => (
              <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10">
                {Array.from({ length: 11 }).map((_, j) => (
                  <TableCell key={j} className={cn("h-12", (j === 0 || j === 5 || j === 6) ? "hidden md:table-cell" : j === 7 ? "hidden sm:table-cell" : "")}><div className="h-2 w-16 bg-muted rounded-full mx-auto" /></TableCell>
                ))}
              </TableRow>
            ))
          ) : sortedSamples.length === 0 ? (
            <TableRow>
              <TableCell colSpan={11} className="h-64 text-center">
                <div className="flex flex-col items-center gap-3 opacity-20 italic">
                  <Activity className="h-10 w-10 text-muted-foreground" />
                  <p className="text-[10px] font-bold uppercase tracking-wider">چ پشکنینێن بارکری نەهاتینە دیتن</p>
                </div>
              </TableCell>
            </TableRow>
          ) : currentData.map((item, index) => {
            const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
            return (
              <TableRow 
                key={item.id} 
                className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer"
                onClick={() => {
                  setSelectedSampleForDetails(item);
                  setIsDetailsOpen(true);
                }}
              >
                <TableCell className="hidden md:table-cell font-bold text-muted-foreground/20 text-[10px] pr-6 tabular-nums text-right">
                  {serialNumber}
                </TableCell>
                <TableCell className="h-11 py-1 text-right">
                  <div className="flex flex-col leading-tight text-right">
                    <span className="font-semibold text-foreground text-[13px] tracking-tight font-sans">
                      {isZakhoBranch(item.branchCode) ? (
                        <>
                          {item.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> ZA <span className="mx-1 opacity-20 text-[10px]">-</span> {item.receivedDate?.split('-')[0] || '---'}
                        </>
                      ) : (
                        <>
                          {item.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> {item.branchCode || '---'} <span className="mx-1 opacity-20 text-[10px]">-</span> {item.receivedDate?.split('-')[0] || '---'}
                        </>
                      )}
                    </span>
                    {!isZakhoBranch(item.branchCode) && (
                      <span className="text-[10px] font-medium text-primary/60">
                        {item.branchName || '---'}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end">
                    {item.isPaid ? (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 h-6">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                        </span>
                        <span>هاتیەدان</span>
                      </div>
                    ) : item.notReachedAccounting ? (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-600 border border-amber-500/20 h-6">
                        <span>نەگەهشتیە</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 h-6">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500"></span>
                        </span>
                        <span>نەهاتیەدان</span>
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="space-y-0.5 text-right">
                    <p className="font-bold text-[12px] text-foreground leading-tight">{item.companyName || '---'}</p>
                    <p className="text-[10px] font-medium text-muted-foreground/40 truncate max-w-[240px]">{item.projectName || '---'}</p>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <span className="font-bold text-[11px] text-foreground/80">{item.testName || '---'}</span>
                </TableCell>
                <TableCell className="hidden md:table-cell text-right">
                  <span className="text-[10px] font-bold text-muted-foreground/60">
                    {isCubeTest(item.testName, item.departmentName) ? (item.workerName || '---') : '---'}
                  </span>
                </TableCell>
                <TableCell className="hidden md:table-cell text-right">
                  <span className="text-[10px] font-bold text-muted-foreground/60">
                    {isCubeTest(item.testName, item.departmentName) ? (item.castingDate || '---') : '---'}
                  </span>
                </TableCell>
                <TableCell className="hidden sm:table-cell text-right">
                  <span className="text-muted-foreground/60 font-bold tabular-nums text-[9px]">
                    {item.receivedDate || '---'}
                  </span>
                </TableCell>
                <TableCell className="text-right text-xs">
                  <div className="flex justify-end">
                    <div className={cn(
                      "inline-flex items-center justify-center px-4 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border h-5",
                      item.status === 'completed' 
                        ? (item.isPaid ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-rose-500/10 text-rose-600 border-rose-500/20")
                        : item.status === 'pending' ? "bg-amber-500/10 text-amber-600 border-amber-500/20" :
                      "bg-sky-500/10 text-sky-600 border-sky-500/20"
                    )}>
                      {item.status === 'completed' 
                        ? (item.isPaid ? 'ئەرشیف' : 'ژمێریار')
                        : item.status === 'pending' ? 'ل هیڤیا ئەنجامان بە' : 'د کاردا'}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-center gap-1.5">
                    {item.report?.pdfUrl ? (
                      <>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="h-8 w-8 p-0 rounded-lg hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 cursor-pointer active:scale-90 transition-transform flex items-center justify-center border border-emerald-500/20 bg-emerald-500/5 shadow-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewPdfUrl(item.report.pdfUrl);
                            setPreviewLabCode(item.labCode);
                            setPreviewItem(item);
                          }}
                          title="بینینا ڕاپۆرتێ"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <span className="text-[10px] text-muted-foreground/20 italic font-mono">- - -</span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="pl-6 text-left" onClick={(e) => e.stopPropagation()}>
                  <TableCellActions 
                    item={item} 
                    onEdit={() => {
                      setEditingReport(item.report);
                      setSearchCode(item.labCode);
                      setFoundSample(item);
                      setNewReport({
                        pdfUrl: item.report?.pdfUrl || '',
                        verifiedBy: item.report?.verifiedBy || '',
                        note: item.report?.note || ''
                      });
                      setIsDialogOpen(true);
                    }}
                    onArchive={() => handleArchiveSample(item)}
                    onDeleteReport={() => {
                      setReportToDelete(item);
                      setIsDeleteDialogOpen(true);
                    }}
                    onViewReport={() => {
                      if (item.report?.pdfUrl) {
                        setPreviewPdfUrl(item.report.pdfUrl);
                        setPreviewLabCode(item.labCode);
                        setPreviewItem(item);
                      }
                    }}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );

  const renderCompanySummaryTable = () => (
    <div className="overflow-x-auto no-scrollbar">
      <Table>
        <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
          <TableRow className="hover:bg-transparent border-none">
            <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
            <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ناڤێ کۆمپانیێ</TableHead>
            <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ژمارەیا ڕاپۆرتان</TableHead>
            <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">کوما قەرزان (Total Debt)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            Array.from({ length: 10 }).map((_, i) => (
              <TableRow key={`skelet-comp-${i}`} className="animate-pulse border-border/10">
                {Array.from({ length: 4 }).map((_, j) => (
                  <TableCell key={j} className="h-12"><div className="h-2 w-20 bg-muted rounded-full mx-auto" /></TableCell>
                ))}
              </TableRow>
            ))
          ) : companySummary.length === 0 ? (
            <TableRow><TableCell colSpan={4} className="h-64 text-center text-muted-foreground/20 font-bold uppercase tracking-wider text-[10px]">چ کورتەیەک نیە ل سەر کۆمپانیان</TableCell></TableRow>
          ) : (currentData as any[]).map((item, index) => (
            <TableRow key={index} className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer">
              <TableCell className="font-bold text-muted-foreground/20 text-[10px] pr-6 tabular-nums">
                {((currentPage - 1) * itemsPerPage + index + 1)}
              </TableCell>
              <TableCell className="text-right">
                <span className="font-bold text-[12px] text-foreground leading-tight">{item.companyName}</span>
              </TableCell>
              <TableCell className="text-center tabular-nums">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-850 px-3 py-1 rounded-lg border border-slate-200/40 dark:border-slate-800">{item.reportCount}</span>
              </TableCell>
              <TableCell className="text-center tabular-nums">
                <div className="flex flex-col items-center leading-[1.1]">
                  <span className="text-[11px] font-extrabold text-rose-600 dark:text-rose-400">{item.totalDebt.toLocaleString()}</span>
                  <span className="text-[7.5px] font-extrabold text-muted-foreground/40 mt-0.5">د.ع</span>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      {/* Header aligned with SamplesView */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <FileText className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>راپۆرتێن پشکنینان</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">راپۆرتێن پشکنینان</span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 flex-wrap">
          <div className="relative group w-[280px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="لێگەڕیان لای ڕاپۆرتان..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-slate-800 dark:text-slate-100"
              dir="rtl"
            />
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                resetForm();
                setIsDialogOpen(true);
              }}
              className="h-11 rounded-xl px-6 font-bold text-[12px] gap-2 bg-primary text-white shadow-lg shadow-primary/20 hover:opacity-90 active:scale-95 transition-all"
            >
              <Plus className="h-4 w-4" />
              بارکرنا راپۆرتێ
            </Button>
          )}
        </div>
      </div>

      {/* Metric Cards Area matching Samples overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 shrink-0">
        {[
          { label: 'کوما پارەیێن وەرگرتی', value: totalPaid, sub: 'دینارێ عێراقی', icon: Wallet2, color: 'emerald', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5', isCurrency: true },
          { label: 'کوما پارەیێن نەدراو (قەرز)', value: totalRemaining, sub: 'دینارێ عێراقی', icon: AlertCircle, color: 'rose', bg: 'bg-rose-500/10 dark:bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', glow: 'shadow-rose-500/5', isCurrency: true },
          { label: 'هژمارا ڕاپۆرتێن پارەداین', value: totalPaidCount, sub: 'بەڵگەنامە', icon: CheckCircle2, color: 'sky', bg: 'bg-sky-500/10 dark:bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5', isCurrency: false },
          { label: 'هژمارا ڕاپۆرتێن پارەنەداین', value: totalAllUnpaidCount, sub: 'بەڵگەنامە', icon: AlertTriangle, color: 'amber', bg: 'bg-amber-500/10 dark:bg-amber-500/20', text: 'text-amber-600 dark:text-amber-400', glow: 'shadow-amber-500/5', isCurrency: false },
        ].map((item, idx) => (
          <div
            key={idx}
            className={cn(
              "relative bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-3xl p-5 md:p-6 flex items-center gap-5 transition-all duration-300 overflow-hidden min-h-[96px] md:min-h-[112px] shadow-[0_4px_20px_rgba(0,0,0,0.02)] hover:-translate-y-1 hover:shadow-[0_12px_40px_rgba(0,0,0,0.05)]",
              item.glow
            )}
          >
            {/* Visual bottom status line indicator */}
            <div className={cn("absolute bottom-0 left-0 right-0 h-1", 
              item.color === 'emerald' ? "bg-emerald-500" :
              item.color === 'rose' ? "bg-rose-500" :
              item.color === 'sky' ? "bg-sky-500" : "bg-amber-500"
            )} />

            <div className={cn(
              "h-12 w-12 md:h-14 md:w-14 rounded-2xl flex items-center justify-center transition-all duration-300 shrink-0",
              item.bg,
              item.text
            )}>
              <item.icon className="h-5.5 w-5.5 md:h-6.5 md:w-6.5" />
            </div>
            
            <div className="space-y-1.5 min-w-0 text-right flex-1">
              <p className="text-[11px] md:text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none truncate">{item.label}</p>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className={cn(
                  "font-black tracking-tight text-slate-900 dark:text-slate-50 tabular-nums leading-none",
                  item.isCurrency ? "text-lg sm:text-xl lg:text-[21px]" : "text-2xl sm:text-3.5xl"
                )}>
                  {item.value.toLocaleString()}
                </span>
                <span className={cn(
                  "font-bold text-slate-400 dark:text-slate-500 leading-none",
                  item.isCurrency ? "text-[8.5px] sm:text-[10px]" : "text-[10.5px]"
                )}>
                  {item.sub}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 3. Filter Bar & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 p-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 rounded-xl shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            {[
              { id: 'samples', label: 'لیستا نمونان' },
              { id: 'companies', label: 'کۆمپانیا' }
            ].map((mode) => (
              <button 
                key={mode.id}
                onClick={() => setReportMode(mode.id as any)}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer",
                  reportMode === mode.id
                    ? "bg-primary text-white shadow-sm" 
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <Button 
            variant="outline"
            size="sm"
            onClick={exportToPDF}
            disabled={isExporting}
            className="h-9 px-4 rounded-xl font-bold border-slate-200/50 dark:border-slate-850 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-[10px] gap-2 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all active:scale-95 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
          >
            <Printer className="h-4 w-4 text-primary" />
            {isExporting ? 'پرۆسەکرن...' : 'PDF'}
          </Button>

          {isAdmin && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => onNavigate('archive')}
              className="h-9 px-4 rounded-xl font-bold border-slate-200/50 dark:border-slate-850 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-[10px] gap-2 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all active:scale-95 cursor-pointer"
            >
              <FolderArchive className="h-4 w-4 text-indigo-500" />
              ئەرشیف
            </Button>
          )}
        </div>

        {reportMode === 'samples' && (
          <div className="flex flex-wrap items-center justify-end gap-2 text-right">
                             {/* Department Filter */}
             <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 min-w-[140px] rounded-xl justify-between gap-2 text-[10px] font-bold border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs text-slate-700 dark:text-slate-300 items-center cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <ChevronDown className="h-3 w-3 opacity-30" />
                  <span className="truncate">{filterDepartment?.name || "هەمی بەشێن تاقیگەهێ"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 rounded-xl p-1 shadow-lg border border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900" align="end" dir="rtl">
                <DropdownMenuItem onClick={() => setFilterDepartment(null)} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">هەمی بەشێن تاقیگەهێ</DropdownMenuItem>
                {departments.map(d => (
                  <DropdownMenuItem key={d.id} onClick={() => setFilterDepartment({id: d.id, name: d.name})} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">{d.name}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
             </DropdownMenu>

                             {/* Company Filter */}
             <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 min-w-[140px] rounded-xl justify-between gap-2 text-[10px] font-bold border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs text-slate-700 dark:text-slate-300 items-center cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <ChevronDown className="h-3 w-3 opacity-30" />
                  <span className="truncate">{filterCompany?.name || "هەمی کۆمپانی"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 rounded-xl p-1 shadow-lg border border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900" align="end" dir="rtl">
                <DropdownMenuItem onClick={() => { setFilterCompany(null); setFilterProject(null); setFilterTestLocation(''); }} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">هەمی کۆمپانی</DropdownMenuItem>
                {companies.map(c => (
                  <DropdownMenuItem key={c.id} onClick={() => { setFilterCompany({id: c.id, name: c.name}); setFilterProject(null); setFilterTestLocation(''); }} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">{c.name}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
             </DropdownMenu>

             {/* Supervisor Filter */}
             <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 min-w-[140px] rounded-xl justify-between gap-2 text-[10px] font-bold border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs text-slate-700 dark:text-slate-300 items-center cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <ChevronDown className="h-3 w-3 opacity-30" />
                  <span className="truncate">{filterSupervisor?.name || "هەمی سەرپەرشتیاران"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 rounded-xl p-1 shadow-lg border border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto max-h-[300px]" align="end" dir="rtl">
                <DropdownMenuItem onClick={() => setFilterSupervisor(null)} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">هەمی سەرپەرشتیاران</DropdownMenuItem>
                {supervisors.map(s => (
                  <DropdownMenuItem key={s.id} onClick={() => setFilterSupervisor({id: s.id, name: s.name})} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">{s.name}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
             </DropdownMenu>

             {/* Test Location Filter */}
             <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 min-w-[140px] rounded-xl justify-between gap-2 text-[10px] font-bold border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs text-slate-700 dark:text-slate-300 items-center cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <ChevronDown className="h-3 w-3 opacity-30" />
                  <span className="truncate">{filterTestLocation || "هەمی شوێنێن تێستێ"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 rounded-xl p-1 shadow-lg border border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto max-h-[300px]" align="end" dir="rtl">
                <DropdownMenuItem onClick={() => setFilterTestLocation('')} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">هەمی شوێنێن تێستێ</DropdownMenuItem>
                {uniqueLocations.map(loc => (
                  <DropdownMenuItem key={loc} onClick={() => setFilterTestLocation(loc)} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg cursor-pointer hover:bg-primary/10 hover:text-primary transition-colors text-slate-700 dark:text-slate-300">{loc}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
             </DropdownMenu>

             {/* Date Filter */}
             <div className="flex items-center gap-1 border border-slate-200/50 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 px-2.5 h-9 text-[10px] font-bold text-slate-700 dark:text-slate-300 shadow-xs">
              <Calendar className="h-3.5 w-3.5 text-primary opacity-70" />
              <span className="opacity-50 select-none mr-1">ژ:</span>
              <input 
                type="date" 
                value={filterStartDate} 
                onChange={(e) => setFilterStartDate(e.target.value)}
                className="bg-transparent border-none outline-none text-[10px] font-bold text-slate-800 dark:text-slate-200 w-[100px] text-right [color-scheme:light] dark:[color-scheme:dark]"
              />
              <span className="opacity-50 select-none mx-1">بۆ:</span>
              <input 
                type="date" 
                value={filterEndDate} 
                onChange={(e) => setFilterEndDate(e.target.value)}
                className="bg-transparent border-none outline-none text-[10px] font-bold text-slate-800 dark:text-slate-200 w-[100px] text-right [color-scheme:light] dark:[color-scheme:dark]"
              />
              {(filterStartDate || filterEndDate) && (
                <button 
                  type="button"
                  onClick={() => { setFilterStartDate(''); setFilterEndDate(''); }}
                  className="text-slate-400 hover:text-rose-500 transition-colors p-0.5 cursor-pointer ml-1"
                >
                  <XCircle className="h-3.5 w-3.5" />
                </button>
              )}
             </div>

             {/* Payment Filter */}
             <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 min-w-[140px] rounded-xl justify-between gap-2 text-[10px] font-bold border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs text-slate-700 dark:text-slate-300 items-center cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <ChevronDown className="h-3 w-3 opacity-30" />
                  <span className="truncate">
                    {filterPayment === 'all' ? "هەمی بارودۆخێن ژمێریاری" : filterPayment === 'paid' ? "پاره هاتیەدان" : filterPayment === 'unpaid' ? "پاره نەهاتیەدان" : "نەگەهشتییە ژمێریاریێ"}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-52 rounded-xl p-1 shadow-lg border border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900" align="end" dir="rtl">
                <DropdownMenuItem onClick={() => setFilterPayment('all')} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg transition-colors cursor-pointer text-slate-700 dark:text-slate-300">هەمی بارودۆخێن ژمێریاری</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterPayment('paid')} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg text-emerald-600 hover:bg-emerald-500/10 transition-colors cursor-pointer">پاره هاتیەدان</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterPayment('unpaid')} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer">پاره نەهاتیەدان</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterPayment('not_reached_accounting')} className="text-right text-[11px] font-bold p-2.5 justify-end rounded-lg text-amber-500 hover:bg-amber-500/10 transition-colors cursor-pointer">نەگەهشتییە ژمێریاریێ</DropdownMenuItem>
              </DropdownMenuContent>
             </DropdownMenu>

             {/* Clear All Button */}
             {(filterCompany || filterDepartment || filterStartDate || filterEndDate || filterPayment !== 'all' || filterSupervisor || filterTestLocation) && (
               <Button 
                 variant="ghost" 
                 size="sm" 
                 onClick={() => {
                   setFilterCompany(null);
                   setFilterProject(null);
                   setFilterDepartment(null);
                   setFilterPayment('all');
                   setFilterStartDate('');
                   setFilterEndDate('');
                   setFilterSupervisor(null);
                   setFilterTestLocation('');
                 }}
                 className="h-9 px-3 rounded-xl font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-[10px] gap-1 transition-all active:scale-95 cursor-pointer"
               >
                 <XCircle className="h-4 w-4" />
                 پاککرنا فلتەران
               </Button>
             )}
          </div>
        )}
      </div>

      {/* 4. Table Area aligned with SamplesView */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
           {reportMode === 'samples' ? renderSamplesTable() : renderCompanySummaryTable()}
        </div>

        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              <span className="text-slate-700 dark:text-slate-300">
                {reportMode === 'samples' ? sortedSamples.length : companySummary.length}
              </span>{' '}
              {reportMode === 'samples' ? 'نمونە' : 'کۆمپانیا'}
            </div>
            
            <div className="flex items-center gap-1.5">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} 
                disabled={currentPage === 1}
                className="h-8 w-8 rounded-lg"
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
                className="h-8 w-8 rounded-lg"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>


      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[380px] p-0 overflow-hidden rounded-[2.5rem] border-none shadow-premium bg-card/95 backdrop-blur-3xl" dir="rtl">
          <div className="p-10 text-center space-y-6">
            <div className="mx-auto w-24 h-24 rounded-[2rem] bg-rose-500/5 flex items-center justify-center relative">
              <div className="absolute inset-0 rounded-[2rem] bg-rose-500/10 rotate-6" />
              <div className="absolute inset-0 rounded-[2rem] bg-rose-500/10 -rotate-3" />
              <div className="relative w-16 h-16 rounded-2xl bg-rose-500/20 flex items-center justify-center">
                <Trash2 className="h-8 w-8 text-rose-500" />
              </div>
            </div>
            
            <div className="space-y-2">
              <DialogTitle className="text-xl font-bold text-foreground tracking-tight">پشتڕاستکرنا ژێبرنێ</DialogTitle>
              <p className="text-[13px] text-muted-foreground font-medium leading-relaxed px-4 opacity-70">
                تۆ دێ ڕاپۆرتا نمونەیا <span className="text-rose-500 font-medium">({reportToDelete?.labCode})</span> ژێبەیت. ئەڤ کارە ناهێتە پاشگەزکرن.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="ghost" 
                onClick={() => {
                  setIsDeleteDialogOpen(false);
                  setReportToDelete(null);
                }}
                className="h-12 rounded-2xl font-bold text-[13px] text-muted-foreground hover:bg-muted transition-all active:scale-95"
              >
                نەخێر، پاشگەزبووم
              </Button>
              <Button 
                onClick={async () => {
                  if (reportToDelete) {
                    await updateDoc(doc(db, 'samples', reportToDelete.id), { report: deleteField() });
                    await addNotification(
                      'ژێبرنا راپۆرتێ',
                      `راپۆرتا پشکنینێ بۆ نمونا کۆدێ ${reportToDelete.labCode} هاتە ژێبرن`,
                      'warning',
                      reportToDelete.branchId
                    );
                    setIsDeleteDialogOpen(false);
                    setReportToDelete(null);
                  }
                }}
                className="h-12 rounded-2xl bg-rose-500 text-white font-bold text-[13px] hover:bg-rose-600 transition-all shadow-lg shadow-rose-500/20 active:scale-95"
              >
                بەڵێ، ژێببە
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>


      {permissions.canCreate && (
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          if (open) setIsDialogOpen(true);
          else resetForm();
        }}>
          <DialogContent showCloseButton={false} className="sm:max-w-xl p-0 overflow-hidden rounded-2xl border border-border bg-background shadow-lg" dir="rtl">
            <div className="p-8 border-b border-border bg-muted/30 flex items-center gap-3">
              <div className="h-10 w-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shadow-inner shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <DialogTitle className="text-xl font-bold">
                {editingReport ? 'نووکرنا ڕاپۆرتێ' : 'بارکرنا ڕاپۆرتا نووی'}
              </DialogTitle>
            </div>

            <div className="p-8 space-y-6 text-right overflow-y-auto max-h-[80vh] no-scrollbar">
              {duplicateError && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                  className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-[11px] font-bold flex items-center gap-3"
                >
                  <XCircle className="h-4 w-4 shrink-0" />
                  {duplicateError}
                </motion.div>
              )}

              <div className="space-y-2 relative">
                <Label className="text-xs font-bold text-muted-foreground mr-1">کۆدێ تاقیگەهێ (Registry ID)</Label>
                <div className="flex gap-3">
                  <div className="relative flex-1 group">
                    <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors pointer-events-none" />
                    <Input 
                      placeholder="کۆدێن تاقیگەهێ، کۆمپانیا یان پڕۆژەی لێرە بنڤیسە..." 
                      value={searchCode}
                      onChange={(e) => setSearchCode(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchSample();
                        }
                      }}
                      className="h-10 pr-10 rounded-xl border-border bg-background text-right text-sm font-mono font-medium"
                    />
                  </div>
                  <Button 
                    variant="outline" 
                    type="button"
                    className="h-10 w-10 rounded-xl border-border shrink-0 bg-background hover:bg-muted font-bold flex items-center justify-center p-0" 
                    onClick={() => handleSearchSample()}
                  >
                    <Search className="h-4 w-4 text-primary" />
                  </Button>
                </div>

                {/* Suggestions Dropdown with Transition */}
                <AnimatePresence>
                  {searchCode.trim() && matchingSamples.length > 0 && !foundSample && (
                    <motion.div 
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="absolute left-0 right-0 top-[68px] z-50 bg-background border border-border rounded-xl shadow-xl overflow-hidden max-h-[220px] overflow-y-auto" 
                      dir="rtl"
                    >
                      {matchingSamples.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSearchCode(s.labCode);
                            setFoundSample(s);
                            setDuplicateError(null);
                          }}
                          className="w-full px-4 py-3 text-right hover:bg-primary/5 transition-colors flex flex-col gap-0.5 border-b border-border/40 last:border-0"
                        >
                          <div className="flex justify-between items-center w-full">
                            <span className="font-bold text-xs text-foreground font-mono">{s.labCode}</span>
                            <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold">
                              {s.departmentName || 'نمونە'}
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground font-semibold truncate max-w-full">
                            {s.companyName} - {s.projectName}
                          </span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {foundSample && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-4"
                >
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                    <FileCheck className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 text-right flex-1 leading-tight">
                    <p className="text-sm font-bold text-foreground">{foundSample.companyName}</p>
                    <p className="text-xs text-muted-foreground/70">{foundSample.projectName}</p>
                  </div>
                </motion.div>
              )}

              {foundSample && !foundSample.isPaid && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/5 flex items-center gap-3.5 text-rose-600"
                >
                  <div className="h-9 w-9 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-600 shrink-0">
                    <AlertTriangle className="h-5 w-5 animate-pulse" />
                  </div>
                  <div className="space-y-0.5 text-right flex-1 leading-tight">
                    <p className="text-xs font-extrabold uppercase tracking-wide">پاره نەهاتیە دان (Unpaid)!</p>
                    <p className="text-[11px] font-bold text-rose-600/80">ئاگەهداری: کۆژمێ تاقیگەهێ یێ نەهاتیەدان، هیڤییە پێشتر بارودۆخێ ژمێریاری چاک بکەن.</p>
                  </div>
                </motion.div>
              )}

              <div className="space-y-3">
                <Label className="text-xs font-bold text-muted-foreground mr-1">ڕائێخستنا ڕاپۆرتێ (مەلەفێ PDF)</Label>
                
                <div className="grid grid-cols-1 gap-4">
                  {/* File Upload Drop Area with Drag & Drop events support */}
                  <label 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={cn(
                      "border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group relative overflow-hidden",
                      foundSample && !foundSample.isPaid
                        ? "opacity-40 bg-muted cursor-not-allowed pointer-events-none border-border"
                        : isDragging 
                          ? "border-primary bg-primary/5 scale-[1.02] shadow-inner" 
                          : "border-border hover:border-primary/50 dark:hover:border-primary/30 bg-muted/20 hover:bg-primary/[0.02]"
                    )}
                  >
                    <input 
                      type="file" 
                      accept=".pdf" 
                      className="hidden" 
                      onChange={handleFileChange} 
                      disabled={foundSample && !foundSample.isPaid}
                    />
                    <div className="h-10 w-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                      <FileUp className="h-5 w-5" />
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-bold text-foreground">فایلا سکەنکەری PDF باربکە</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-1">بکێشه لێرە یان کلیک بکە بۆ هەلبژاردنێ (ماکسیمم 1.5 MB)</p>
                    </div>
                  </label>

                  {/* Show preview info if PDF is loaded */}
                  {newReport.pdfUrl && (
                    <div className="p-4 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-primary/20 text-primary flex items-center justify-center">
                          <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-foreground">ڕابۆرت ب سەرکەفتن هاتە ئامادەکرن</p>
                          <p className="text-[10px] text-muted-foreground font-mono max-w-[280px] truncate">
                            {newReport.pdfUrl.startsWith('data:') ? 'داتایا فایلا بارکری (Local File)' : newReport.pdfUrl}
                          </p>
                        </div>
                      </div>
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="sm" 
                        className="h-8 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer text-xs font-bold"
                        onClick={() => setNewReport(prev => ({ ...prev, pdfUrl: '' }))}
                      >
                        ژێبرن
                      </Button>
                    </div>
                  )}

                  {/* Alternative URL Input Option */}
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-muted-foreground mr-1">ڕێکارێ بەدیل: لینکێ ڕاپۆرتێ (URL)</Label>
                    <div className="relative group">
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                        <Download className="h-4 w-4 text-muted-foreground/40 group-focus-within:text-primary transition-colors pointer-events-none" />
                      </div>
                      <Input 
                        placeholder="لینکێ لێرە بنڤیسە..." 
                        value={newReport.pdfUrl.startsWith('data:') ? '' : newReport.pdfUrl}
                        onChange={(e) => setNewReport({...newReport, pdfUrl: e.target.value})}
                        disabled={foundSample && !foundSample.isPaid}
                        className="h-10 pr-10 rounded-xl border-border bg-background text-right text-sm font-mono font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground mr-1">تێبینی</Label>
                <Input 
                  value={newReport.note}
                  onChange={(e) => setNewReport({...newReport, note: e.target.value})}
                  placeholder="تێبینی بنڤیسە..."
                  className="h-10 rounded-xl border-border bg-background text-right text-sm"
                />
              </div>
            </div>

            <div className="p-6 bg-muted/30 flex items-center justify-between gap-3 border-t border-border">
              <Button 
                variant="ghost" 
                type="button" 
                onClick={() => {
                  resetForm();
                  setIsDialogOpen(false);
                }} 
                className="rounded-xl h-10 px-6 font-bold text-sm shrink-0"
              >
                پاشکێشان
              </Button>
              <Button 
                disabled={!foundSample || (foundSample && !foundSample.isPaid) || !newReport.pdfUrl || isUploading}
                onClick={handleSaveReport} 
                className="rounded-xl h-10 px-8 font-bold bg-primary text-white shadow-sm hover:opacity-90 transition-all text-sm flex-1 md:flex-initial disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploading ? (
                  <div className="flex items-center gap-2 justify-center">
                    <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>یێ دهێتە پاراستن...</span>
                  </div>
                ) : (
                  editingReport ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا ڕاپۆرتێ'
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {previewPdfUrl && (
        <Dialog open={!!previewPdfUrl} onOpenChange={(open) => { if(!open) setPreviewPdfUrl(null); }}>
          <DialogContent showCloseButton={false} className="max-w-[2100px] sm:max-w-[99.6vw] w-[99.6vw] h-[98vh] p-0 overflow-hidden rounded-[24px] border-border bg-card shadow-premium flex flex-col">
            <div className="flex items-center justify-between px-6 py-4.5 border-b border-border/40 shrink-0 bg-muted/15" dir="rtl">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shadow-inner">
                  <FileSearch className="h-5 w-5 animate-pulse" />
                </div>
                <div>
                  <DialogTitle className="text-sm font-black text-right text-foreground md:text-base tracking-tight font-sans">دیتنا ڕاپۆرتێ (Report Preview)</DialogTitle>
                  <p className="text-[10px] text-muted-foreground font-mono mt-0.5 text-right font-bold tracking-wider">{previewLabCode}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {previewItem && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className={cn(
                      "rounded-xl h-9 text-xs font-black gap-2 cursor-pointer transition-all shadow-xs border h-9 px-4 rounded-xl text-[11px]",
                      showDetailsSidebar 
                        ? "bg-amber-500/10 text-amber-600 border-amber-500/20 hover:bg-amber-500/20" 
                        : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20 animate-pulse"
                    )}
                    onClick={() => setShowDetailsSidebar(!showDetailsSidebar)}
                  >
                    <Activity className="h-4 w-4" />
                    <span>{showDetailsSidebar ? "شاردنەوەیا زانیاریان" : "پیشاندانا زانیاریان"}</span>
                  </Button>
                )}

                <Button 
                  variant="ghost" 
                  size="sm"
                  className="rounded-xl h-9 text-xs font-bold text-muted-foreground hover:bg-muted cursor-pointer px-4.5"
                  onClick={() => setPreviewPdfUrl(null)}
                >
                  داخستن
                </Button>
              </div>
            </div>
            
            <div className="flex-1 min-h-0 w-full flex flex-col md:flex-row bg-muted/5 dark:bg-muted/[0.02]" dir="rtl">
              {/* Kurdish Action & Information Panel */}
              {showDetailsSidebar && (
                <div className="w-full md:w-80 border-b md:border-b-0 md:border-l border-border/35 p-5 flex flex-col justify-between bg-card text-right grow-0 shrink-0 select-none overflow-hidden h-full">
                <div className="space-y-4 overflow-y-auto max-h-[calc(96vh-180px)] pr-1 flex-1">
                  <div className="flex items-center gap-2 border-b border-border/10 pb-3">
                    <span className="w-1.5 h-5 bg-emerald-500 rounded-full"></span>
                    <h4 className="text-xs font-black text-foreground">پێزانینێن پشکنینێ</h4>
                  </div>

                  {previewItem && (
                    <div className="space-y-3 mt-1 text-right">
                      {/* Lab Code & Copy */}
                      <div className="bg-muted/15 hover:bg-muted/30 transition-colors p-3 rounded-xl border border-border/10">
                        <span className="text-[10px] text-muted-foreground font-bold block">کۆدێ تاقیگەهێ</span>
                        <div className="flex items-center justify-between mt-1 gap-2">
                          <span className="font-sans font-black text-xs text-foreground tracking-wider select-text">{previewItem.labCode}</span>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="p-1 h-7 w-7 rounded-lg hover:bg-primary/10 hover:text-primary transition-all text-muted-foreground cursor-pointer" 
                            onClick={() => {
                              navigator.clipboard.writeText(previewItem.labCode);
                              setCopiedCode(true);
                              setTimeout(() => setCopiedCode(false), 2000);
                            }}
                          >
                            {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          </Button>
                        </div>
                      </div>

                      {/* Test Name */}
                      <div className="bg-muted/15 p-3 rounded-xl border border-border/10">
                        <span className="text-[10px] text-muted-foreground font-bold block">جۆرێ پشکنینێ</span>
                        <p className="font-black text-xs text-foreground mt-0.5 leading-relaxed">{previewItem.testName || '---'}</p>
                        {previewItem.projectName && (
                          <p className="text-[10px] text-muted-foreground/60 mt-1 truncate max-w-[245px] font-bold">{previewItem.projectName}</p>
                        )}
                      </div>

                      {/* Supplier/Company */}
                      <div className="space-y-1 bg-muted/15 p-3 rounded-xl border border-border/10">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Building2 className="h-3.5 w-3.5" />
                          <span className="text-[10px] font-bold">کۆمپانیا شاندەر</span>
                        </div>
                        <p className="font-extrabold text-[11px] text-foreground mt-0.5 leading-tight">{previewItem.companyName || '---'}</p>
                      </div>

                      {/* Casting Details (ONLY if concrete cube test) */}
                      {isCubeTest(previewItem.testName, previewItem.departmentName) && (previewItem.workerName || previewItem.castingDate) && (
                        <div className="bg-muted/15 p-3 rounded-xl border border-border/10 space-y-1.5 text-right">
                          <span className="text-[10px] text-muted-foreground font-bold block">پێزانینێن ڕشتنێ (Casting)</span>
                          {previewItem.workerName && (
                            <div className="flex justify-between items-center text-[10.5px]">
                              <span className="text-muted-foreground font-medium">بەرپرس:</span>
                              <span className="font-bold text-foreground">{previewItem.workerName}</span>
                            </div>
                          )}
                          {previewItem.castingDate && (
                            <div className="flex justify-between items-center text-[10.5px]">
                              <span className="text-muted-foreground font-medium">مێژۆ:</span>
                              <span className="font-mono font-bold text-foreground">{previewItem.castingDate}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Timestamps */}
                      <div className="space-y-1.5 bg-muted/15 p-3 rounded-xl border border-border/10">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5" />
                          <span className="text-[10px] font-bold">بینین و تۆمارکرن</span>
                        </div>
                        <div className="flex justify-between items-center text-[10.5px] mt-0.5">
                          <span className="text-muted-foreground font-medium">ڕێکەفتی وەرگرتنێ:</span>
                          <span className="font-mono font-bold text-foreground">{previewItem.receivedDate || '---'}</span>
                        </div>
                        {previewItem.report?.createdAt && (
                          <div className="flex justify-between items-center text-[10.5px]">
                            <span className="text-muted-foreground font-medium">تۆمارکرنا ڕاپۆرتێ:</span>
                            <span className="font-mono text-muted-foreground/85">
                              {new Date(previewItem.report.createdAt).toLocaleDateString('ku-IQ') || '---'}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Financials & Status */}
                      <div className="flex gap-2">
                        <div className="flex-1 bg-muted/15 p-2 rounded-xl border border-border/10 text-center">
                          <span className="text-[9px] text-muted-foreground font-bold block mb-1">بارێ دانێ</span>
                          {previewItem.isPaid ? (
                            <span className="inline-block py-0.5 px-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black border border-emerald-500/20">هاتیەدان</span>
                          ) : (
                            <span className="inline-block py-0.5 px-2 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-full text-[10px] font-black border border-rose-500/20">نەهاتیەدان</span>
                          )}
                        </div>
                        <div className="flex-grow bg-muted/15 p-2 rounded-xl border border-border/10 text-center">
                          <span className="text-[9px] text-muted-foreground font-bold block mb-1">بارێ پشکنینێ</span>
                          <span className={cn(
                            "inline-block py-0.5 px-2 rounded-full text-[10px] font-black border",
                            previewItem.status === 'completed' 
                              ? (previewItem.isPaid ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-rose-500/10 text-rose-600 border-rose-500/20")
                              : previewItem.status === 'pending' ? "bg-amber-500/10 text-amber-600 border-amber-500/20" :
                            "bg-sky-500/10 text-sky-600 border-sky-500/20"
                          )}>
                            {previewItem.status === 'completed' 
                              ? (previewItem.isPaid ? 'ئەرشیف' : 'ژمێریار')
                              : previewItem.status === 'pending' ? 'ل هیڤیا ئەنجامان' : 'د کاردا'}
                          </span>
                        </div>
                      </div>

                      {/* QC Verification QR Code Container */}
                      {(previewItem.report?.qrCode || previewItem.status === 'completed' || previewItem.report?.pdfUrl) && (
                        <div className="bg-muted/15 p-4 rounded-2xl border border-border/10 text-center flex flex-col items-center justify-center gap-1.5">
                          <span className="text-[10px] text-muted-foreground font-black block self-center">کۆدێ پشتڕاستکرنێ QR</span>
                          <img 
                            src={previewItem.report?.qrCode?.replace('size=250x250', 'size=400x400') || `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(`ناسنامەیا نمونا تاقیگەها زاخۆ (Zakho Lab Verification):\n----------------------------------------\nکۆدێ نمونێ (Lab Code): ${previewItem.labCode}\nخۆدانکار (Company): ${previewItem.companyName || '---'}\nپڕۆژە (Project): ${previewItem.projectName || '---'}\nڕێکەفت (Date): ${previewItem.receivedDate || ''}\nپشکنین (Test): ${previewItem.testName || '---'}\nرەوشا ڕاپۆرتێ (Status): یا رەسەن و پشتڕاستکرییە (Verified Official Report)`)}`}
                            alt="QR Verification"
                            className="w-40 h-40 object-contain rounded-xl bg-white p-2 border border-border shadow-sm"
                            referrerPolicy="no-referrer"
                          />
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold block">رەسەنیا راپۆرتێ (Verified)</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-3.5 pt-1 border-t border-border/20 mt-4">
                    <div className="p-3 rounded-xl bg-amber-500/[0.08] border border-amber-500/20 text-amber-600 dark:text-amber-400">
                      <p className="text-[10.5px] font-bold leading-relaxed flex gap-1.5 items-start">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 animate-bounce" />
                        <span>ئەگەر فایل ل ژێر دیار نەبوو، ژبەر ڕێگریێن پاراستنا برۆزەری (Security Blockers) یە.</span>
                      </p>
                    </div>
                    
                    <div className="space-y-1">
                      <h3 className="text-xs font-black text-foreground border-r-2 border-emerald-500 pr-2">ڕێنماییێن بینینێ:</h3>
                      <p className="text-[10.5px] text-muted-foreground/90 leading-relaxed font-bold">
                        بۆ دیتنا ڕاستەوخۆ ب کوالێتییا بەرز و ب بێ چ ڕێگری، ل سەر دوگمێ سەوزێ یێ ل خوارێ کلیک بکە بۆ ڤەکرنا ڕاپۆرتێ د لاپەڕەیەکی نوودا.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 mt-4">
                  {/* Primary Action to view in New Tab */}
                  <Button
                    type="button"
                    className="w-full h-12 rounded-xl font-black text-xs gap-2 bg-emerald-500 text-white hover:bg-emerald-600 active:scale-95 transition-all shadow-md shadow-emerald-500/15 cursor-pointer flex items-center justify-center animate-pulse"
                    onClick={() => {
                      openReportInNewTab(previewPdfUrl || '', previewLabCode);
                    }}
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>ڤەکرن د لاپەڕەیەکی نوودا</span>
                  </Button>


                </div>
              </div>
              )}

              {/* Real Preview Container */}
              <div className="flex-1 h-full min-h-0 relative bg-slate-900/95 dark:bg-slate-950 flex flex-col p-2 gap-2" dir="rtl">
                {/* Brave / Browser blocker Quick Help Bar */}
                <div className="w-full bg-amber-500/[0.08] dark:bg-amber-500/[0.05] border border-amber-500/25 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-right shrink-0 select-none">
                  <div className="flex items-center gap-3 text-right w-full sm:w-auto">
                    <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 animate-pulse" />
                    <div className="text-right">
                      <p className="text-[11.5px] font-black text-amber-500 dark:text-amber-400 leading-tight">ڕێگریا برۆزەری (Brave Shields Blocked)؟</p>
                      <p className="text-[10px] text-amber-600/85 dark:text-amber-300/80 font-bold mt-0.5 leading-tight">ئەگەر فایل ل ژێر دیار نەبوو، پاراستنا برۆزەری (Brave Shields) ل سەرێ لایێ ڕاستێ بکوژێنە یان دوگمێ سەوز کلیک بکە.</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end">
                    <Button
                      type="button"
                      size="sm"
                      className="h-8.5 px-4 rounded-lg font-black text-[10.5px] gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer transition-all shadow-md shadow-emerald-500/20"
                      onClick={() => {
                        openReportInNewTab(previewPdfUrl || '', previewLabCode);
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>ڤەکرن د لاپەڕەیەکی نوودا</span>
                    </Button>

                  </div>
                </div>

                <div className="flex-1 min-h-0 w-full rounded-xl overflow-hidden border border-white/[0.08] bg-white shadow-2xl relative">
                  {previewPdfUrl.startsWith('data:application/pdf') || previewPdfUrl.includes('.pdf') || safeUrl.startsWith('blob:') ? (
                    <object
                      data={safeUrl ? `${safeUrl}#view=FitH&scrollbar=1&toolbar=1&navpanes=1` : ''}
                      type="application/pdf"
                      className="w-full h-full rounded-2xl border-0"
                    >
                      <iframe 
                        src={safeUrl ? `${safeUrl}#view=FitH&scrollbar=1&toolbar=1&navpanes=1` : ''} 
                        className="w-full h-full rounded-2xl border-0 bg-white" 
                        title={`Report ${previewLabCode}`}
                        referrerPolicy="no-referrer"
                      />
                    </object>
                  ) : previewPdfUrl.startsWith('data:image') || previewPdfUrl.match(/\.(png|jpg|jpeg|gif|webp)/i) ? (
                    <div className="w-full h-full overflow-auto flex items-center justify-center p-4 bg-muted/10">
                      <img 
                        src={previewPdfUrl} 
                        className="max-h-[85vh] w-auto object-contain rounded-xl shadow-md border border-border/30 bg-white" 
                        alt={`Report ${previewLabCode}`}
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <object
                      data={safeUrl ? `${safeUrl}#view=FitH&scrollbar=1&toolbar=1&navpanes=1` : ''}
                      type="application/pdf"
                      className="w-full h-full rounded-2xl border-0"
                    >
                      <iframe 
                        src={safeUrl ? `${safeUrl}#view=FitH&scrollbar=1&toolbar=1&navpanes=1` : ''} 
                        className="w-full h-full rounded-2xl border-0 bg-white" 
                        title={`Report ${previewLabCode}`}
                        referrerPolicy="no-referrer"
                      />
                    </object>
                  )}
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <SampleDetailsDialog 
        sample={selectedSampleForDetails} 
        isOpen={isDetailsOpen} 
        onOpenChange={setIsDetailsOpen} 
      />
    </div>
  );
}

function TableCellActions({ 
  item, 
  onEdit, 
  onDeleteReport,
  onViewReport,
  onArchive
}: { 
  item: any, 
  onEdit: () => void, 
  onDeleteReport: () => void,
  onViewReport: () => void,
  onArchive: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-muted/40 flex items-center justify-center transition-all">
          <MoreVertical className="h-4 w-4 text-muted-foreground/40" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[240px] p-2 rounded-2xl shadow-premium border-border/40 bg-card/95 backdrop-blur-xl" dir="rtl">
        {item.report && (
          <>
            <DropdownMenuItem onClick={onViewReport} className="rounded-xl flex items-center justify-between px-3 h-11 cursor-pointer focus:bg-emerald-500 focus:text-white group">
              <Eye className="h-4 w-4 opacity-40 group-focus:opacity-100" />
              <span className="text-[13px] font-bold flex-1 text-right mr-3">بینینا ڕاپۆرتێ</span>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onClick={onEdit} className="rounded-xl flex items-center justify-between px-3 h-11 cursor-pointer focus:bg-amber-500 focus:text-white group">
          <Plus className="h-4 w-4 opacity-40 group-focus:opacity-100" />
          <span className="text-[13px] font-bold flex-1 text-right mr-3">دەستکاریکرنا داتایان</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onArchive} className="rounded-xl flex items-center justify-between px-3 h-11 cursor-pointer focus:bg-indigo-500 focus:text-white group">
          <Archive className="h-4 w-4 opacity-40 group-focus:opacity-100" />
          <span className="text-[13px] font-bold flex-1 text-right mr-3">ئەرشیف</span>
        </DropdownMenuItem>
        {item.report && (
          <>
            <div className="h-px bg-border/40 my-1" />
            <DropdownMenuItem onClick={onDeleteReport} className="rounded-xl flex items-center justify-between px-3 h-11 cursor-pointer focus:bg-rose-500 focus:text-white text-rose-500 group">
              <XCircle className="h-4 w-4 opacity-70 group-focus:opacity-100" />
              <span className="text-[13px] font-bold flex-1 text-right mr-3">ژێبرنا فایلێ</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
