import * as React from 'react';
import { useState, useEffect, useMemo } from 'react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, onSnapshot, query, where, doc, updateDoc } from 'firebase/firestore';
import { Card, CardContent } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogTitle } from "../../../components/ui/dialog";
import { Label } from "../../../components/ui/label";
import { motion, AnimatePresence } from "motion/react";
import { cn, isZakhoBranch, downloadReportFile } from "@/lib/utils";
import { addQrCodeToPdf } from '../../lib/pdf-utils';
import { 
  Archive, 
  Search, 
  Download, 
  ChevronLeft,
  ChevronRight,
  FolderArchive,
  Wallet2,
  Eye,
  SlidersHorizontal,
  FileCheck,
  ArrowUpDown,
  FileText,
  Plus,
  Loader2,
  AlertCircle,
  UploadCloud,
  Trash2,
  X,
  Pencil,
  CheckCircle2
} from 'lucide-react';
import { SampleDetailsDialog } from './sample-details-dialog';

export function ArchiveView({ currentUserProfile }: { currentUserProfile: any }) {
  const [samples, setSamples] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [globalSearch, setGlobalSearch] = useState('');
  
  // Filters
  const [filterCompany, setFilterCompany] = useState<{id: string, name: string} | null>(null);
  const [filterProject, setFilterProject] = useState<{id: string, name: string} | null>(null);
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [loading, setLoading] = useState(true);
  
  // Detail Dialog states
  const [selectedSampleForDetails, setSelectedSampleForDetails] = useState<any | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // PDF Upload/Link Dialog States
  const [isPdfDialogOpen, setIsPdfDialogOpen] = useState(false);
  const [pdfUploadSample, setPdfUploadSample] = useState<any | null>(null);
  const [pdfUrlInput, setPdfUrlInput] = useState('');
  const [verifiedByInput, setVerifiedByInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [pdfFileError, setPdfFileError] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pdfMode, setPdfMode] = useState<'file' | 'url'>('file');

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'receivedDate', direction: 'desc' });

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    setLoading(true);

    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const branches = currentUserProfile?.allowedBranches || [];

    // Real-time listener for samples
    const unsubSamples = onSnapshot(collection(db, 'samples'), (s) => {
      let docs = s.docs.map(d => ({ id: d.id, ...d.data() }));
      
      // We only archive "completed" samples inside the Archiving workflow
      docs = docs.filter((item: any) => item.status === 'completed');

      if (!isAdmin && branches.length > 0) {
        docs = docs.filter((item: any) => item.branchId && branches.includes(item.branchId));
      }
      setSamples(docs);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'samples');
      setLoading(false);
    });

    // Payments listener
    const unsubPayments = onSnapshot(collection(db, 'payments'), (s) => {
      setPayments(s.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments');
    });

    // Results listener
    const unsubResults = onSnapshot(collection(db, 'results'), (s) => {
      setResults(s.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'results');
    });

    // Companies & Projects
    const unsubCompanies = onSnapshot(collection(db, 'companies'), (s) => {
      setCompanies(s.docs.map(d => ({ id: d.id, name: d.data().name })));
    });

    const unsubProjects = onSnapshot(collection(db, 'projects'), (s) => {
      setProjects(s.docs.map(d => ({ id: d.id, projectName: d.data().projectName, companyId: d.data().companyId })));
    });

    return () => {
      unsubSamples();
      unsubPayments();
      unsubResults();
      unsubCompanies();
      unsubProjects();
    };
  }, [currentUserProfile?.uid]);

  // Merge everything into a completed/archived list
  const archivedRecords = useMemo(() => {
    return samples
      .map(s => {
        const payment = payments.find(p => p.labCode === s.labCode);
        const result = results.find(r => r.labCode === s.labCode);
        
        const priceStr = String(s.price || result?.resultValue || '0');
        const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
        const paidAmount = payment ? (payment.amount || 0) : 0;
        const isPaid = payment?.status === 'paid';
        const remaining = isPaid ? 0 : (numericPrice - paidAmount);

        const foundCompany = companies.find(c => c.id === s.companyId || c.name === s.companyName || c.id === s.companyName);
        const companyName = foundCompany?.name || s.companyName || '---';
        const foundProject = projects.find(p => p.id === s.projectId || p.projectName === s.projectName || p.id === s.projectName);
        const projectName = foundProject?.projectName || s.projectName || '---';

        return {
          ...s,
          companyName,
          projectName,
          isPaid,
          price: numericPrice,
          paidAmount,
          remainingAmount: remaining > 0 ? remaining : 0,
          resultValue: result?.resultValue || '',
          resultName: result?.resultName || s.resultName || '',
          report: s.report || result || null
        };
      })
      // Archive represents fully completed/paid records in standard laboratory flow
      .filter(item => item.isPaid && item.status === 'completed');
  }, [samples, payments, results, companies, projects]);

  // Apply Search Filters & Metadata Checks
  const filteredRecords = useMemo(() => {
    let data = [...archivedRecords];

    if (globalSearch) {
      const low = globalSearch.toLowerCase();
      data = data.filter(item => 
        item.labCode?.toLowerCase().includes(low) || 
        item.companyName?.toLowerCase().includes(low) ||
        item.projectName?.toLowerCase().includes(low) ||
        item.testName?.toLowerCase().includes(low)
      );
    }

    if (filterCompany) {
      data = data.filter(item => item.companyId === filterCompany.id || item.companyName === filterCompany.name);
    }

    if (filterProject) {
      data = data.filter(item => item.projectId === filterProject.id || item.projectName === filterProject.projectName);
    }

    if (filterStartDate) {
      data = data.filter(item => item.receivedDate >= filterStartDate);
    }

    if (filterEndDate) {
      data = data.filter(item => item.receivedDate <= filterEndDate);
    }

    return data;
  }, [archivedRecords, globalSearch, filterCompany, filterProject, filterStartDate, filterEndDate]);

  // Sorting
  const sortedRecords = useMemo(() => {
    if (!sortConfig) return filteredRecords;

    return [...filteredRecords].sort((a, b) => {
      let aVal = a[sortConfig.key] || '';
      let bVal = b[sortConfig.key] || '';

      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();

      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredRecords, sortConfig]);

  // Pagination
  const totalPages = Math.ceil(sortedRecords.length / itemsPerPage);
  const currentRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedRecords.slice(start, start + itemsPerPage);
  }, [sortedRecords, currentPage]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleOpenAddPdfDialog = (sample: any) => {
    setPdfUploadSample(sample);
    const storedUrl = sample.report?.pdfUrl || '';
    setPdfUrlInput(storedUrl);
    setVerifiedByInput(sample.report?.verifiedBy || '');
    setNoteInput(sample.report?.note || '');
    setPdfFileError(null);
    if (storedUrl.startsWith('data:')) {
      setSelectedFileName('ڕاپۆرتا بارکری (PDF Report)');
      setPdfMode('file');
    } else if (storedUrl) {
      setSelectedFileName(null);
      setPdfMode('url');
    } else {
      setSelectedFileName(null);
      setPdfMode('file');
    }
    setIsPdfDialogOpen(true);
  };

  const handleSavePdf = async () => {
    if (!pdfUploadSample || !pdfUrlInput.trim()) return;
    setIsSavingPdf(true);
    try {
      const pdfLink = pdfUrlInput.trim();
      const qrTextData = (pdfLink && pdfLink.startsWith('http'))
        ? pdfLink
        : JSON.stringify({
            labCode: pdfUploadSample.labCode,
            company: pdfUploadSample.companyName,
            project: pdfUploadSample.projectName,
            test: pdfUploadSample.testName,
            date: pdfUploadSample.receivedDate || '',
            url: pdfLink
          });
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(qrTextData)}`;

      // Embed QR code directly into PDF file if it is a local upload
      let finalPdfUrl = pdfLink;
      if (pdfLink.startsWith('data:application/pdf;base64,')) {
        finalPdfUrl = await addQrCodeToPdf(pdfLink, qrTextData);
      }

      await updateDoc(doc(db, 'samples', pdfUploadSample.id), {
        status: 'completed',
        report: {
          pdfUrl: finalPdfUrl,
          verifiedBy: verifiedByInput.trim(),
          note: noteInput.trim(),
          qrCode: qrUrl,
          uploadedAt: new Date().toISOString(),
          uploadedBy: currentUserProfile?.email || 'N/A'
        }
      });
      setIsPdfDialogOpen(false);
      setPdfUploadSample(null);
      setPdfUrlInput('');
      setVerifiedByInput('');
      setNoteInput('');
      setPdfFileError(null);
      setSelectedFileName(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `samples/${pdfUploadSample.id}`);
    } finally {
      setIsSavingPdf(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, filterCompany, filterProject, filterStartDate, filterEndDate]);

  // KPIs
  const totalClosedSamples = sortedRecords.length;
  const totalSettledRevenue = useMemo(() => {
    return sortedRecords.reduce((sum, item) => sum + (item.price || 0), 0);
  }, [sortedRecords]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Kurdish Header breadcrumbs & Controls matching the SamplesView */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <FolderArchive className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>ئەرشیفا تاقیگەهێ</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span>ڕاپۆرت و ژمێریاری</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">ئەرشیف</span>
          </div>
        </div>

        {/* Dynamic Controls Side: Search and Filters side-by-side */}
        <div className="flex items-center gap-3.5 flex-wrap">
          {/* Custom Search Box */}
          <div className="relative group w-[280px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="لێگەڕیان لای ئەرشیفێ..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          <Button 
            variant="outline" 
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              "h-11 rounded-xl gap-2 font-black text-xs cursor-pointer select-none", 
              showFilters ? "bg-primary/10 text-primary border-primary/20" : "hover:bg-muted text-muted-foreground bg-white dark:bg-slate-900 border-slate-200/60 dark:border-slate-800"
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>فلتەرکرنا هویرکاران</span>
          </Button>

          {/* Clear Filters Indicator */}
          {(filterCompany || filterProject || filterStartDate || filterEndDate) && (
            <Button 
              variant="ghost" 
              onClick={() => {
                setFilterCompany(null);
                setFilterProject(null);
                setFilterStartDate('');
                setFilterEndDate('');
                setCurrentPage(1);
              }}
              className="h-11 text-xs text-rose-500 font-bold hover:bg-rose-500/5 rounded-xl cursor-pointer"
            >
              پاککرن
            </Button>
          )}
        </div>
      </div>

      {/* Dynamic Filters Section */}
      <AnimatePresence>
        {showFilters && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border border-slate-200/50 dark:border-slate-800/80 rounded-2xl mb-4 bg-white dark:bg-slate-900 shrink-0 shadow-sm transition-colors"
          >
            <div className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4">
              
              {/* Select Company */}
              <div className="space-y-1.5 text-right">
                <label className="text-[10px] text-muted-foreground font-black uppercase">کۆمپانیا وەرگر</label>
                <select 
                  value={filterCompany ? JSON.stringify(filterCompany) : ''}
                  onChange={(e) => {
                    setFilterCompany(e.target.value ? JSON.parse(e.target.value) : null);
                    setFilterProject(null);
                    setCurrentPage(1);
                  }}
                  className="w-full h-10 rounded-xl bg-background border border-slate-200/60 dark:border-slate-800 text-xs font-semibold px-3 text-right focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none"
                >
                  <option value="">هەمی کۆمپانیا</option>
                  {companies.map(c => (
                    <option key={c.id} value={JSON.stringify(c)}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Filter Project */}
              <div className="space-y-1.5 text-right">
                <label className="text-[10px] text-muted-foreground font-black uppercase">پڕۆژە</label>
                <select 
                  value={filterProject ? JSON.stringify(filterProject) : ''}
                  disabled={!filterCompany}
                  onChange={(e) => {
                    setFilterProject(e.target.value ? JSON.parse(e.target.value) : null);
                    setCurrentPage(1);
                  }}
                  className="w-full h-10 rounded-xl bg-background border border-slate-200/60 dark:border-slate-800 text-xs font-semibold px-3 text-right disabled:opacity-50 focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none"
                >
                  <option value="">هەمی پڕۆژە دگەڵ کۆمپانیێ</option>
                  {projects
                    .filter(p => !filterCompany || p.companyId === filterCompany.id)
                    .map(p => (
                      <option key={p.id} value={JSON.stringify(p)}>{p.projectName}</option>
                    ))}
                </select>
              </div>

              {/* Filter Start Date */}
              <div className="space-y-1.5 text-right">
                <label className="text-[10px] text-muted-foreground font-black uppercase">ڕێکەفتا دەسپێکێ (ژ مێژویا)</label>
                <Input 
                  type="date" 
                  value={filterStartDate}
                  onChange={(e) => {
                    setFilterStartDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-10 rounded-xl bg-background border border-slate-200/60 dark:border-slate-800 text-xs font-semibold font-sans text-right focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none"
                />
              </div>

              {/* Filter End Date */}
              <div className="space-y-1.5 text-right">
                <label className="text-[10px] text-muted-foreground font-black uppercase">ڕێکەفتا دوماهیێ (تا مێژویا)</label>
                <Input 
                  type="date" 
                  value={filterEndDate}
                  onChange={(e) => {
                    setFilterEndDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-10 rounded-xl bg-background border border-slate-200/60 dark:border-slate-800 text-xs font-semibold font-sans text-right focus:ring-1 focus:ring-primary/40 focus:border-primary/40 outline-none"
                />
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SECTION 2: Clean and Simple Metric Cards Area */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 shrink-0">
        {[
          { label: 'ژمارا گشتی یا دۆسیان', value: totalClosedSamples.toLocaleString(), sub: 'کۆدێن تاقیگەهێ', icon: FolderArchive, bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' },
          { label: 'عەمەلیێن کارباری', value: totalClosedSamples.toLocaleString(), sub: 'کارێن دراو ب دروستی', icon: FileCheck, bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-450' },
          { label: 'کۆما کۆژمێ فەسڵکری', value: totalSettledRevenue.toLocaleString(), sub: 'IQD', icon: Wallet2, bg: 'bg-sky-500/10 text-sky-600 dark:text-sky-450' },
          { label: 'داهاتێ گشتی', value: totalSettledRevenue.toLocaleString(), sub: 'پێکدێت دگەڵ راپۆرتێ', icon: Archive, bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-450' },
        ].map((item, idx) => (
          <motion.div
            key={idx}
            whileHover={{ y: -2 }}
            className="bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-xl p-4 flex items-center justify-between gap-4 shadow-sm"
          >
            <div className="text-right space-y-1 flex-1 min-w-0">
              <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">{item.label}</h4>
              <div className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-none font-sans flex items-baseline gap-1">
                <span>{item.value}</span>
                <span className="text-[10px] font-bold text-slate-400">{item.sub}</span>
              </div>
            </div>
            <div className={cn(
              "h-10 w-10 rounded-xl flex items-center justify-center shrink-0",
              item.bg
            )}>
              <item.icon className="h-4.5 w-4.5" />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Data Table Area - Matches Overview/Samples card layout exactly */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="hidden md:table-cell text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead 
                  className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => requestSort('labCode')}
                >
                  <div className="flex items-center gap-1.5">
                    کۆدێ تاقیگەهێ
                    <ArrowUpDown className="h-3 w-3 opacity-20" />
                  </div>
                </TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">پارەدان</TableHead>
                <TableHead 
                  className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => requestSort('companyName')}
                >
                  <div className="flex items-center gap-1.5">
                    کۆمپانیا
                    <ArrowUpDown className="h-3 w-3 opacity-20" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => requestSort('projectName')}
                >
                  <div className="flex items-center gap-1.5">
                    پڕۆژە
                    <ArrowUpDown className="h-3 w-3 opacity-20" />
                  </div>
                </TableHead>
                <TableHead 
                  className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => requestSort('testName')}
                >
                  <div className="flex items-center gap-1.5">
                    جۆرێ تێستی
                    <ArrowUpDown className="h-3 w-3 opacity-20" />
                  </div>
                </TableHead>
                <TableHead 
                  className="hidden sm:table-cell text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => requestSort('receivedDate')}
                >
                  <div className="flex items-center gap-1.5">
                    ڕێکەفت
                    <ArrowUpDown className="h-3 w-3 opacity-20" />
                  </div>
                </TableHead>
                <TableHead className="hidden sm:table-cell text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">بهایێ گشتی</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">بارودۆخ</TableHead>
                <TableHead className="text-center text-[10px] font-black h-10 w-28 text-muted-foreground/40">ڕاپۆرت (PDF)</TableHead>
                <TableHead className="text-center text-[10px] font-black h-10 pl-6 w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10">
                    {Array.from({ length: 10 }).map((_, j) => (
                      <TableCell key={j} className={cn("h-12", j === 0 ? "hidden md:table-cell" : (j === 5 || j === 6) ? "hidden sm:table-cell" : "")}><div className="h-2 w-16 bg-muted rounded-full"></div></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : sortedRecords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={15} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20 italic">
                      <Archive className="h-10 w-10 text-muted-foreground" />
                      <p className="text-[10px] font-bold uppercase tracking-wider">چ داتایێن ئەرشیفکری نەهاتینە دیتن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                currentRecords.map((item, index) => {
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
                      <TableCell className="hidden md:table-cell font-bold text-muted-foreground/20 text-[10px] pr-6 tabular-nums">
                        {serialNumber}
                      </TableCell>
                      
                      <TableCell className="h-10 py-0.5">
                        <div className="flex flex-col leading-tight">
                          <span className="font-semibold text-foreground text-[13px] tracking-tight">
                            {isZakhoBranch(item.branchCode) ? (
                              <>
                                {item.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> ZA <span className="mx-1 opacity-20 text-[10px]">-</span> {item.receivedDate?.split('-')[0]}
                              </>
                            ) : (
                              <>
                                {item.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> {item.branchCode || '---'} <span className="mx-1 opacity-20 text-[10px]">-</span> {item.receivedDate?.split('-')[0]}
                              </>
                            )}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell dir="rtl">
                        <div className="flex justify-start">
                          <span className="text-[12px] font-black text-emerald-600 dark:text-emerald-450">هاتیەدان</span>
                        </div>
                      </TableCell>
                      
                      <TableCell>
                        <span className="font-bold text-[12px] text-foreground leading-tight">
                          {item.companyName}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-[11px] font-medium text-muted-foreground/70 truncate block max-w-[200px]">
                          {item.projectName}
                        </span>
                      </TableCell>

                      <TableCell>
                        <span className="font-bold text-[11px] text-foreground/80">{item.testName}</span>
                      </TableCell>

                      <TableCell className="hidden sm:table-cell">
                        <span className="text-muted-foreground/60 font-bold tabular-nums text-[9px]">
                          {item.receivedDate || '---'}
                        </span>
                      </TableCell>

                      <TableCell className="hidden sm:table-cell text-right">
                        <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                          {item.price.toLocaleString()} <span className="text-[10px] text-muted-foreground/40 mr-0.5 font-normal">د.ع</span>
                        </span>
                      </TableCell>

                      <TableCell>
                        <span className="text-[12px] font-bold text-emerald-600 dark:text-emerald-450">ئەرشیف</span>
                      </TableCell>

                      <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-center gap-1.5">
                          {item.report?.pdfUrl ? (
                            <>
                              <Button
                                variant="ghost" 
                                size="sm"
                                className="h-8 px-2.5 rounded-lg text-xs font-black text-primary hover:bg-primary/15 cursor-pointer flex items-center gap-1 border border-primary/20 bg-primary/5"
                                onClick={() => downloadReportFile(item.report.pdfUrl, item.labCode)}
                                title="تەماشاکرنا ڕاپۆرتێ"
                              >
                                <Download className="h-3.5 w-3.5 shrink-0" />
                                <span>تەماشاکرن</span>
                              </Button>
                              <Button
                                variant="ghost" 
                                size="sm"
                                className="h-8 px-2.5 rounded-lg text-xs font-black text-amber-600 hover:bg-amber-500/15 cursor-pointer flex items-center gap-1 border border-amber-500/20 bg-amber-50/50 dark:bg-amber-950/20"
                                onClick={() => handleOpenAddPdfDialog(item)}
                                title="دەستکاری کرنا ڕاپۆرتێ"
                              >
                                <Pencil className="h-3.5 w-3.5 shrink-0" />
                                <span>دەستکاریکرن</span>
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost" 
                              size="sm"
                              className="h-8 w-8 p-0 rounded-lg text-xs font-black text-emerald-600 hover:bg-emerald-500/15 hover:text-emerald-700 cursor-pointer flex items-center justify-center border border-emerald-500/20"
                              onClick={() => handleOpenAddPdfDialog(item)}
                              title="زێدەکرنا ڕاپۆرتێ"
                            >
                              <Plus className="h-4 w-4 shrink-0" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      
                      <TableCell className="pl-6 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          {/* دیتنا هویرکاریا ژێبر */}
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
              <span className="text-slate-700 dark:text-slate-300">{sortedRecords.length}</span> نمونە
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

      <SampleDetailsDialog 
        sample={selectedSampleForDetails} 
        isOpen={isDetailsOpen} 
        onOpenChange={setIsDetailsOpen} 
      />

      {/* PDF Upload/Edit Dialog */}
      {isPdfDialogOpen && pdfUploadSample && (
        <Dialog open={isPdfDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsPdfDialogOpen(false);
            setPdfUploadSample(null);
          }
        }}>
          <DialogContent showCloseButton={false} className="sm:max-w-xl p-0 overflow-hidden rounded-2xl border border-border bg-background shadow-lg" dir="rtl">
            <div className="p-8 border-b border-border bg-muted/30 flex items-center gap-3">
              <div className="h-10 w-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shadow-inner shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <DialogTitle className="text-xl font-bold">
                ڕاپۆرتا PDF (کۆدێ: {pdfUploadSample.labCode})
              </DialogTitle>
            </div>

            <div className="p-8 space-y-6 text-right overflow-y-auto max-h-[80vh] no-scrollbar">
              <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-4">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                  <FileCheck className="h-5 w-5" />
                </div>
                <div className="space-y-1 text-right flex-1 leading-tight">
                  <p className="text-sm font-bold text-foreground">{pdfUploadSample.companyName}</p>
                  <p className="text-xs text-muted-foreground/70">{pdfUploadSample.projectName} • {pdfUploadSample.testName}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl w-full border border-slate-200/50 dark:border-slate-700/50">
                  <button
                    type="button"
                    onClick={() => setPdfMode('file')}
                    className={cn(
                      "flex-1 text-center py-2 text-[11px] font-black rounded-lg transition-all cursor-pointer",
                      pdfMode === 'file' 
                        ? "bg-white dark:bg-slate-900 text-primary shadow-sm border border-slate-200/30 dark:border-slate-800/30" 
                        : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                    )}
                  >
                    بارکرنا فایلێ لۆکاڵی (Local Upload)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfMode('url')}
                    className={cn(
                      "flex-1 text-center py-2 text-[11px] font-black rounded-lg transition-all cursor-pointer",
                      pdfMode === 'url' 
                        ? "bg-white dark:bg-slate-900 text-primary shadow-sm border border-slate-200/30 dark:border-slate-800/30" 
                        : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                    )}
                  >
                    لینکێ سەر هێڵ (Online URL)
                  </button>
                </div>
                
                <div className="grid grid-cols-1 gap-4">
                  {pdfMode === 'file' ? (
                    <>
                      {/* File Upload Drop Area with Drag & Drop events support */}
                      <label 
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file) {
                            if (file.type !== 'application/pdf') {
                              setPdfFileError('تکایە تەنها فایلا PDF باربکە!');
                              return;
                            }
                            if (file.size > 1536000) { // 1.5MB limit
                              setPdfFileError('قەبارێ ڕاپۆرتێ زۆرە، تکایە فایلەکا کێمتر ژ 1.5MB هەلبژێرە!');
                              return;
                            }
                            setPdfFileError(null);
                            setSelectedFileName(file.name);
                            
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setPdfUrlInput(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                        className={cn(
                          "border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group relative overflow-hidden",
                          isDragging 
                            ? "border-primary bg-primary/5 scale-[1.02] shadow-inner" 
                            : "border-border hover:border-primary/50 dark:hover:border-primary/30 bg-muted/20 hover:bg-primary/[0.02]"
                        )}
                      >
                        <input 
                          type="file" 
                          accept=".pdf" 
                          className="hidden" 
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              if (file.type !== 'application/pdf') {
                                setPdfFileError('تکایە تەنها فایلا PDF باربکە!');
                                return;
                              }
                              if (file.size > 1536000) { // 1.5MB limit
                                setPdfFileError('قەبارێ ڕاپۆرتێ زۆرە، تکایە فایلەکا کێمتر ژ 1.5MB هەلبژێرە!');
                                return;
                              }
                              setPdfFileError(null);
                              setSelectedFileName(file.name);
                              
                              const reader = new FileReader();
                              reader.onloadend = () => {
                                setPdfUrlInput(reader.result as string);
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                        <div className="h-10 w-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                          <UploadCloud className="h-5 w-5" />
                        </div>
                        <div className="text-center">
                          <p className="text-xs font-bold text-foreground">فایلا سکەنکەری PDF باربکە</p>
                          <p className="text-[10px] text-muted-foreground/60 mt-1">بکێشه لێرە یان کلیک بکە بۆ هەلبژاردنێ (ماکسیمم 1.5 MB)</p>
                        </div>
                      </label>

                      {/* Show preview info if PDF/image is loaded */}
                      {pdfUrlInput && pdfUrlInput.startsWith('data:') && (
                        <div className="p-4 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-primary/20 text-primary flex items-center justify-center">
                              <CheckCircle2 className="h-5 w-5" />
                            </div>
                            <div className="text-right flex-1 min-w-0">
                              <p className="text-xs font-bold text-foreground">ڕابۆرت ب سەرکەفتن هاتە ئامادەکرن</p>
                              <p className="text-[10px] text-muted-foreground font-mono max-w-[280px] truncate">
                                {selectedFileName || 'داتایا فایلا بارکری (Local File)'}
                              </p>
                            </div>
                          </div>
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="sm" 
                            className="h-8 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer text-xs font-bold"
                            onClick={() => {
                              setSelectedFileName(null);
                              setPdfUrlInput('');
                              setPdfFileError(null);
                            }}
                          >
                            ژێبرن
                          </Button>
                        </div>
                      )}
                    </>
                  ) : (
                    /* Alternative URL Input Option */
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-muted-foreground mr-1">لینکێ ڕاپۆرتێ (URL)</Label>
                      <div className="relative group">
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                          <Download className="h-4 w-4 text-muted-foreground/45 group-focus-within:text-primary transition-colors pointer-events-none" />
                        </div>
                        <Input 
                          placeholder="لینکێ لێرە بنڤیسە..." 
                          value={pdfUrlInput.startsWith('data:') ? '' : pdfUrlInput}
                          onChange={(e) => {
                            setPdfUrlInput(e.target.value);
                            if (!e.target.value.trim()) {
                              setSelectedFileName(null);
                            } else {
                              setSelectedFileName('ئادرێسێ دەرەکی (External URL)');
                            }
                          }}
                          className="h-10 pr-10 rounded-xl border-border bg-background text-right text-sm font-mono font-medium"
                        />
                      </div>
                    </div>
                  )}

                  {pdfFileError && (
                    <p className="text-[11px] font-black text-rose-500 mt-1 mr-1 flex items-center gap-1.5 justify-start animate-bounce">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{pdfFileError}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground mr-1">تێبینی</Label>
                <Input 
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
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
                  setIsPdfDialogOpen(false);
                  setPdfUploadSample(null);
                }} 
                className="rounded-xl h-10 px-6 font-bold text-sm shrink-0"
              >
                پاشکێشان
              </Button>
              <Button 
                disabled={isSavingPdf || !pdfUrlInput.trim()}
                onClick={handleSavePdf} 
                className="rounded-xl h-10 px-8 font-bold bg-primary text-white shadow-sm hover:opacity-90 transition-all text-sm flex-1 md:flex-initial disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSavingPdf ? (
                  <div className="flex items-center gap-2 justify-center">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>یێ دهێتە پاراستن...</span>
                  </div>
                ) : (
                  <span>تۆمارکرنا ڕاپۆرتێ</span>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
