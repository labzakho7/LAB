import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType, addNotification } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc, getDocs, where } from 'firebase/firestore';
import { Card, CardContent } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../../../components/ui/dialog";
import { motion, AnimatePresence } from "motion/react";
import { cn, isZakhoBranch } from "@/lib/utils";
import { toast } from "sonner";
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { 
  Beaker, 
  Plus, 
  Minus,
  ChevronDown,
  Pencil,
  Trash2,
  Eye,
  MoreVertical,
  AlertCircle,
  AlertTriangle,
  Search,
  UserCheck,
  FlaskConical,
  Hash,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  X,
  Calendar,
  Building2,
  LayoutGrid,
  MapPin,
  ChevronRight,
  ChevronLeft,
  Activity,
  ArrowUpDown,
  FileText,
  Receipt,
  Hourglass,
  Archive,
  Sparkles,
  RefreshCcw,
  Construction,
  Layers,
  Tag
} from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "../../../components/ui/select";
import { getPermissions } from '../../lib/permissions';
import { PaginationControl } from '../../../components/ui/pagination-control';
import { KPICard } from './kpi-card';
import { Supervisor } from '../../types/dashboard';
import { SampleDetailsDialog } from './sample-details-dialog';

interface Company { id: string; name: string; code?: string; }
interface Project { id: string; projectName: string; companyId: string; projectCode?: string; }
interface Department { id: string; name: string; code?: string; }
interface Test { id: string; testName: string; departmentId: string; }
interface Branch { id: string; name: string; code: string; }
interface Payment { id: string; labCode: string; status: 'paid' | 'unpaid'; amount: number; }

interface Sample {
  id: string;
  labCode: string;
  receivedDate: string;
  companyName: string;
  projectName: string;
  branchName?: string;
  branchCode?: string;
  testLocation: string;
  departmentName: string;
  testName: string;
  castingDate: string;
  reportDate?: string;
  testCount: number;
  workerName: string;
  workerId?: string;
  supervisorName?: string;
  supervisorId?: string;
  station?: string;
  layer?: string;
  status: 'pending' | 'processing' | 'completed';
  createdAt: any;
  branchId?: string;
  isRetest?: boolean;
  retestLabCode?: string;
}

export function SamplesView({ currentUserProfile, onNavigate }: { currentUserProfile: any, onNavigate?: (tab: string) => void }) {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [workers, setWorkers] = useState<{id: string, name: string}[]>([]);
  const [globalSearch, setGlobalSearch] = useState('');
  
  const permissions = getPermissions(currentUserProfile?.role, 'samples', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);
  const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
  
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingSample, setEditingSample] = useState<Sample | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [companySearch, setCompanySearch] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [testSearch, setTestSearch] = useState('');
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [sampleToDelete, setSampleToDelete] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: keyof Sample | 'company' | 'project' | 'payment'; direction: 'asc' | 'desc' } | null>(null);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'unpaid' | 'overdue'>('all');
  const itemsPerPage = 10;
  
  const [selectedSampleForDetails, setSelectedSampleForDetails] = useState<Sample | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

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
    departmentId: '',
    departmentName: '',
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

  const isCubeTest = (testName?: string, departmentName?: string) => {
    const dName = (departmentName || '').toLowerCase();
    const tName = (testName || '').toLowerCase();
    
    const isCubeType = tName.includes('مکعب') || 
                       tName.includes('مكعب') || 
                       tName.includes('cube') || 
                       tName.includes('cubes') ||
                       tName.includes('قالب') ||
                       dName.includes('مکعب') ||
                       dName.includes('مكعب') ||
                       dName.includes('cube') ||
                       dName.includes('cubes') ||
                       dName.includes('قالب');
                       
    return isCubeType;
  };

  const getSampleDelayInfo = (sample: Sample) => {
    if (sample.status === 'completed') {
      return { isOverdue: false, elapsedDays: 0, allowedDays: 0, triggerDateType: 'received' as const };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let allowedDays = 7; // Default fallback
    let triggerDateStr = sample.receivedDate;
    let triggerDateType: 'casting' | 'received' = 'received';

    const dName = (sample.departmentName || '').toLowerCase();
    const tName = (sample.testName || '').toLowerCase();

    // 1. Concrete Cube Test
    const isCube = isCubeTest(sample.testName, sample.departmentName);

    if (isCube) {
      allowedDays = 28;
      if (sample.castingDate) {
        triggerDateStr = sample.castingDate;
        triggerDateType = 'casting';
      } else {
        triggerDateStr = sample.receivedDate;
        triggerDateType = 'received';
      }
    } else if (dName.includes('soil') || dName.includes('تربة') || dName.includes('سەببێس') || dName.includes('subbase') || dName.includes('خاک') || tName.includes('soil') || tName.includes('subbase')) {
      allowedDays = 5;
      triggerDateStr = sample.receivedDate;
      triggerDateType = 'received';
    } else if (dName.includes('asphalt') || dName.includes('قیر') || dName.includes('ئەسفەلت') || tName.includes('asphalt') || tName.includes('قیر')) {
      allowedDays = 4;
      triggerDateStr = sample.receivedDate;
      triggerDateType = 'received';
    } else if (dName.includes('chemistry') || dName.includes('كیمیا') || dName.includes('کیمیا') || dName.includes('water') || dName.includes('ئاڤ') || tName.includes('water')) {
      allowedDays = 3;
      triggerDateStr = sample.receivedDate;
      triggerDateType = 'received';
    }

    if (!triggerDateStr) {
      return { isOverdue: false, elapsedDays: 0, allowedDays, triggerDateType };
    }

    const triggerDate = new Date(triggerDateStr);
    triggerDate.setHours(0, 0, 0, 0);

    const diffTime = today.getTime() - triggerDate.getTime();
    const elapsedDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

    const isOverdue = elapsedDays > allowedDays;

    return {
      isOverdue,
      elapsedDays,
      allowedDays,
      triggerDateType
    };
  };

  const [systemConfig, setSystemConfig] = useState<any>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const docRef = doc(db, 'system_settings', 'global');
    const unsubscribe = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        setSystemConfig(snapshot.data());
      }
    }, (error) => {
      console.error("Error loading system settings in SamplesView:", error);
    });
    return () => unsubscribe();
  }, []);

  const exportCurrentViewToPDF = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading("جام ساغکرنا ڕاپۆرتا PDF...");
    
    try {
      const totalCount = sortedSamples.length;
      const paidCount = sortedSamples.filter(s => {
        const p = payments.find(pay => pay.labCode === s.labCode);
        return p?.status === 'paid';
      }).length;
      const unpaidCount = totalCount - paidCount;
      const pendingCount = sortedSamples.filter(s => s.status === 'pending' || s.status === 'processing').length;

      const tableRows = sortedSamples.map((sample, index) => {
        const payment = payments.find(p => p.labCode === sample.labCode);
        const isPaid = payment?.status === 'paid';
        const isCube = isCubeTest(sample.testName, sample.departmentName);
        
        let statusText = 'د کاردا';
        let statusBg = '#e0f2fe';
        let statusColor = '#0369a1';
        
        if (sample.status === 'completed') {
          statusText = isPaid ? 'ئەرشیف' : 'ژمێریار';
          statusBg = isPaid ? '#ecfdf5' : '#fef2f2';
          statusColor = isPaid ? '#047857' : '#b91c1c';
        } else if (sample.status === 'pending') {
          statusText = 'ل هیڤیێ';
          statusBg = '#fef3c7';
          statusColor = '#d97706';
        }

        const labCodeDisplay = isZakhoBranch(sample.branchCode) 
          ? sample.labCode + " - ZA - " + (sample.receivedDate?.split('-')[0] || '')
          : sample.labCode + " - " + (sample.branchCode || '---') + " - " + (sample.receivedDate?.split('-')[0] || '');

        const cubeInfo = isCube 
          ? '<p style="margin: 0; font-weight: bold;">مێکسەر: ' + (sample.workerName || '---') + '</p>' +
            '<p style="margin: 2px 0 0 0;">قالب: ' + (sample.castingDate || '---') + '</p>'
          : '---';

        return ' \
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: #ffffff;"> \
            <td style="padding: 6px 10px; font-size: 10px; font-weight: bold; color: #64748b; text-align: center; border: 1px solid #e2e8f0; font-family: monospace;">' + (index + 1) + '</td> \
            <td style="padding: 6px 10px; font-size: 11px; font-weight: 900; color: #0f172a; border: 1px solid #e2e8f0; direction: ltr; text-align: right; font-family: monospace;">' + labCodeDisplay + '</td> \
            <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-size: 10px; font-weight: 900; color: ' + (isPaid ? '#047857' : '#b91c1c') + ';"> \
              ' + (isPaid ? 'هاتیەدان' : 'نەهاتیەدان') + ' \
            </td> \
            <td style="padding: 6px 10px; font-size: 11px; font-weight: bold; color: #0f172a; border: 1px solid #e2e8f0;">' + (sample.companyName || '---') + '</td> \
            <td style="padding: 6px 10px; font-size: 9px; color: #64748b; border: 1px solid #e2e8f0;">' + (sample.projectName || '---') + '</td> \
            <td style="padding: 6px 10px; font-size: 10px; font-weight: bold; color: #334155; border: 1px solid #e2e8f0;">' + (sample.testName || '---') + '</td> \
            <td style="padding: 6px 10px; font-size: 9px; border: 1px solid #e2e8f0; color: #64748b;"> \
              ' + cubeInfo + ' \
            </td> \
            <td style="padding: 6px 10px; font-size: 10px; border: 1px solid #e2e8f0; font-family: monospace; text-align: right;">' + (sample.receivedDate || '---') + '</td> \
            <td style="padding: 6px 10px; text-align: center; border: 1px solid #e2e8f0;"> \
              <span style="display: inline-block; padding: 2px 8px; font-size: 9px; font-weight: 900; border-radius: 9999px; background-color: ' + statusBg + '; color: ' + statusColor + ';"> \
                ' + statusText + ' \
              </span> \
            </td> \
          </tr> \
        ';
      }).join('');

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
      const curAddress = systemConfig?.address || "دهۆک، زاخۆ";
      const curFooterKurdish = systemConfig?.reportFooterKurdish || "ئەم پشکنینە پشتی پێ بەستراوە بە پێوەرێن جیهانی و تاقیکردنەوەیا ئەندازیاری";
      const curFooterEnglish = systemConfig?.reportFooterEnglish || "This technical report is generated in accordance with international laboratory test procedures.";

      const filterDescription = globalSearch 
        ? '<p style="font-size: 11px; font-weight: bold; color: #475569; margin: 8px 0 0 0;">فلتەرێ گەرانێ: "' + globalSearch + '"</p>'
        : '';

      printContainer.innerHTML = `
        <div style="width: 100%; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-sizing: border-box; background-color: #ffffff;">
          
          <!-- Header Banner -->
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #3b82f6; padding-bottom: 16px; margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 16px;">
              <img src="/images/logo26.png" style="height: 64px; width: 64px; object-fit: contain;" alt="Logo" onerror="this.src='/images/logo-1.png'" />
              <div style="text-align: right;">
                <h1 style="font-size: 18px; font-weight: 900; color: #1e293b; margin: 0; line-height: 1.2;">${curLabName}</h1>
                <p style="font-size: 11px; font-weight: 700; color: #64748b; margin: 4px 0 0 0;">سیستەمێ کورتکریا نمونێن تاقیگەهێ / Laboratory Samples Summary</p>
              </div>
            </div>
            <div style="text-align: left; font-size: 10px; color: #64748b; line-height: 1.5; direction: ltr;">
              <p style="margin: 0; font-weight: bold; text-align: right;">ڕێکەفتا ڕاپۆرتێ: ${new Date().toLocaleDateString('ku-IQ', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              <p style="margin: 2px 0 0 0; font-weight: bold; font-family: monospace; text-align: right;">Time: ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</p>
              <p style="margin: 2px 0 0 0; font-weight: bold; text-align: right; direction: rtl;">مۆبایل: ${curPhone}</p>
            </div>
          </div>
          
          <!-- Report Title and Context -->
          <div style="text-align: center; margin-bottom: 20px;">
            <h2 style="font-size: 15px; font-weight: 900; color: #1d4ed8; text-decoration: underline; margin: 0;">ڕاپۆرتا کورتکریا نمونێن هاتیە تۆمارکرن (Summary Report)</h2>
            ${filterDescription}
          </div>

          <!-- KPI Summary Cards -->
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 20px;">
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center;">
              <p style="font-size: 10px; font-weight: bold; color: #64748b; margin: 0;">کۆملا نمونان (Total)</p>
              <h3 style="font-size: 16px; font-weight: 900; color: #0f172a; margin: 4px 0 0 0;">${totalCount}</h3>
            </div>
            <div style="background-color: #ecfdf5; border: 1px solid #d1fae5; border-radius: 8px; padding: 10px; text-align: center;">
              <p style="font-size: 10px; font-weight: bold; color: #065f46; margin: 0;">بەسەرکەفتی هاتیەدان (Paid)</p>
              <h3 style="font-size: 16px; font-weight: 900; color: #047857; margin: 4px 0 0 0;">${paidCount}</h3>
            </div>
            <div style="background-color: #fef2f2; border: 1px solid #fee2e2; border-radius: 8px; padding: 10px; text-align: center;">
              <p style="font-size: 10px; font-weight: bold; color: #991b1b; margin: 0;">ماوە نەهاتیەدان (Unpaid)</p>
              <h3 style="font-size: 16px; font-weight: 900; color: #b91c1c; margin: 4px 0 0 0;">${unpaidCount}</h3>
            </div>
            <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; padding: 10px; text-align: center;">
              <p style="font-size: 10px; font-weight: bold; color: #92400e; margin: 0;">ل هیڤیا پشکنینێ (Pending/Process)</p>
              <h3 style="font-size: 16px; font-weight: 900; color: #d97706; margin: 4px 0 0 0;">${pendingCount}</h3>
            </div>
          </div>
          
          <!-- Table -->
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; direction: rtl; text-align: right;">
            <thead>
              <tr style="background-color: #1e3a8a; color: #ffffff;">
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: center; width: 40px;">#</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: right; width: 140px;">کۆدێ تاقیگەهێ</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: right; width: 110px;">بارودۆخێ پارەدانێ</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: right;">کۆمپانیا</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: right;">پڕۆژە</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: right; width: 160px;">جۆرێ تێستی</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: right; width: 150px;">مێکسەر / قالب کردنê</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: right; width: 100px;">ڕێکەفت</th>
                <th style="padding: 8px 10px; font-size: 11px; font-weight: 900; border: 1px solid #1e3a8a; text-align: center; width: 100px;">بارودۆخ</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
          
          <!-- Bottom Signatures / Footers -->
          <div style="margin-top: 30px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; text-align: center; margin-bottom: 20px;">
            <div>
              <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">پشکنەر / Engineer</p>
              <div style="height: 35px;"></div>
              <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p>
            </div>
            <div>
              <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">مۆر و مۆرکرن / Seal</p>
              <div style="height: 35px;"></div>
              <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p>
            </div>
            <div>
              <p style="font-size: 11px; font-weight: bold; color: #64748b; margin: 0;">ڕێڤەبەرێ تاقیگەهێ / Director</p>
              <div style="height: 35px;"></div>
              <p style="font-size: 11px; font-weight: bold; color: #1e293b; margin: 0;">...........................</p>
            </div>
          </div>

          <!-- Official Lab terms footers -->
          <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 24px; text-align: center; font-size: 9px; color: #64748b; line-height: 1.6;">
            <p style="margin: 0; font-weight: bold; color: #475569;">${curFooterKurdish}</p>
            <p style="margin: 4px 0 0 0; font-weight: bold; font-family: sans-serif;">${curFooterEnglish}</p>
            <p style="margin: 8px 0 0 0; font-size: 8px; font-weight: bold; color: #94a3b8;">ئەڤ کورتەیە ب شێوازەکێ فەرمی ژ سیستەما ڕێکخستنا رێڤەبەریا تاقیگەها بیناسازی زاخۆ هاتیە هەناردەکرن</p>
          </div>
          
        </div>
      `;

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

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      
      const ratio = Math.min(pdfWidth / (imgWidth / 2), pdfHeight / (imgHeight / 2));
      const widthInMm = (imgWidth / 2) * ratio;
      const heightInMm = (imgHeight / 2) * ratio;

      const leftMargin = (pdfWidth - widthInMm) / 2;
      const topMargin = (pdfHeight - heightInMm) / 2;

      pdf.addImage(imgData, 'PNG', leftMargin, topMargin, widthInMm, heightInMm);
      
      const pdfFileName = "Samples_Summary_" + new Date().toISOString().split('T')[0] + ".pdf";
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

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const branches = currentUserProfile?.allowedBranches || [];

    let unsubscribeSamples = () => {};
    let unsubscribeBranches = () => {};
    let unsubscribePayments = () => {};

    let q = query(collection(db, 'samples'));
    let branchesQ = query(collection(db, 'branches'));
    let paymentsQ = query(collection(db, 'payments'));

    if (!isAdmin && branches.length > 0) {
      q = query(collection(db, 'samples'), where('branchId', 'in', branches));
      branchesQ = query(collection(db, 'branches'), where('__name__', 'in', branches));
      paymentsQ = query(collection(db, 'payments'), where('branchId', 'in', branches));
    }

    unsubscribeSamples = onSnapshot(q, (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Sample[];
        
        // Memory sort
        const sortedDocs = [...docs].sort((a, b) => {
          const timeA = a.createdAt?.seconds || 0;
          const timeB = b.createdAt?.seconds || 0;
          if (timeA !== timeB) return timeB - timeA;
          return (b.labCode || '').localeCompare(a.labCode || '');
        });

        setSamples(sortedDocs);
        setLoading(false);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'samples');
        setLoading(false);
      });

      unsubscribeBranches = onSnapshot(branchesQ, (s) => {
        setBranches(s.docs.map(d => ({ id: d.id, name: d.data().name, code: d.data().code })));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'branches');
      });

      unsubscribePayments = onSnapshot(paymentsQ, (s) => {
        setPayments(s.docs.map(d => ({ id: d.id, ...d.data() })) as Payment[]);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'payments');
      });

    const unsubCompanies = onSnapshot(collection(db, 'companies'), (s) => setCompanies(s.docs.map(d => ({ id: d.id, name: d.data().name, code: d.data().code }))));
    const unsubProjects = onSnapshot(collection(db, 'projects'), (s) => setProjects(s.docs.map(d => ({ id: d.id, projectName: d.data().projectName, companyId: d.data().companyId, projectCode: d.data().projectCode }))));
    const unsubDepts = onSnapshot(collection(db, 'departments'), (s) => setDepartments(s.docs.map(d => ({ id: d.id, name: d.data().name, code: d.data().code }))));
    const unsubTests = onSnapshot(collection(db, 'tests'), (s) => setTests(s.docs.map(d => ({ id: d.id, testName: d.data().testName, departmentId: d.data().departmentId }))));
    const unsubSupervisors = onSnapshot(collection(db, 'supervisors'), (s) => setSupervisors(s.docs.map(d => ({ id: d.id, ...d.data() })) as Supervisor[]));
    const unsubWorkers = onSnapshot(collection(db, 'workers'), (s) => setWorkers(s.docs.map(d => ({ id: d.id, name: d.data().name }))));
    
    return () => {
      unsubscribeSamples();
      unsubscribeBranches();
      unsubscribePayments();
      unsubCompanies();
      unsubProjects();
      unsubDepts();
      unsubTests();
      unsubSupervisors();
      unsubWorkers();
    };
  }, [currentUserProfile?.uid]);

  useEffect(() => {
    if (branches.length === 1 && !newSample.branchId && !editingSample) {
      const branch = branches[0];
      setNewSample(prev => ({ ...prev, branchId: branch.id, branchName: branch.name, branchCode: branch.code }));
    }
  }, [branches, newSample.branchId, editingSample]);

  const validateStep = (stepNumber: number) => {
    const stepErrors: Record<string, string> = {};
    if (stepNumber === 1) {
      if (!newSample.labCode.trim()) stepErrors.labCode = "کۆدێ تاقیگەهێ یێ پێتڤییە!";
      else if (!/^\d+$/.test(newSample.labCode.trim())) stepErrors.labCode = "کۆدی تاقیگەهێ دڤێت ب تنێ ژمارە بن!";
      
      if (newSample.isRetest) {
        if (!newSample.retestLabCode.trim()) {
          stepErrors.retestLabCode = "کۆدێ تاقیگەهێ یێ کۆن یێ پێتڤییە!";
        } else if (!/^\d+$/.test(newSample.retestLabCode.trim())) {
          stepErrors.retestLabCode = "کۆدێ تاقیگەهێ یێ کۆن دڤێت ب تنێ ژمارە بن!";
        }
      }
      if (!newSample.branchId) stepErrors.branchId = "لقەکێ هەلبژێره!";
    } else if (stepNumber === 2) {
      if (!newSample.companyId) stepErrors.companyId = "کۆمپانیەکێ هەلبژێره!";
      if (!newSample.projectId) stepErrors.projectId = "پڕۆژەیەکێ هەلبژێره!";
    } else if (stepNumber === 3) {
      if (!newSample.departmentId) stepErrors.departmentId = "بەشەکێ هەلبژێره!";
      if (!newSample.testId) stepErrors.testId = "تێستەکێ هەلبژێره!";
      
      if (isCubeTest(newSample.testName, newSample.departmentName)) {
        if (newSample.castingDate) {
          const casting = new Date(newSample.castingDate);
          const received = new Date(newSample.receivedDate);
          casting.setHours(0,0,0,0);
          received.setHours(0,0,0,0);
          const diffTime = received.getTime() - casting.getTime();
          const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
          if (isNaN(diffDays) || diffDays < 1) {
            stepErrors.castingDate = "پێتڤی یە رێکەفتا قالب کرنێ کێمتر بیت ژ مێژوویا وەرگرتنێ ب ل کێمی ڤە ١ ڕۆژێ!";
          }
        }
      }
    }
    setErrors(stepErrors);
    return Object.keys(stepErrors).length === 0;
  };

  const handleQuickAddCompany = async () => {
    const nameTrimmed = companySearch.trim();
    if (!nameTrimmed) return;
    
    const exists = companies.some(c => c.name.trim().toLowerCase() === nameTrimmed.toLowerCase());
    if (exists) {
      toast.error("ئەڤ کۆمپانیە پێشتر یا هەیی!");
      return;
    }
    
    try {
      const lastCode = companies.length > 0 
        ? Math.max(...companies.map(c => {
            const part = c.code?.split('-')[1];
            return part ? parseInt(part) || 0 : 0;
          }))
        : 0;
      const nextId = (lastCode + 1).toString().padStart(3, '0');
      const generatedCode = `COMP-${nextId}`;
      
      const docRef = await addDoc(collection(db, 'companies'), {
        name: nameTrimmed,
        code: generatedCode,
        notes: '',
        logoUrl: '',
        createdAt: serverTimestamp(),
        createdBy: auth.currentUser?.uid
      });
      
      setNewSample(prev => ({
        ...prev,
        companyId: docRef.id,
        companyName: nameTrimmed,
        projectId: '',
        projectName: ''
      }));
      
      await addNotification(
        'تۆمارکرنا کۆمپانیێ',
        `کۆمپانیا نوو ${nameTrimmed} ب شێوازەکێ خێرا هاتە تۆمارکرن د تاقیگەهێ دا`,
        'success'
      );
      
      toast.success(`کۆمپانیا "${nameTrimmed}" ب سەرکەفتی هاتە زێدەکرن!`);
      setCompanySearch('');
    } catch (error) {
      console.error("Error adding quick company:", error);
      toast.error("تێکچوونەک هەیە د زێدەکرنا کۆمپانیێ دا");
    }
  };

  const handleDeleteCompany = async (companyId: string, companyName: string) => {
    if (!window.confirm(`ئەرێ تو یێ پشتڕاستی ژ ژێبرنا کۆمپانیا "${companyName}"؟`)) return;
    try {
      await deleteDoc(doc(db, 'companies', companyId));
      await addNotification(
        'ژێبرنا کۆمپانیێ',
        `کۆمپانیا ${companyName} هاتە ژێبرن ژ لایێ بەکارهێنەری ڤە د سیستەمی دا`,
        'warning'
      );
      toast.success(`کۆمپانیا "${companyName}" ب سەرکەفتی هاتە ژێبرن!`);
      if (newSample.companyId === companyId) {
        setNewSample(prev => ({
          ...prev,
          companyId: '',
          companyName: '',
          projectId: '',
          projectName: ''
        }));
      }
    } catch (error) {
      console.error("Error deleting company:", error);
      toast.error("تێکچوونەک هەیە د ژێبرنا کۆمپانیێ دا");
    }
  };

  const handleAddSample = async (stayOpen: boolean = false) => {
    const newErrors: Record<string, string> = {};
    if (!newSample.labCode.trim()) newErrors.labCode = "کۆدێ تاقیگەهێ یێ پێتڤییە!";
    else if (!/^\d+$/.test(newSample.labCode.trim())) newErrors.labCode = "کۆدی تاقیگەهێ دڤێت ب تنێ ژمارە بن!";
    
    if (newSample.isRetest) {
      if (!newSample.retestLabCode.trim()) {
        newErrors.retestLabCode = "کۆدێ تاقیگەهێ یێ کۆن یێ پێتڤییە!";
      } else if (!/^\d+$/.test(newSample.retestLabCode.trim())) {
        newErrors.retestLabCode = "کۆدێ تاقیگەهێ یێ کۆن دڤێت ب تنێ ژمارە بن!";
      }
    }
    
    if (!newSample.companyId) newErrors.companyId = "کۆمپانیەکێ هەلبژێره!";
    if (!newSample.projectId) newErrors.projectId = "پڕۆژەیەکێ هەلبژێره!";
    if (!newSample.branchId) newErrors.branchId = "لقەکێ هەلبژێره!";
    if (!newSample.departmentId) newErrors.departmentId = "بەشەکێ هەلبژێره!";
    if (!newSample.testId) newErrors.testId = "تێستەکێ هەلبژێره!";

    if (isCubeTest(newSample.testName, newSample.departmentName)) {
      if (newSample.castingDate) {
        const casting = new Date(newSample.castingDate);
        const received = new Date(newSample.receivedDate);
        casting.setHours(0,0,0,0);
        received.setHours(0,0,0,0);
        const diffTime = received.getTime() - casting.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
        if (isNaN(diffDays) || diffDays < 1) {
          newErrors.castingDate = "پێتڤی یە رێکەفتا قالب کرنێ کێمتر بیت ژ مێژوویا وەرگرتنێ ب ل کێمی ڤە ١ ڕۆژێ!";
          
          toast.error("ئیشعارا تاقیگەهێ ⚠️", {
            description: "پێتڤی یە رێکەفتا قالب کرنێ ب کێمی ڤە ١ ڕۆژێ بچووکتر (کۆنتر) بیت ژ مێژوویا وەرگرتنێ!",
            duration: 7000,
          });
        }
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const currentYear = newSample.receivedDate?.split('-')[0] || '';
      const combinedCode = `${newSample.labCode}-${currentYear}-${newSample.branchCode || '---'}`;
      
      const q = query(
        collection(db, 'samples'), 
        where('branchId', '==', newSample.branchId),
        where('labCode', '==', newSample.labCode)
      );
      const snapshot = await getDocs(q).catch(err => {
        handleFirestoreError(err, OperationType.GET, 'samples');
        throw err;
      });
      const isCombinedDuplicate = snapshot.docs.some(doc => {
        if (doc.id === editingSample?.id) return false;
        const data = doc.data();
        const docYear = data.receivedDate?.split('-')[0] || '';
        return docYear === currentYear;
      });

      if (isCombinedDuplicate) {
        setDuplicateError(`کۆدێ تاقیگەهێ (${newSample.labCode}) بۆ سالا (${currentYear}) ل ڤی لقی پێشتر هاتیە تۆمارکرن!`);
        setIsSubmitting(false);
        return;
      }

      setDuplicateError(null);

      if (editingSample) {
        await updateDoc(doc(db, 'samples', editingSample.id), { ...newSample })
          .catch(err => handleFirestoreError(err, OperationType.UPDATE, `samples/${editingSample.id}`));
        await addNotification(
          'دەستکاریکرنا نمونێ',
          `کۆدێ تاقیگەهێ: ${newSample.labCode} بۆ پشکنینا ${newSample.testName || 'دیارنەکری'} هاتە دەستکاریکرن`,
          'info',
          newSample.branchId
        );
      } else {
        await addDoc(collection(db, 'samples'), {
          ...newSample,
          status: 'pending',
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.uid
        }).catch(err => handleFirestoreError(err, OperationType.CREATE, 'samples'));
        await addNotification(
          'تۆمارکرنا نمونێ',
          `کۆدێ تاقیگەهێ: ${newSample.labCode} بۆ لایەنێ ${newSample.companyName || 'کۆمپانیا دیارنەکری'} هاتە تۆمارکرن د پشکنینا ${newSample.testName || ''} دا`,
          'success',
          newSample.branchId
        );
      }

      if (stayOpen && !editingSample) {
        setNewSample(prev => ({
          ...prev, // Keep branch, receivedDate, etc.
          labCode: '',
          testLocation: '',
          departmentId: '',
          departmentName: '',
          testId: '',
          testName: '',
          testCount: 1,
          workerName: '',
          workerId: '',
          station: '',
          layer: '',
          isRetest: false,
          retestLabCode: '',
          // Supervisor, Company, and Project are already in 'prev'
        }));
      } else {
        setIsDialogOpen(false);
        resetForm();
      }
    } catch (error) {
      console.error("Error saving sample:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setNewSample({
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
      departmentId: '',
      departmentName: '',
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
    setEditingSample(null);
    setDuplicateError(null);
    setCompanySearch('');
    setProjectSearch('');
    setTestSearch('');
  };

  const handleDeleteSample = async (id: string) => {
    setSampleToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!sampleToDelete) return;
    try {
      const sample = samples.find(s => s.id === sampleToDelete);
      if (sample) {
        const { labCode, branchId, receivedDate, testName } = sample;
        const currentYear = receivedDate?.split('-')[0] || '';

        // Safely construct dynamic query clauses to prevent undefined where() errors
        const sampleConstraints = [];
        if (labCode) {
          sampleConstraints.push(where('labCode', '==', labCode));
        }
        if (branchId) {
          sampleConstraints.push(where('branchId', '==', branchId));
        }

        // If we don't have constraints, just delete this sample
        if (sampleConstraints.length > 0) {
          // 1. Delete all samples with the same labCode and branchId and matching receivedDate year
          const samplesRef = collection(db, 'samples');
          const samplesQuery = query(samplesRef, ...sampleConstraints);
          const samplesSnapshot = await getDocs(samplesQuery);
          for (const docSnap of samplesSnapshot.docs) {
            const data = docSnap.data();
            const docYear = data.receivedDate?.split('-')[0] || '';
            if (!receivedDate || docYear === currentYear) {
              await deleteDoc(doc(db, 'samples', docSnap.id));
            }
          }

          // 2. Delete all payments with the same labCode and branchId
          const paymentsRef = collection(db, 'payments');
          const paymentsQuery = query(paymentsRef, ...sampleConstraints);
          const paymentsSnapshot = await getDocs(paymentsQuery);
          for (const docSnap of paymentsSnapshot.docs) {
            await deleteDoc(doc(db, 'payments', docSnap.id));
          }

          // 3. Delete all results from results collection with same labCode and branchId
          const resultsRef = collection(db, 'results');
          const resultsQuery = query(resultsRef, ...sampleConstraints);
          const resultsSnapshot = await getDocs(resultsQuery);
          for (const docSnap of resultsSnapshot.docs) {
            await deleteDoc(doc(db, 'results', docSnap.id));
          }
        } else {
          // No linking search possible, just delete the sample itself
          await deleteDoc(doc(db, 'samples', sample.id));
        }

        await addNotification(
          'ژێبرنا نمونێ',
          `کۆدێ تاقیگەهێ: ${labCode || ''} بۆ پشکنینا ${testName || ''} هاتە ژێبرن ل گەل هەمی پاشکۆیان`,
          'warning',
          branchId || ''
        );

        toast.success("نمونە د گەل هەمی بەشان و پشکنین و پارەدانێن گرێدای ب سەرکەفتی هاتە ژێبرن");
      } else {
        // Fallback: delete the specific sample doc
        await deleteDoc(doc(db, 'samples', sampleToDelete));
        toast.success("نمونە ب سەرکەفتی هاتە ژێبرن");
      }

      setIsDeleteDialogOpen(false);
      setSampleToDelete(null);
    } catch (error) {
      console.error("Error deleting sample:", error);
      toast.error("خەلەتیەک چێبوو د دەمێ ژێبرنێ دا");
    }
  };

  const openEditDialog = (sample: Sample) => {
    setEditingSample(sample);
    
    const foundCompany = companies.find(c => c.name === sample.companyName || c.id === (sample as any).companyId);
    const companyId = foundCompany ? foundCompany.id : ((sample as any).companyId || '');

    const foundProject = projects.find(p => p.projectName === sample.projectName || p.id === (sample as any).projectId);
    const projectId = foundProject ? foundProject.id : ((sample as any).projectId || '');

    const foundBranch = branches.find(b => b.code === sample.branchCode || b.id === (sample as any).branchId);
    const branchIdVal = foundBranch ? foundBranch.id : ((sample as any).branchId || '');

    const foundDept = departments.find(d => d.name === sample.departmentName || d.id === (sample as any).departmentId);
    const departmentIdVal = foundDept ? foundDept.id : ((sample as any).departmentId || '');

    const foundTest = tests.find(t => t.testName === sample.testName || t.id === (sample as any).testId);
    const testIdVal = foundTest ? foundTest.id : ((sample as any).testId || '');

    setNewSample({
      ...newSample,
      labCode: sample.labCode,
      receivedDate: sample.receivedDate,
      companyId: companyId,
      companyName: sample.companyName,
      projectId: projectId,
      projectName: sample.projectName,
      branchId: branchIdVal,
      branchName: sample.branchName || '',
      branchCode: sample.branchCode || '',
      testLocation: sample.testLocation,
      departmentId: departmentIdVal,
      departmentName: sample.departmentName,
      testId: testIdVal,
      testName: sample.testName,
      castingDate: sample.castingDate || '',
      reportDate: sample.reportDate || new Date().toISOString().split('T')[0],
      testCount: sample.testCount,
      workerName: sample.workerName,
      workerId: sample.workerId || '',
      supervisorId: sample.supervisorId || '',
      supervisorName: sample.supervisorName || '',
      station: sample.station || '',
      layer: sample.layer || '',
      isRetest: sample.isRetest || false,
      retestLabCode: sample.retestLabCode || '',
    });
    setIsDialogOpen(true);
  };

  const filteredProjects = projects.filter(p => p.companyId === newSample.companyId);
  const filteredTests = tests.filter(t => t.departmentId === newSample.departmentId);

  const baseSearchFiltered = React.useMemo(() => {
    const searchLower = globalSearch.toLowerCase();
    return samples.filter(s => !globalSearch || 
           s.labCode.toLowerCase().includes(searchLower) ||
           s.companyName.toLowerCase().includes(searchLower) ||
           s.testName.toLowerCase().includes(searchLower));
  }, [samples, globalSearch]);

  const overdueSamplesCount = React.useMemo(() => {
    return baseSearchFiltered.filter(s => getSampleDelayInfo(s).isOverdue).length;
  }, [baseSearchFiltered]);

  const totalReportsCount = React.useMemo(() => {
    return baseSearchFiltered.filter(s => s.status === 'completed').length;
  }, [baseSearchFiltered]);

  const totalLabCodesCount = baseSearchFiltered.length;

  const accountingPaidCount = React.useMemo(() => {
    return baseSearchFiltered.filter(s => payments.some(p => p.labCode === s.labCode && p.status === 'paid')).length;
  }, [baseSearchFiltered, payments]);

  const waitingResultsCount = React.useMemo(() => {
    return baseSearchFiltered.filter(s => s.status === 'pending' || s.status === 'processing').length;
  }, [baseSearchFiltered]);

  const filteredSamples = React.useMemo(() => {
    return baseSearchFiltered.filter(s => {
      if (statusFilter === 'overdue') {
        return getSampleDelayInfo(s).isOverdue;
      } else if (statusFilter === 'pending') {
        return s.status === 'pending' || s.status === 'processing';
      } else if (statusFilter === 'completed') {
        return s.status === 'completed';
      } else if (statusFilter === 'unpaid') {
        const payment = payments.find(p => p.labCode === s.labCode);
        return payment?.status !== 'paid';
      }
      return true;
    });
  }, [baseSearchFiltered, statusFilter, payments]);

  const sortedSamples = React.useMemo(() => {
    if (!sortConfig) return filteredSamples;

    const sorted = [...filteredSamples].sort((a, b) => {
      let aVal: any = a[sortConfig.key as keyof Sample];
      let bVal: any = b[sortConfig.key as keyof Sample];

      if (sortConfig.key === 'company') {
        aVal = a.companyName;
        bVal = b.companyName;
      } else if (sortConfig.key === 'project') {
        aVal = a.projectName;
        bVal = b.projectName;
      } else if (sortConfig.key === 'payment') {
        const aPayment = payments.find(p => p.labCode === a.labCode)?.status || 'unpaid';
        const bPayment = payments.find(p => p.labCode === b.labCode)?.status || 'unpaid';
        aVal = aPayment;
        bVal = bPayment;
      }

      if (aVal === undefined) aVal = '';
      if (bVal === undefined) bVal = '';

      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [filteredSamples, sortConfig, payments]);

  const requestSort = (key: any) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const totalPages = Math.ceil(sortedSamples.length / itemsPerPage);
  const currentSamples = sortedSamples.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, statusFilter, sortedSamples.length]);
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Clean, Sharp Enterprise Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-4 md:p-5 shadow-xs mb-4 shrink-0">
        <div className="space-y-1 text-right">
          <h2 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-primary/10 dark:bg-primary/20 flex items-center justify-center text-primary shrink-0">
              <FlaskConical className="h-5 w-5" />
            </div>
            <span>وەرگرتنا نمونان</span>
          </h2>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            تۆمارکرن، بەدواداچوون و بەڕێڤەبرنا پشکنینێن تاقیگەهێ
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button 
            onClick={exportCurrentViewToPDF}
            disabled={isExporting}
            variant="outline"
            className="h-10.5 rounded-xl px-4 font-bold text-xs gap-2 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 shadow-2xs cursor-pointer"
          >
            <FileText className="h-4 w-4 text-indigo-500 animate-pulse" />
            {isExporting ? 'پرۆسەکرن...' : 'هەناردەکرنا لیستی (PDF)'}
          </Button>

          {permissions.canCreate && (
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) { setEditingSample(null); resetForm(); }
            }}>
              <DialogTrigger asChild>
                <Button className="h-12 rounded-2xl px-6 font-black text-sm gap-3 bg-gradient-to-l from-primary to-indigo-600 dark:from-primary dark:to-indigo-500 hover:from-primary/90 hover:to-indigo-600 hover:shadow-lg hover:shadow-primary/25 dark:hover:shadow-indigo-500/10 text-white transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer border-none shadow-md flex items-center">
                  <div className="h-6.5 w-6.5 rounded-lg bg-white/20 flex items-center justify-center shrink-0 shadow-3xs">
                    <Plus className="h-4 w-4 stroke-[3] text-white" />
                  </div>
                  <span>تۆمارکرنا نمونەیا نووی</span>
                </Button>
              </DialogTrigger>
              <DialogContent showCloseButton={false} className="sm:max-w-3xl p-0 overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-background shadow-3xl flex flex-col max-h-[92vh]" dir="rtl">
                {/* Elegant High-End Header */}
                <div className="p-5 pb-4.5 border-b border-slate-100 dark:border-slate-800/60 bg-gradient-to-l from-slate-50/60 to-slate-100/10 dark:from-slate-900/40 dark:to-slate-950/10 relative flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-primary/10 to-indigo-500/10 dark:from-primary/20 dark:to-indigo-500/20 text-primary flex items-center justify-center border border-primary/15 dark:border-primary/20 shadow-2xs">
                      <Beaker className="h-5.5 w-5.5 text-primary" />
                    </div>
                    <div className="space-y-1 text-right">
                      <DialogTitle className="text-sm md:text-base font-black text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2">
                        {editingSample ? 'دەستکاریکرنا پێزانینێن نمونێ' : 'تۆمارکرنا نمونەیا نووی'}
                        <span className={cn(
                          "text-[10px] px-2 py-0.5 font-bold rounded-full border",
                          editingSample 
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" 
                            : "bg-primary/10 text-primary border-primary/20"
                        )}>
                          {editingSample ? 'مۆدێ دەستکاریکرنێ' : 'تۆمارا نوی'}
                        </span>
                      </DialogTitle>
                      <p className="text-[10px] md:text-xs font-semibold text-slate-500 dark:text-slate-400 leading-none">
                        {editingSample ? 'دەستکاریکرنا تایبەتمەندی و ڕێکخستنێن پشکنینێ' : 'تۆمارکردن و ڕێکخستنا پشکنینێن نووی یێن تاقیگەهێ'}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsDialogOpen(false)}
                    className="h-9 w-9 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-850 border border-slate-200/60 dark:border-slate-800/80 flex items-center justify-center transition-all cursor-pointer shadow-3xs hover:scale-105 active:scale-95"
                  >
                    <X className="h-4.5 w-4.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300" />
                  </button>
                </div>

                {/* Form Body Container */}
                <div className="flex-1 overflow-y-auto p-6 no-scrollbar space-y-6 bg-slate-50/50 dark:bg-slate-950/30">
                  
                  {/* SECTION 1: GENERAL INFO */}
                  <div className="p-5.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 shadow-xs space-y-4 transition-all hover:shadow-sm duration-300">
                    <div className="flex items-center gap-2 border-r-4 border-primary pr-3 py-0.5">
                      <span className="text-sm font-black text-slate-800 dark:text-slate-100 tracking-wide font-sans">١. پێزانینێن بنەڕەتی</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                      {/* Lab Code */}
                      <div className="space-y-1.5 text-right">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.labCode ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <Hash className="h-4 w-4 opacity-75" />
                          کۆدێ تاقیگەهێ
                        </Label>
                        <Input 
                          autoFocus
                          disabled={!!editingSample}
                          value={newSample.labCode} 
                          onChange={(e) => {
                            setNewSample({...newSample, labCode: e.target.value});
                            if (errors.labCode) setErrors(prev => { const n = {...prev}; delete n.labCode; return n; });
                          }}
                          className={cn("h-11 rounded-xl text-right text-sm border-slate-200 dark:border-slate-800 bg-background font-mono text-primary disabled:opacity-75 disabled:bg-muted/40 shadow-xs focus-visible:ring-primary/20 focus-visible:border-primary transition-all duration-200", errors.labCode && "border-destructive/40 bg-destructive/5")} 
                          placeholder="0000"
                        />
                        {errors.labCode && <p className="text-[11px] font-bold text-destructive px-1">{errors.labCode}</p>}
                      </div>

                      {/* Received Date */}
                      <div className="space-y-1.5 text-right">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.receivedDate ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <Calendar className="h-4 w-4 opacity-75" />
                          مێژوویا وەرگرتنێ
                        </Label>
                        <Input 
                          type="date"
                          value={newSample.receivedDate}
                          onChange={(e) => {
                            setNewSample({...newSample, receivedDate: e.target.value});
                            if (errors.receivedDate) setErrors(prev => { const n = {...prev}; delete n.receivedDate; return n; });
                          }}
                          className={cn("h-11 rounded-xl text-right text-sm border-slate-200 dark:border-slate-800 bg-background font-mono shadow-xs focus-visible:ring-primary/20 focus-visible:border-primary transition-all duration-200", errors.receivedDate && "border-destructive/40 bg-destructive/5")} 
                        />
                        {errors.receivedDate && <p className="text-[11px] font-bold text-destructive px-1">{errors.receivedDate}</p>}
                      </div>

                      {/* Branch Selection */}
                      <div className="space-y-1.5 text-right">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.branchId ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <MapPin className="h-4 w-4 opacity-75" />
                          لقێ تاقیگەهێ (Branch)
                        </Label>
                        <Select 
                          disabled={!!editingSample}
                          value={newSample.branchId} 
                          onValueChange={(val) => {
                            const b = branches.find(x => x.id === val);
                            if (b) setNewSample({...newSample, branchId: b.id, branchName: b.name, branchCode: b.code});
                            if (errors.branchId) setErrors(prev => { const n = {...prev}; delete n.branchId; return n; });
                          }}
                        >
                          <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus:ring-primary/20 transition-all duration-200">
                            <span className="truncate">
                              {newSample.branchId ? (branches.find(x => x.id === newSample.branchId)?.name || "هەڵبژێرە") : "هەڵبژێرە"}
                            </span>
                          </SelectTrigger>
                          <SelectContent dir="rtl" className="rounded-xl border-slate-100 shadow-xl p-1 bg-background">
                            {branches.map((branch) => (
                              <SelectItem key={branch.id} value={branch.id} className="text-right font-bold py-2 rounded-lg cursor-pointer text-sm">
                                {branch.name} ({branch.code})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.branchId && <p className="text-[11px] font-bold text-destructive px-1">{errors.branchId}</p>}
                      </div>
                    </div>
                  </div>

                  {/* SECTION 2: SENDER & PROJECT INFO */}
                  <div className="p-5.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 shadow-xs space-y-4 transition-all hover:shadow-sm duration-300">
                    <div className="flex items-center gap-2 border-r-4 border-indigo-500 pr-3 py-0.5">
                      <span className="text-sm font-black text-slate-800 dark:text-slate-100 tracking-wide font-sans">٢. لایەنێن پەیوەندیدار</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {/* Company Selection */}
                      <div className="space-y-1.5 text-right">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.companyId ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <Building2 className="h-4 w-4 opacity-75" />
                          کۆمپانیایا بەڵێندەر
                        </Label>
                        <Select 
                          value={newSample.companyId} 
                          onValueChange={(val) => {
                            const c = companies.find(x => x.id === val);
                            if (c) {
                              setNewSample({...newSample, companyId: c.id, companyName: c.name, projectId: '', projectName: ''});
                            }
                            if (errors.companyId) setErrors(prev => { const n = {...prev}; delete n.companyId; return n; });
                          }}
                        >
                          <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus:ring-primary/20 transition-all duration-200">
                            <span className="truncate">
                              {newSample.companyId ? (companies.find(x => x.id === newSample.companyId)?.name || "کۆمپانیەکێ هەلبژێره") : "کۆمپانیەکێ هەلبژێره"}
                            </span>
                          </SelectTrigger>
                          <SelectContent dir="rtl" className="rounded-xl border-slate-100 shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                            {companies.map((company) => (
                              <SelectItem key={company.id} value={company.id} className="text-right font-bold py-2 rounded-lg cursor-pointer text-sm">
                                {company.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.companyId && <p className="text-[11px] font-bold text-destructive px-1">{errors.companyId}</p>}
                      </div>

                      {/* Supervisor Selection */}
                      <div className="space-y-1.5 text-right">
                        <Label className="text-xs font-bold flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <UserCheck className="h-4 w-4 opacity-75" />
                          سەرپەرشتیارێ پڕۆژەی
                        </Label>
                        <Select 
                          value={newSample.supervisorId} 
                          onValueChange={(val) => {
                            const s = supervisors.find(x => x.id === val);
                            if (s) setNewSample({...newSample, supervisorId: s.id, supervisorName: s.name});
                          }}
                        >
                          <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus:ring-primary/20 transition-all duration-200">
                            <span className="truncate">
                              {newSample.supervisorId ? (supervisors.find(x => x.id === newSample.supervisorId)?.name || "سەرپەرشتیار هەلبژێره") : "سەرپەرشتیار هەلبژێره"}
                            </span>
                          </SelectTrigger>
                          <SelectContent dir="rtl" className="rounded-xl border-slate-100 shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                            {supervisors.map((supervisor) => (
                              <SelectItem key={supervisor.id} value={supervisor.id} className="text-right font-bold py-2 rounded-lg cursor-pointer text-sm">
                                {supervisor.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Project Selection */}
                      <div className="space-y-1.5 text-right sm:col-span-2">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.projectId ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <FileText className="h-4 w-4 opacity-75" />
                          پڕۆژە (Project)
                        </Label>
                        <Select 
                          disabled={!newSample.companyId}
                          value={newSample.projectId} 
                          onValueChange={(val) => {
                            const p = projects.find(x => x.id === val);
                            if (p) setNewSample({...newSample, projectId: p.id, projectName: p.projectName});
                            if (errors.projectId) setErrors(prev => { const n = {...prev}; delete n.projectId; return n; });
                          }}
                        >
                          <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus:ring-primary/20 transition-all duration-200">
                            <span className="truncate">
                              {newSample.projectId ? (projects.find(x => x.id === newSample.projectId)?.projectName || "پڕۆژەکێ هەلبژێره") : newSample.companyId ? "پڕۆژەکێ هەلبژێره" : "سەرەتا ل سەرێ کۆمپانیەکێ هەڵبژێرە"}
                            </span>
                          </SelectTrigger>
                          <SelectContent dir="rtl" className="rounded-xl border-slate-100 shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                            {projects.filter(p => p.companyId === newSample.companyId).map((project) => (
                              <SelectItem key={project.id} value={project.id} className="text-right font-bold py-2 rounded-lg cursor-pointer text-sm">
                                {project.projectName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.projectId && <p className="text-[11px] font-bold text-destructive px-1">{errors.projectId}</p>}
                      </div>
                    </div>
                  </div>

                  {/* SECTION 3: LAB TEST & DEPARTMENT */}
                  <div className="p-5.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 shadow-xs space-y-4 transition-all hover:shadow-sm duration-300">
                    <div className="flex items-center gap-2 border-r-4 border-emerald-500 pr-3 py-0.5">
                      <span className="text-sm font-black text-slate-800 dark:text-slate-100 tracking-wide font-sans">٣. بەش و جورێ تێستێ پشکنینێ</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {/* Department Select Dropdown */}
                      <div className="space-y-1.5 text-right">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.departmentId ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <LayoutGrid className="h-4 w-4 opacity-75" />
                          بەشێ تاقیگەهێ
                        </Label>
                        <Select 
                          value={newSample.departmentId} 
                          onValueChange={(val) => {
                            const dept = departments.find(x => x.id === val);
                            if (dept) {
                              setNewSample({...newSample, departmentId: dept.id, departmentName: dept.name, testId: '', testName: ''});
                              if (errors.departmentId) setErrors(prev => { const n = {...prev}; delete n.departmentId; return n; });
                            }
                          }}
                        >
                          <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus:ring-primary/20 transition-all duration-200">
                            <span className="truncate">
                              {newSample.departmentId ? (departments.find(x => x.id === newSample.departmentId)?.name || "بەشەکێ هەلبژێره") : "بەشەکێ هەلبژێره"}
                            </span>
                          </SelectTrigger>
                          <SelectContent dir="rtl" className="rounded-xl border-slate-100 shadow-xl p-1 bg-background max-h-[220px] overflow-y-auto">
                            {departments.map((dept) => (
                              <SelectItem key={dept.id} value={dept.id} className="text-right font-bold py-2 rounded-lg cursor-pointer text-sm">
                                {dept.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.departmentId && <p className="text-[11px] font-bold text-destructive px-1">{errors.departmentId}</p>}
                      </div>

                      {/* Test Select Dropdown */}
                      <div className="space-y-1.5 text-right">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.testId ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <FlaskConical className="h-4 w-4 opacity-75" />
                          جورێ تێستێ پشکنینێ
                        </Label>
                        <Select 
                          disabled={!newSample.departmentId}
                          value={newSample.testId} 
                          onValueChange={(val) => {
                            const test = filteredTests.find(x => x.id === val);
                            if (test) {
                              setNewSample({...newSample, testId: test.id, testName: test.testName});
                              if (errors.testId) setErrors(prev => { const n = {...prev}; delete n.testId; return n; });
                            }
                          }}
                        >
                          <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus:ring-primary/20 transition-all duration-200">
                            <span className="truncate">
                              {newSample.testId ? (filteredTests.find(x => x.id === newSample.testId)?.testName || "تێستەکێ هەلبژێره") : newSample.departmentId ? "تێستەکێ هەلبژێره" : "سەرەتا بەشەکێ هەلبژێره"}
                            </span>
                          </SelectTrigger>
                          <SelectContent dir="rtl" className="rounded-xl border-slate-100 shadow-xl p-1 bg-background max-h-[250px] overflow-y-auto">
                            {filteredTests.map((test) => (
                              <SelectItem key={test.id} value={test.id} className="text-right font-bold py-2 rounded-lg cursor-pointer text-sm">
                                {test.testName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.testId && <p className="text-[11px] font-bold text-destructive px-1">{errors.testId}</p>}
                      </div>

                      {/* Test Count */}
                      <div className="space-y-1.5 text-right">
                        <Label className="text-xs font-bold flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <Hash className="h-4 w-4 opacity-75" />
                          ژمارا دانەیان (Test Count)
                        </Label>
                        <Input 
                          type="number" 
                          min={1}
                          value={newSample.testCount} 
                          onChange={(e) => setNewSample({...newSample, testCount: Math.max(1, Number(e.target.value) || 1)})}
                          className="h-11 rounded-xl text-right text-sm border-slate-200 dark:border-slate-800 bg-background font-mono text-primary shadow-xs focus-visible:ring-primary/20 focus-visible:border-primary transition-all duration-200" 
                        />
                      </div>

                      {/* Location */}
                      <div className="space-y-1.5 text-right">
                        <Label className="text-xs font-bold flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <MapPin className="h-4 w-4 opacity-75" />
                          جهێ تێستێ (Location)
                        </Label>
                        <Input 
                          value={newSample.testLocation} 
                          onChange={(e) => setNewSample({...newSample, testLocation: e.target.value})}
                          className="h-11 rounded-xl text-right text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus-visible:ring-primary/20 focus-visible:border-primary transition-all duration-200" 
                          placeholder="ناڤونیشانی جهێ پڕۆژەی..."
                        />
                      </div>
                    </div>
                  </div>

                  {/* SECTION 4: PRODUCTION & WORK INFO */}
                  <div className="p-5.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 shadow-xs space-y-4 transition-all hover:shadow-sm duration-300">
                    <div className="flex items-center gap-2 border-r-4 border-amber-500 pr-3 py-0.5">
                      <span className="text-sm font-black text-slate-800 dark:text-slate-100 tracking-wide font-sans font-sans">٤. پێزانینێن قالبکرن</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {/* Mixer (Worker) */}
                      <div className="space-y-1.5 text-right">
                        <Label className="text-xs font-bold flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <UserCheck className="h-4 w-4 opacity-75" />
                          مێکسەر (خباطه)
                        </Label>
                        <Select 
                          value={newSample.workerId || ""} 
                          onValueChange={(val) => {
                            const w = workers.find(x => x.id === val);
                            if (w) setNewSample({...newSample, workerId: w.id, workerName: w.name});
                          }}
                        >
                          <SelectTrigger className="h-11 rounded-xl text-right flex-row-reverse text-sm border-slate-200 dark:border-slate-800 bg-background shadow-xs focus:ring-primary/20 transition-all duration-200">
                            <span className="truncate">
                              {newSample.workerId ? (workers.find(x => x.id === newSample.workerId)?.name || "هەلبژێره") : "هەلبژێره"}
                            </span>
                          </SelectTrigger>
                          <SelectContent dir="rtl" className="rounded-xl border-slate-100 shadow-xl p-1 bg-background max-h-[180px] overflow-y-auto">
                            {workers.map((worker) => (
                              <SelectItem key={worker.id} value={worker.id} className="text-right font-bold py-2 rounded-lg cursor-pointer text-sm">
                                {worker.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Casting Date */}
                      <div className="space-y-1.5 text-right">
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.castingDate ? "text-destructive" : "text-slate-500 dark:text-slate-400")}>
                          <Calendar className="h-4 w-4 opacity-75" />
                          رێکەفتا قالب کرنێ
                        </Label>
                        <Input 
                          type="date"
                          value={newSample.castingDate || ''}
                          onChange={(e) => {
                            setNewSample({...newSample, castingDate: e.target.value});
                            if (errors.castingDate) setErrors(prev => { const n = {...prev}; delete n.castingDate; return n; });
                          }}
                          className={cn("h-11 rounded-xl text-right text-sm border-slate-200 dark:border-slate-800 bg-background font-mono shadow-xs focus-visible:ring-primary/20 focus-visible:border-primary transition-all duration-200", errors.castingDate && "border-destructive/40 bg-destructive/5")} 
                        />
                        {errors.castingDate && <p className="text-[11px] font-bold text-destructive px-1">{errors.castingDate}</p>}
                      </div>
                    </div>
                  </div>

                  {/* Retest Switch with Premium Design */}
                  <div className="flex items-center justify-between p-5 rounded-2xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 shadow-xs transition-all hover:shadow-sm duration-300">
                    <div className="space-y-1 text-right">
                      <Label className="text-sm font-black text-slate-850 dark:text-slate-200">ئایا ئەڤ پشکنینە دووبارەیە؟ (ئیعادە فەحس)</Label>
                      <p className="text-xs text-slate-500 font-semibold">ئەگەر پشکنینە پاش تێکچوونێ هاتۆتەوە دووبارەکردنەوە</p>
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
                        "relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-250 ease-in-out focus:outline-none shadow-inner",
                        newSample.isRetest ? "bg-primary" : "bg-slate-200 dark:bg-slate-800"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow-md ring-0 transition duration-250 ease-in-out",
                          newSample.isRetest ? "-translate-x-5.5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>

                  <AnimatePresence>
                    {newSample.isRetest && (
                      <motion.div
                        initial={{ opacity: 0, height: 0, y: -10 }}
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={{ opacity: 0, height: 0, y: -10 }}
                        className="overflow-hidden space-y-2 p-5 rounded-2xl border border-rose-150/40 dark:border-rose-950/30 bg-rose-500/[0.02] dark:bg-rose-950/5 text-right"
                      >
                        <Label className={cn("text-xs font-bold flex items-center gap-1.5", errors.retestLabCode ? "text-destructive" : "text-rose-600 dark:text-rose-400")}>
                          <RefreshCcw className="h-4 w-4 shrink-0 animate-spin-slow" />
                          کۆدێ تاقیگەهێ یێ کۆن (القدیم)
                        </Label>
                        <Input 
                          value={newSample.retestLabCode} 
                          onChange={(e) => {
                            setNewSample({...newSample, retestLabCode: e.target.value});
                            if (errors.retestLabCode) setErrors(prev => { const n = {...prev}; delete n.retestLabCode; return n; });
                          }}
                          className={cn("h-11 rounded-xl text-right text-sm border-slate-200 dark:border-slate-800 bg-background font-mono shadow-xs focus-visible:ring-primary/20 focus-visible:border-primary transition-all duration-200", errors.retestLabCode && "border-destructive/40 bg-destructive/5")} 
                          placeholder="کۆدێ پێشتر بنڤیسە..."
                        />
                        {errors.retestLabCode && <p className="text-[11px] font-bold text-destructive px-1">{errors.retestLabCode}</p>}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Simple Inline Expected Release Date Banner */}
                  {newSample.receivedDate && newSample.testId && (
                    <div className="p-4.5 rounded-2xl border border-emerald-100 dark:border-emerald-950/40 bg-emerald-500/[0.03] dark:bg-emerald-950/5 flex items-center justify-between gap-3 text-right shadow-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        <span className="text-xs font-black text-emerald-800 dark:text-emerald-400">مێژوویا چاڤەڕێکری یا دەرکەفتنا ڕاپۆرتێ:</span>
                      </div>
                      <span className="font-mono text-xs font-black text-emerald-700 dark:text-emerald-400 bg-emerald-100/60 dark:bg-emerald-950/30 px-3.5 py-1 rounded-xl">
                        {(() => {
                          const isCube = isCubeTest(newSample.testName, newSample.departmentName);
                          const days = isCube ? 28 : 7;
                          const rDate = new Date(newSample.receivedDate);
                          rDate.setDate(rDate.getDate() + days);
                          return rDate.toISOString().split('T')[0];
                        })()}
                      </span>
                    </div>
                  )}
                </div>

                {/* Modern Footer Actions */}
                <div className="p-4.5 bg-slate-50/50 dark:bg-slate-900/20 flex items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-850 shrink-0">
                  <Button variant="ghost" type="button" onClick={() => setIsDialogOpen(false)} className="rounded-xl h-10 px-4 font-extrabold text-xs shrink-0 hover:bg-slate-200/50 dark:hover:bg-slate-800/80 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">پەشیمانبون</Button>
                  
                  <div className="flex gap-2.5 justify-end flex-1">
                    {!editingSample && (
                      <Button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleAddSample(true)}
                        className="rounded-xl h-10 px-4 font-black border border-primary/20 bg-primary/[0.04] hover:bg-primary/[0.08] text-primary hover:shadow-2xs active:scale-[0.98] transition-all text-xs shrink-0 flex items-center gap-1.5"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        <span>تۆمارکرن و نمونەیا نووی</span>
                      </Button>
                    )}
                    <Button 
                      disabled={isSubmitting}
                      onClick={() => handleAddSample(false)} 
                      className="rounded-xl h-10 px-5.5 font-black bg-gradient-to-l from-primary to-indigo-600 hover:from-primary/95 hover:to-indigo-600/95 text-white shadow-md hover:shadow-lg hover:shadow-primary/10 transition-all text-xs flex-1 md:flex-initial flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? (
                        <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      )}
                      <span>{isSubmitting ? 'تۆمارکرن...' : editingSample ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا نمونەیا نووی'}</span>
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* SECTION 2: 3 Tidy Compact Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 shrink-0">
        {[
          { label: 'کۆدێن گشتی', value: totalLabCodesCount.toLocaleString(), sub: 'کۆدێن تۆمارکراو', icon: FileText, color: 'sky', bg: 'bg-sky-50 dark:bg-sky-500/10', border: 'border-sky-100 dark:border-sky-500/10', text: 'text-sky-600 dark:text-sky-400', filter: 'all' as const, glow: 'shadow-[0_0_20px_rgba(56,189,248,0.06)]' },
          { label: 'ل هیڤیا ئەنجامان', value: waitingResultsCount.toLocaleString(), sub: 'پشکنین د کاردا', icon: Hourglass, color: 'amber', bg: 'bg-amber-50 dark:bg-amber-500/10', border: 'border-amber-100 dark:border-amber-500/10', text: 'text-amber-600 dark:text-amber-400', filter: 'pending' as const, glow: 'shadow-[0_0_20px_rgba(251,191,36,0.06)]' },
          { label: 'تەواوکراو & ژمێریاری', value: accountingPaidCount.toLocaleString(), sub: 'پارە هاتیەدان', icon: Receipt, color: 'emerald', bg: 'bg-emerald-50 dark:bg-emerald-500/10', border: 'border-emerald-100 dark:border-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400', filter: 'completed' as const, glow: 'shadow-[0_0_20px_rgba(52,211,153,0.06)]' },
        ].map((item, idx) => (
          <div
            key={idx}
            onClick={() => setStatusFilter(statusFilter === item.filter ? 'all' : item.filter)}
            className={cn(
              "relative bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-4 flex items-center gap-4 transition-all duration-300 overflow-hidden cursor-pointer hover:border-slate-300/80 dark:hover:border-slate-700/80 shadow-2xs hover:-translate-y-0.5 select-none",
              item.glow,
              statusFilter === item.filter 
                ? "ring-2 ring-primary border-primary/40 bg-gradient-to-br from-primary/[0.02] to-primary/[0.06]" 
                : "hover:bg-slate-50/40 dark:hover:bg-slate-900/60"
            )}
          >
            <div className={cn("h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 border transition-all duration-300", item.bg, item.border, item.text)}>
              <item.icon className="h-5.5 w-5.5" />
            </div>
            
            <div className="space-y-1 min-w-0 flex-1 text-right">
              <p className="text-[11.5px] font-extrabold text-slate-500 dark:text-slate-400 truncate leading-none">{item.label}</p>
              <div className="flex items-baseline gap-2 flex-wrap pt-0.5">
                <span className="text-2xl font-black text-slate-900 dark:text-slate-50 tabular-nums leading-none tracking-tight">{item.value}</span>
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
              </div>
            </div>
            <div className="absolute left-0 bottom-0 top-0 w-1.5 opacity-0 group-hover:opacity-100 bg-primary/20 transition-all duration-300" />
          </div>
        ))}
      </div>

      {/* SECTION 3: Filter Tabs & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4 shrink-0 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 shadow-2xs transition-all">
        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {[
            { id: 'all', label: 'هەموو نمونەکان', count: totalLabCodesCount, activeColor: 'bg-primary text-white', inactiveColor: 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60' },
            { id: 'pending', label: 'ل هیڤیا ئەنجامان', count: waitingResultsCount, activeColor: 'bg-amber-500 text-white', inactiveColor: 'text-amber-600 hover:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/10' },
            { id: 'completed', label: 'تەواوکراو', count: totalReportsCount, activeColor: 'bg-emerald-500 text-white', inactiveColor: 'text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/10' },
            { id: 'unpaid', label: 'پارە نەهاتیەدان', count: baseSearchFiltered.filter(s => !payments.some(p => p.labCode === s.labCode && p.status === 'paid')).length, activeColor: 'bg-rose-500 text-white', inactiveColor: 'text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/10' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id as any)}
              className={cn(
                "px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all duration-150 flex items-center gap-2 cursor-pointer shadow-3xs",
                statusFilter === tab.id 
                  ? tab.activeColor 
                  : tab.inactiveColor
              )}
            >
              <span>{tab.label}</span>
              <span className={cn(
                "px-2 py-0.5 text-[9.5px] rounded-lg tabular-nums font-black leading-none",
                statusFilter === tab.id 
                  ? "bg-white/20 text-white" 
                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              )}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-80 shrink-0">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <Input
            placeholder="لێگەڕیان ب کۆد، کۆمپانیا، تێست..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="h-10.5 pr-10 pl-8 w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/60 text-xs font-bold text-right outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-primary/20 transition-all shadow-3xs"
            dir="rtl"
          />
          {globalSearch && (
            <button onClick={() => setGlobalSearch('')} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold">✕</button>
          )}
        </div>
      </div>

      {/* Main Data Table Area */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-2xs overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/90 dark:bg-slate-900/90 sticky top-0 z-10 backdrop-blur-md border-b border-slate-100 dark:border-slate-850">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="hidden md:table-cell text-right text-[11px] font-black uppercase tracking-wider h-11 pr-5 w-12 text-slate-400">#</TableHead>
                <TableHead className="text-right text-[11px] font-black uppercase tracking-wider h-11 text-slate-400 cursor-pointer hover:text-primary transition-colors" onClick={() => requestSort('labCode')}>کۆدێ تاقیگەهێ</TableHead>
                <TableHead className="hidden sm:table-cell text-right text-[11px] font-black uppercase tracking-wider h-11 text-slate-400 cursor-pointer hover:text-primary transition-colors" onClick={() => requestSort('receivedDate')}>ڕێکەفت</TableHead>
                <TableHead className="text-right text-[11px] font-black uppercase tracking-wider h-11 text-slate-400 cursor-pointer hover:text-primary transition-colors" onClick={() => requestSort('company')}>کۆمپانیا و پڕۆژە</TableHead>
                <TableHead className="text-right text-[11px] font-black uppercase tracking-wider h-11 text-slate-400 cursor-pointer hover:text-primary transition-colors" onClick={() => requestSort('testName')}>جۆرێ تێستی</TableHead>
                <TableHead className="text-right text-[11px] font-black uppercase tracking-wider h-11 text-slate-400 cursor-pointer hover:text-primary transition-colors" onClick={() => requestSort('payment')}>پارەدان</TableHead>
                <TableHead className="text-right text-[11px] font-black uppercase tracking-wider h-11 text-slate-400">ئیعاده فحص</TableHead>
                <TableHead className="text-center text-[11px] font-black uppercase tracking-wider h-11 text-slate-400 cursor-pointer hover:text-primary transition-colors" onClick={() => requestSort('status')}>بارودۆخ</TableHead>
                <TableHead className="text-center text-[11px] font-black h-11 pl-5 w-16"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10">
                    {Array.from({ length: 9 }).map((_, j) => (
                      <TableCell key={j} className="h-12"><div className="h-2 w-16 bg-muted rounded-full"></div></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (!isAdmin && (currentUserProfile?.allowedBranches || []).length === 0) ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 italic">
                      <AlertCircle className="h-10 w-10 text-amber-500 opacity-40" />
                      <p className="text-[10px] font-bold text-amber-600/60 uppercase tracking-wider">هیچ لقەک (فرع) بۆ تە نەهاتیە دیارکرن</p>
                      <p className="text-[9px] text-muted-foreground/40">تکایە داخواز بکە ژ رێڤەبەری لقەکی بۆ تە دیار بکەت داکو داتا دیار بن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredSamples.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20 italic">
                      <Activity className="h-10 w-10 text-muted-foreground" />
                      <p className="text-[10px] font-bold uppercase tracking-wider">داتا نەهاتە دیتن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                currentSamples.map((sample, index) => {
                  const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                  const delayInfo = getSampleDelayInfo(sample);
                  return (
                    <TableRow 
                      key={sample.id} 
                      className={cn(
                        "hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-all border-b border-slate-100 dark:border-slate-800/50 group cursor-pointer",
                        delayInfo.isOverdue && "bg-rose-500/[0.015] dark:bg-rose-500/[0.02] border-r-4 border-r-rose-500 hover:bg-rose-500/[0.035]"
                      )}
                      onClick={() => {
                        setSelectedSampleForDetails(sample);
                        setIsDetailsOpen(true);
                      }}
                    >
                      {/* Column 1: # Serial Number */}
                      <TableCell className="hidden md:table-cell font-bold text-slate-300 dark:text-slate-700 text-[11px] pr-6 tabular-nums">
                        {serialNumber.toString().padStart(2, '0')}
                      </TableCell>
                      
                      {/* Column 2: Lab Code Badge with Branch Accent */}
                      <TableCell className="h-14 py-2">
                        <div className="flex flex-col leading-none">
                          <div className="inline-flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-750 px-2.5 py-1.5 rounded-xl font-black text-[12.5px] text-slate-800 dark:text-slate-100 w-fit shadow-2xs group-hover:border-primary/20 group-hover:bg-white dark:group-hover:bg-slate-800 transition-all">
                            <span className="text-primary font-black tracking-wider">{sample.labCode}</span>
                            <span className="text-slate-300 dark:text-slate-600 font-normal">|</span>
                            <span className="text-indigo-650 dark:text-indigo-400 font-extrabold">{isZakhoBranch(sample.branchCode) ? 'ZA' : (sample.branchCode || '---')}</span>
                            <span className="text-slate-300 dark:text-slate-600 font-normal">|</span>
                            <span className="text-slate-450 dark:text-slate-500 font-bold text-[11px]">{sample.receivedDate?.split('-')[0] || '---'}</span>
                          </div>
                          {!isZakhoBranch(sample.branchCode) && (
                            <span className="text-[9.5px] font-bold text-indigo-500/85 mt-1 mr-1">
                              {sample.branchName || branches.find(b => b.id === sample.branchId)?.name || '---'}
                            </span>
                          )}
                          {delayInfo.isOverdue && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40 w-fit mt-1.5 self-start animate-pulse">
                              <AlertTriangle className="h-2.5 w-2.5 text-rose-500" />
                              بپەلە ({delayInfo.elapsedDays}/{delayInfo.allowedDays} رۆژ)
                            </span>
                          )}
                        </div>
                      </TableCell>

                      {/* Column 3: Received Date */}
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          <span className="font-bold tabular-nums text-[11.5px]">
                            {sample.receivedDate || '---'}
                          </span>
                        </div>
                      </TableCell>
                      
                      {/* Column 4: Company & Project Combined */}
                      <TableCell>
                        <div className="flex flex-col gap-0.5 text-right leading-tight max-w-[200px]">
                          <div className="flex items-center gap-1">
                            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <p className="font-extrabold text-[12.5px] text-slate-900 dark:text-slate-100 truncate">
                              {companies.find(c => (c.name === sample.companyName || c.id === sample.companyId || c.id === sample.companyName))?.name || sample.companyName || '---'}
                            </p>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate pr-4.5">
                            {projects.find(p => (p.projectName === sample.projectName || p.id === sample.projectId || p.id === sample.projectName))?.projectName || sample.projectName || '---'}
                          </p>
                        </div>
                      </TableCell>

                      {/* Column 5: Test Name and Department Combined */}
                      <TableCell>
                        <div className="flex flex-col gap-0.5 text-right leading-tight">
                          <span className="font-black text-[12.5px] text-slate-800 dark:text-slate-200">{sample.testName}</span>
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">{sample.departmentName || '---'}</span>
                        </div>
                      </TableCell>

                      {/* Column 6: Payment Status */}
                      <TableCell>
                        {(() => {
                          const payment = payments.find(p => p.labCode === sample.labCode);
                          const isPaid = payment?.status === 'paid';
                          return (
                            <div className="flex justify-start">
                              {isPaid ? (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 dark:border-emerald-500/10 h-6">
                                  <span className="relative flex h-1.5 w-1.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                                  </span>
                                  <span>دراوە</span>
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
                          );
                        })()}
                      </TableCell>

                      {/* Column 7: Retest Status */}
                      <TableCell>
                        {sample.isRetest ? (
                          <div className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 px-2 py-1 rounded-xl text-[10.5px] font-black shadow-3xs">
                            <RefreshCcw className="h-3 w-3 text-amber-500 animate-spin-slow shrink-0" />
                            <span>
                              {(() => {
                                const code = sample.retestLabCode || '';
                                if (code.includes(' - ')) return code;
                                const branch = isZakhoBranch(sample.branchCode) ? 'ZA' : (sample.branchCode || '---');
                                const year = sample.receivedDate ? sample.receivedDate.split('-')[0] : '---';
                                return code ? `${code} - ${branch} - ${year}` : '---';
                              })()}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">نەخێر</span>
                        )}
                      </TableCell>

                      {/* Column 8: Final Status badge */}
                      <TableCell className="text-center">
                        {(() => {
                           const payment = payments.find(p => p.labCode === sample.labCode);
                           const isPaid = payment?.status === 'paid';
                           return (
                             <div className={cn(
                               "inline-flex items-center justify-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide border h-6.5 w-28 shadow-3xs",
                               sample.status === 'completed' 
                                 ? (isPaid ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/25" : "bg-rose-500/10 text-rose-600 border-rose-500/25")
                                 : sample.status === 'pending' ? "bg-amber-500/10 text-amber-600 border-amber-500/25 animate-pulse" :
                               "bg-sky-500/10 text-sky-600 border-sky-500/25"
                             )}>
                               {sample.status === 'completed' 
                                 ? (isPaid ? 'ئەرشیفکریە' : 'ل هیڤیا پارەدانێ')
                                 : sample.status === 'pending' ? 'ل هیڤیا ئەنجامان' : 'د کاردا'}
                             </div>
                           );
                        })()}
                      </TableCell>
                      
                      {/* Column 9: Action buttons */}
                      <TableCell className="pl-6 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          {permissions.canEdit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDialog(sample);
                              }}
                              className="h-8 w-8 rounded-xl border border-primary/25 bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-3xs active:scale-95"
                              title="دەستکاریکرنا نمونێ"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {permissions.canDelete && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSample(sample.id);
                              }}
                              className="h-8 w-8 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-3xs active:scale-95"
                              title="رەشکرنا نمونێ"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Simplified Pagination matching accounting-view */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between">
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              <span className="text-slate-700 dark:text-slate-300">{sortedSamples.length}</span> نمونە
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
                ئەو نمونەیا تە هەلبژارتی دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی دگەڵ هەمی داتایێن گرێدای. ئەڤ کارە ناهێتە پاشگەزکرن.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="ghost" 
                onClick={() => setIsDeleteDialogOpen(false)}
                className="h-12 rounded-2xl font-bold text-[13px] text-muted-foreground hover:bg-muted transition-all active:scale-95"
              >
                نەخێر
              </Button>
              <Button 
                onClick={confirmDelete}
                className="h-12 rounded-2xl bg-rose-500 text-white font-bold text-[13px] hover:bg-rose-600 transition-all shadow-lg shadow-rose-500/20 active:scale-95"
              >
                بەڵێ، ژێببە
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
