import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType, logout } from '../../lib/firebase';
import { collection, onSnapshot, query, where, orderBy } from 'firebase/firestore';
import { Card } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../../components/ui/dialog";
import { 
  Building2, 
  Search, 
  Eye, 
  FileText, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  TrendingUp, 
  DollarSign, 
  Wallet,
  X,
  FileDown,
  LogOut,
  ShieldCheck,
  LayoutGrid,
  ExternalLink,
  ShieldAlert,
  FlaskConical
} from 'lucide-react';
import { SampleDetailsDialog } from './sample-details-dialog';
import { PaginationControl } from '../../../components/ui/pagination-control';
import { motion, AnimatePresence } from 'motion/react';
import { cn, downloadReportFile, isZakhoBranch } from '@/lib/utils';
import { ThemeToggle } from '../theme-toggle';

interface Sample {
  id: string;
  labCode: string;
  branchCode?: string;
  companyId?: string;
  companyName: string;
  projectName?: string;
  testName?: string;
  departmentName?: string;
  status: 'pending' | 'completed' | 'in-progress';
  castingDate?: string;
  receivedDate?: string;
  workerName?: string;
  isPaid?: boolean;
  notReachedAccounting?: boolean;
  testCount?: number;
  report?: {
    pdfUrl?: string;
    createdAt?: any;
  };
}

const formatReportDate = (createdAt: any) => {
  if (!createdAt) return '---';
  try {
    let date: Date;
    if (createdAt?.toDate) {
      date = createdAt.toDate();
    } else if (createdAt?.seconds) {
      date = new Date(createdAt.seconds * 1000);
    } else {
      date = new Date(createdAt);
    }
    if (isNaN(date.getTime())) return '---';
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd}`;
  } catch (error) {
    return '---';
  }
};

interface CompanyPortalViewProps {
  currentUserProfile: any;
  onBack?: () => void;
}

export function CompanyPortalView({ currentUserProfile, onBack }: CompanyPortalViewProps) {
  const [rawSamples, setRawSamples] = useState<Sample[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Selected sample for detail dialog
  const [selectedSample, setSelectedSample] = useState<Sample | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // PDF Preview State
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewLabCode, setPreviewLabCode] = useState<string>('');

  const companyName = currentUserProfile?.companyName || '';
  const companyId = currentUserProfile?.companyId || '';

  useEffect(() => {
    if (!companyName && !companyId) {
      setLoading(false);
      return;
    }

    let unsubId: (() => void) | null = null;
    let unsubName: (() => void) | null = null;
    let unsubGeneral: (() => void) | null = null;

    if (currentUserProfile?.role === 'company') {
      let samplesId: Sample[] = [];
      let samplesName: Sample[] = [];

      const updateMergedSamples = (fromId: Sample[], fromName: Sample[]) => {
        const seen = new Set<string>();
        const merged: Sample[] = [];

        // Add ID matches
        fromId.forEach(s => {
          if (!seen.has(s.id)) {
            seen.add(s.id);
            merged.push(s);
          }
        });

        // Add Name matches
        fromName.forEach(s => {
          if (!seen.has(s.id)) {
            seen.add(s.id);
            merged.push(s);
          }
        });

        // Sort descending by receivedDate
        merged.sort((a, b) => {
          const dateA = a.receivedDate || '';
          const dateB = b.receivedDate || '';
          return dateB.localeCompare(dateA);
        });

        // Extra dynamic safety filter in-memory is not strictly necessary, but good
        setRawSamples(merged);
        setLoading(false);
      };

      if (companyId) {
        const qId = query(
          collection(db, 'samples'),
          where('companyId', '==', companyId)
        );
        unsubId = onSnapshot(qId, (snapshot) => {
          samplesId = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Sample[];
          updateMergedSamples(samplesId, samplesName);
        }, (error) => {
          console.error("Error fetching company samples by ID:", error);
          handleFirestoreError(error, OperationType.LIST, 'samples');
          setLoading(false);
        });
      }

      if (companyName) {
        const qName = query(
          collection(db, 'samples'),
          where('companyName', '==', companyName)
        );
        unsubName = onSnapshot(qName, (snapshot) => {
          samplesName = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Sample[];
          updateMergedSamples(samplesId, samplesName);
        }, (error) => {
          console.error("Error fetching company samples by Name:", error);
          handleFirestoreError(error, OperationType.LIST, 'samples');
          setLoading(false);
        });
      }

      if (!companyId && !companyName) {
        setLoading(false);
      }
    } else {
      const q = query(
        collection(db, 'samples'),
        orderBy('receivedDate', 'desc')
      );
      unsubGeneral = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Sample[];
        setRawSamples(list);
        setLoading(false);
      }, (error) => {
        console.error("Error fetching all samples:", error);
        handleFirestoreError(error, OperationType.LIST, 'samples');
        setLoading(false);
      });
    }

    const unsubscribePayments = onSnapshot(collection(db, 'payments'), (snapshot) => {
      setPayments(snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })));
    }, (error) => {
      console.error("Error fetching company payments:", error);
      handleFirestoreError(error, OperationType.LIST, 'payments');
    });

    return () => {
      if (unsubId) unsubId();
      if (unsubName) unsubName();
      if (unsubGeneral) unsubGeneral();
      unsubscribePayments();
    };
  }, [companyId, companyName, currentUserProfile?.role]);

  // Merge payments with rawSamples
  const allSamples = React.useMemo(() => {
    return rawSamples.map(s => {
      const payment = payments.find(p => p.labCode === s.labCode);
      const isPaid = payment?.status === 'paid';
      return {
        ...s,
        isPaid
      };
    });
  }, [rawSamples, payments]);

  const isProfileActive = currentUserProfile?.companyStatus === 'active';

  // Show all matching company samples in the portal (no active restriction filters out pending/unpaid)
  const samples = React.useMemo(() => {
    return allSamples;
  }, [allSamples]);

  // Calculations for stats
  const stats = React.useMemo(() => {
    const targetSamples = samples;
    const total = targetSamples.length;
    const completed = targetSamples.filter(s => s.status === 'completed').length;
    const pending = targetSamples.filter(s => s.status !== 'completed').length;
    const totalTests = targetSamples.reduce((sum, s) => sum + Number(s.testCount || 1), 0);
    
    // Check if there are unpaid invoices
    const unpaidCount = targetSamples.filter(s => !s.isPaid && !s.notReachedAccounting).length;

    const getSamplePrice = (s: any) => {
      const payment = payments.find(p => p.labCode === s.labCode);
      if (payment && payment.amount) {
        return Number(payment.amount);
      }
      const priceStr = String(s.price || '0');
      return parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
    };

    const paidSum = targetSamples.filter(s => s.isPaid).reduce((sum, s) => sum + getSamplePrice(s), 0);
    const unpaidSum = targetSamples.filter(s => !s.isPaid && !s.notReachedAccounting).reduce((sum, s) => sum + getSamplePrice(s), 0);
    
    return {
      total,
      completed,
      pending,
      totalTests,
      unpaidCount,
      paidSum,
      unpaidSum
    };
  }, [samples, payments]);

  // Filter list matching search term
  const filteredSamples = samples.filter(sample => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;

    return (
      (sample.labCode || '').toLowerCase().includes(term) ||
      (sample.testName || '').toLowerCase().includes(term) ||
      (sample.projectName || '').toLowerCase().includes(term) ||
      (sample.receivedDate || '').toLowerCase().includes(term)
    );
  });

  // Pagination
  const totalPages = Math.ceil(filteredSamples.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentSamples = filteredSamples.slice(startIndex, startIndex + itemsPerPage);

  // Safe PDF URL generator
  const getSafePdfUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return url;
  };

  return (
    <div className="w-full min-h-screen bg-[#f8fafc] dark:bg-slate-950 flex flex-col transition-colors duration-300" dir="rtl">
      {/* Premium Full-Screen Portal Header */}
      <header className="h-20 shrink-0 border-b border-slate-200/60 dark:border-slate-800/85 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 px-6 md:px-12 flex items-center justify-between shadow-[0_1px_4px_rgba(0,0,0,0.015)]">
        {/* Right side: Brand & Logo */}
        <div className="flex items-center gap-4">
          <div className="h-11 w-11 select-none flex items-center justify-center shrink-0 overflow-hidden rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
            <img 
              src={currentUserProfile?.logoUrl || "/images/logo26.png"} 
              className="h-full w-full object-contain dark:brightness-110" 
              alt="Logo" 
              referrerPolicy="no-referrer" 
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/images/logo-1.png';
              }}
            />
          </div>
          <div className="text-right">
            <div className="flex items-center gap-2">
              <h1 className="text-base md:text-lg font-black text-slate-900 dark:text-white tracking-tight">بەشێ کۆمپانییان</h1>
              <span className={cn(
                "h-2 w-2 rounded-full animate-pulse",
                isProfileActive ? "bg-emerald-500" : "bg-rose-500"
              )} />
            </div>
            <p className="text-[10px] md:text-xs font-semibold text-muted-foreground leading-tight">رێڤەبەریا تاقیگەها بیناسازی زاخۆ</p>
          </div>
        </div>

        {/* Center: Dynamic Clock indicator */}
        <div className="hidden lg:flex items-center gap-2.5 px-4 py-1.5 bg-slate-100/60 dark:bg-slate-800/40 rounded-full border border-slate-200/10 text-xs font-bold font-mono text-muted-foreground/80">
          <Clock className="w-4 h-4 text-primary" />
          <span>{new Date().toLocaleDateString('ku-IQ')}</span>
        </div>

        {/* Left side: Profile Info, Theme, and Logout */}
        <div className="flex items-center gap-3 md:gap-5">
          {/* Company Badge info */}
          <div className="flex items-center gap-3 pl-3 md:border-l border-slate-200/50 dark:border-slate-800/60">
            <div className="hidden md:flex flex-col text-right">
              <span className="text-[12px] font-black text-slate-800 dark:text-slate-100 leading-none mb-1">{companyName || 'خۆدانکار'}</span>
              <span className="text-[9px] font-black text-emerald-600 bg-emerald-500/10 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-md uppercase tracking-wider leading-none">
                کۆمپانیا چالاك
              </span>
            </div>
            <div className="h-9 w-9 rounded-full overflow-hidden bg-primary text-white text-xs font-black flex items-center justify-center border border-border/80 shadow-md uppercase shrink-0">
              {currentUserProfile?.logoUrl ? (
                <img src={currentUserProfile.logoUrl} className="h-full w-full object-cover" alt="" />
              ) : (
                companyName ? companyName.charAt(0) : 'C'
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Inline Theme Switcher */}
            <ThemeToggle />

            {/* Back Button for impersonation/entering as company */}
            {onBack ? (
              <Button 
                variant="outline" 
                size="sm"
                onClick={onBack}
                className="h-10 px-3.5 rounded-xl text-xs font-black text-primary border-primary/20 hover:bg-primary/5 transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-95 animate-pulse"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>زڤرین بۆ سەرەکی</span>
              </Button>
            ) : (
              /* Premium Logout Trigger */
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => logout()}
                className="h-10 px-3.5 rounded-xl text-xs font-black text-rose-600 border-rose-200 dark:border-rose-950 hover:bg-rose-50 dark:hover:bg-rose-950/20 hover:text-rose-600 transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-95"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">دەرکەفتن (Logout)</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Spacious Viewport Container */}
      <div className="flex-1 px-6 md:px-12 py-6 space-y-5 flex flex-col w-full max-w-full">
        
        {/* Welcome Section */}
        <div className="space-y-1.5 text-right bg-gradient-to-l from-primary/5 via-transparent to-transparent p-6 rounded-2xl border border-primary/5">
          <p className="text-xl md:text-2xl font-black text-slate-900 dark:text-white leading-relaxed">
            بخێرهاتی بۆ هۆبا كومپانییان، <span className="text-primary">{companyName || 'کۆمپانیا'}</span>
          </p>
          <p className="text-xs md:text-sm text-muted-foreground font-medium leading-relaxed max-w-3xl">
            ل ڤێرە تو دشێی کارێن مێژوویی، ئەنجام، و ڕاپۆرتێن فەرمی یێن تاقیکردنەوا کەرەستێن ئاڤاهیا ب شێوازێ دیجیتال ب دروستی یێن گەهاندینە تاقیگەها زاخۆ بگەڕی و دابگری.
          </p>
        </div>

        {/* Operational Grid Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 w-full">
          {/* Total stats */}
          <Card className="p-3 flex items-center justify-between border-slate-200/40 dark:border-slate-800/50 shadow-[0_1px_2px_rgba(0,0,0,0.01)] rounded-xl relative overflow-hidden group bg-white dark:bg-slate-900/40 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-300">
            <div className="space-y-0.5 text-right">
              <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-wider block">کۆى گشتی نمونان</span>
              <span className="text-lg md:text-xl font-black text-slate-800 dark:text-slate-100 block tabular-nums">{loading ? '...' : stats.total}</span>
            </div>
            <div className="h-8.5 w-8.5 rounded-lg bg-indigo-500/5 dark:bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/10 shrink-0">
              <FileText className="h-4 w-4" />
            </div>
          </Card>

          {/* Test Count stats */}
          <Card className="p-3 flex items-center justify-between border-slate-200/40 dark:border-slate-800/50 shadow-[0_1px_2px_rgba(0,0,0,0.01)] rounded-xl relative overflow-hidden group bg-white dark:bg-slate-900/40 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-300">
            <div className="space-y-0.5 text-right">
              <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-wider block">هژمارا تێستا</span>
              <span className="text-lg md:text-xl font-black text-cyan-600 dark:text-cyan-400 block tabular-nums">{loading ? '...' : stats.totalTests}</span>
            </div>
            <div className="h-8.5 w-8.5 rounded-lg bg-cyan-500/5 dark:bg-cyan-500/10 text-cyan-500 dark:text-cyan-400 flex items-center justify-center border border-cyan-500/10 shrink-0">
              <FlaskConical className="h-4 w-4" />
            </div>
          </Card>

          {/* Ready stats */}
          <Card className="p-3 flex items-center justify-between border-slate-200/40 dark:border-slate-800/50 shadow-[0_1px_2px_rgba(0,0,0,0.01)] rounded-xl relative overflow-hidden group bg-white dark:bg-slate-900/40 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-300">
            <div className="space-y-0.5 text-right">
              <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-wider block">ڕاپۆرتێن ئامادەکری</span>
              <span className="text-lg md:text-xl font-black text-emerald-600 dark:text-emerald-400 block tabular-nums">{loading ? '...' : stats.completed}</span>
            </div>
            <div className="h-8.5 w-8.5 rounded-lg bg-emerald-500/5 dark:bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/10 shrink-0">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </Card>

          {/* Working stats */}
          <Card className="p-3 flex items-center justify-between border-slate-200/40 dark:border-slate-800/50 shadow-[0_1px_2px_rgba(0,0,0,0.01)] rounded-xl relative overflow-hidden group bg-white dark:bg-slate-900/40 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-300">
            <div className="space-y-0.5 text-right">
              <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-wider block">نمونە د کاردانە</span>
              <span className="text-lg md:text-xl font-black text-amber-500 dark:text-amber-400 block tabular-nums">{loading ? '...' : stats.pending}</span>
            </div>
            <div className="h-8.5 w-8.5 rounded-lg bg-amber-500/5 dark:bg-amber-500/10 text-amber-500 dark:text-amber-400 flex items-center justify-center border border-amber-500/10 shrink-0">
              <Clock className="h-4 w-4 animate-spin-slow" />
            </div>
          </Card>

          {/* Paid Money stats */}
          <Card className="p-3 flex items-center justify-between border-slate-200/40 dark:border-slate-800/50 shadow-[0_1px_2px_rgba(0,0,0,0.01)] rounded-xl relative overflow-hidden group bg-white dark:bg-slate-900/40 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-300">
            <div className="space-y-0.5 text-right">
              <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-wider block">پارێ هاتیەدان</span>
              <span className="text-sm md:text-base font-black text-emerald-600 dark:text-emerald-400 block tabular-nums">
                {loading ? '...' : `${stats.paidSum.toLocaleString()} د.ع`}
              </span>
            </div>
            <div className="h-8.5 w-8.5 rounded-lg bg-emerald-500/5 dark:bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/10 shrink-0">
              <DollarSign className="h-4 w-4" />
            </div>
          </Card>

          {/* Unpaid Money stats */}
          <Card className="p-3 flex items-center justify-between border-slate-200/40 dark:border-slate-800/50 shadow-[0_1px_2px_rgba(0,0,0,0.01)] rounded-xl relative overflow-hidden group bg-white dark:bg-slate-900/40 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-300">
            <div className="space-y-0.5 text-right">
              <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-wider block">پارێت نەهاتینە دان</span>
              <span className="text-sm md:text-base font-black text-rose-500 dark:text-rose-400 block tabular-nums">
                {loading ? '...' : `${stats.unpaidSum.toLocaleString()} د.ع`}
              </span>
            </div>
            <div className="h-8.5 w-8.5 rounded-lg bg-rose-500/5 dark:bg-rose-500/10 text-rose-500 dark:text-rose-400 flex items-center justify-center border border-rose-500/10 shrink-0">
              <Wallet className="h-4 w-4" />
            </div>
          </Card>

          {/* Financial Status */}
          <Card className="p-3 flex items-center justify-between border-slate-200/40 dark:border-slate-800/50 shadow-[0_1px_2px_rgba(0,0,0,0.01)] rounded-xl relative overflow-hidden group bg-white dark:bg-slate-900/40 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-300">
            <div className="space-y-0.5 text-right">
              <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-wider block">بایەخێ دارایی (حسابات)</span>
              {stats.unpaidCount > 0 ? (
                <span className="text-[9px] font-black text-rose-600 bg-rose-500/5 px-1.5 py-0.5 mt-0.5 inline-block rounded-md border border-rose-500/10">
                  {stats.unpaidCount} نەدایى
                </span>
              ) : (
                <span className="text-[9px] font-black text-emerald-600 bg-emerald-500/5 dark:text-emerald-400 px-1.5 py-0.5 mt-0.5 inline-block rounded-md border border-emerald-500/10">
                  هەمی دایی ✓
                </span>
              )}
            </div>
            <div className={cn(
              "h-8.5 w-8.5 rounded-lg flex items-center justify-center border shrink-0",
              stats.unpaidCount > 0 
                ? "bg-rose-500/5 text-rose-500 border-rose-500/10" 
                : "bg-emerald-500/5 text-emerald-500 border-emerald-500/10"
            )}>
              <Wallet className="h-4 w-4" />
            </div>
          </Card>
        </div>

        {/* Master Data Sheet */}
        <Card className="p-4 md:p-6 space-y-4 border-slate-200/40 dark:border-slate-800/50 rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.02)] bg-white dark:bg-slate-900/40 relative overflow-hidden flex-1 flex flex-col">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 border-b border-slate-100 dark:border-slate-800/40 pb-4">
            <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
              <div className="relative w-full sm:max-w-xs">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/45 pointer-events-none" />
                <Input
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="لێگەڕیان ب کۆد، پشکنین، پڕۆژە..."
                  className="h-9 pr-9 w-full rounded-xl bg-slate-50/50 dark:bg-slate-950/30 border-slate-200/60 dark:border-slate-800/60 text-[11px] text-right focus:border-primary/50 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4.5 h-4.5 text-primary" />
              <h2 className="text-sm font-black text-slate-800 dark:text-white">لیستا نمونە و ئەنجامێن کۆمپانیێ</h2>
            </div>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-slate-100 dark:border-slate-800/40 flex-1 min-h-[300px]">
            <Table>
              <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 font-black">
                <TableRow className="hover:bg-transparent border-b border-slate-100 dark:border-slate-800/40">
                  <TableHead className="text-right text-[10px] font-black uppercase text-muted-foreground/50 w-14 pr-6 py-2.5">#</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase text-muted-foreground/50 py-2.5">کۆدێ تاقیگەهێ</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase text-muted-foreground/50 py-2.5">پڕۆژە / شوێن</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase text-muted-foreground/50 py-2.5">جۆرێ پشکنینێ</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase text-muted-foreground/50 py-2.5">رێكەفتا وەرگرتنێ</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase text-muted-foreground/50 py-2.5">ڕێکەفتا ڕاپۆرتێ</TableHead>
                  <TableHead className="text-center text-[10px] font-black uppercase text-muted-foreground/50 py-2.5 min-w-[170px] w-[170px] pl-16">قۆناغێن پشکنینێ</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase text-muted-foreground/50 py-2.5 pr-24">بارودۆخێ دارایى</TableHead>
                  <TableHead className="text-center text-[10px] font-black uppercase text-muted-foreground/50 w-28 pl-6 py-2.5">کردار</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i} className="animate-pulse border-none h-11">
                      {Array.from({ length: 9 }).map((_, j) => (
                        <TableCell key={j} className="h-10 py-1.5">
                          <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded-full w-14 mx-auto" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : currentSamples.length === 0 ? (
                  <TableRow>
                     <TableCell colSpan={9} className="h-44 text-center text-slate-400 font-bold text-xs">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <ShieldAlert className="w-8 h-8 text-muted-foreground/45" />
                        <p>هیچ ئەنجامەک نەهاتە دیتن بۆ ڤێ لێگەڕیانێ</p>
                      </div>
                     </TableCell>
                  </TableRow>
                ) : currentSamples.map((sample, index) => {
                  const serialNum = startIndex + index + 1;
                  return (
                    <TableRow 
                      key={sample.id} 
                      className={cn(
                        "transition-all border-border/10 h-12",
                        sample.report?.pdfUrl 
                          ? "cursor-pointer bg-emerald-500/[0.015] dark:bg-emerald-500/[0.015] border-r-2 border-r-emerald-500/70 hover:bg-emerald-500/[0.03] dark:hover:bg-emerald-500/[0.03]" 
                          : "cursor-default hover:bg-transparent opacity-85"
                      )}
                      onClick={() => {
                        if (sample.report?.pdfUrl) {
                          setSelectedSample(sample);
                          setIsDetailsOpen(true);
                        }
                      }}
                    >
                      <TableCell className="font-bold text-muted-foreground/30 text-[10px] pr-6 tabular-nums text-right py-2">
                        {serialNum}
                      </TableCell>
                      <TableCell className="font-extrabold text-foreground text-xs tabular-nums text-right py-2">
                        <div className="flex items-center gap-1 justify-start text-[11px] font-mono font-black tracking-wider text-primary">
                          {isZakhoBranch(sample.branchCode) ? (
                            <>
                              <span>{sample.labCode}</span>
                              <span className="mx-1 opacity-25 text-[10px] text-muted-foreground">-</span>
                              <span>ZA</span>
                              <span className="mx-1 opacity-25 text-[10px] text-muted-foreground">-</span>
                              <span>{sample.receivedDate?.split('-')[0] || '---'}</span>
                            </>
                          ) : (
                            <>
                              <span>{sample.labCode}</span>
                              <span className="mx-1 opacity-25 text-[10px] text-muted-foreground">-</span>
                              <span>{sample.branchCode || '---'}</span>
                              <span className="mx-1 opacity-25 text-[10px] text-muted-foreground">-</span>
                              <span>{sample.receivedDate?.split('-')[0] || '---'}</span>
                            </>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-xs text-foreground/80 max-w-[220px] truncate py-2">
                        {sample.projectName || '---'}
                      </TableCell>
                      <TableCell className="text-right font-black text-xs text-slate-700 dark:text-slate-300 py-2">
                        <span>{sample.testName || '---'}</span>
                      </TableCell>
                      <TableCell className="text-right font-bold text-[10px] text-muted-foreground/60 tabular-nums py-2">
                        {sample.receivedDate || '---'}
                      </TableCell>
                      <TableCell className="text-right font-bold text-[10px] text-muted-foreground/60 tabular-nums py-2">
                        {formatReportDate(sample.report?.createdAt)}
                      </TableCell>
                      <TableCell className="min-w-[170px] w-[170px] py-2 text-center pl-16">
                        {(() => {
                          const payment = payments.find(p => p.labCode === sample.labCode);
                          const isPaid = payment?.status === 'paid';
                          const isCompleted = sample.status === 'completed';

                          // Stage definitions
                          const isReceivedDone = true;
                          const isResultActive = sample.status === 'pending' || sample.status === 'processing';
                          const isResultDone = isCompleted;
                          const isAccountingActive = isCompleted && !isPaid;
                          const isAccountingDone = isCompleted && isPaid;
                          const isArchiveDone = isCompleted && isPaid;

                          return (
                            <div className="relative flex items-center justify-between w-full max-w-[170px] select-none mx-auto h-8 px-2" onClick={(e) => e.stopPropagation()}>
                              {/* Connector line background */}
                              <div className="absolute top-[5px] left-2 right-2 h-1 bg-slate-100 dark:bg-slate-800 rounded-full leading-none">
                                {/* Completed progress fill */}
                                <div 
                                  className="absolute top-0 right-0 h-full rounded-full transition-all duration-300 bg-emerald-500"
                                  style={{
                                    width: isArchiveDone ? '100%' :
                                           isAccountingActive ? '66%' :
                                           isResultDone ? '66%' :
                                           isResultActive ? '33%' : '0%'
                                  }}
                                />
                              </div>

                              {/* Step 1: Received */}
                              <div className="flex flex-col items-center w-0 overflow-visible relative z-10">
                                <div 
                                  className="h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 shadow-[0_0_4px_rgba(16,185,129,0.4)] cursor-pointer"
                                  title="نمونە هاتە وەرگرتن (Received)"
                                />
                                <span className="text-[8px] font-black text-emerald-600 dark:text-emerald-400 mt-1 whitespace-nowrap text-center">وەرگرتن</span>
                              </div>

                              {/* Step 2: Result */}
                              <div className="flex flex-col items-center w-0 overflow-visible relative z-10">
                                <div 
                                  className={cn(
                                    "h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900 transition-all duration-300 cursor-pointer",
                                    isResultDone ? "bg-emerald-500 shadow-[0_0_4px_rgba(16,185,129,0.4)]" :
                                    sample.status === 'processing' ? "bg-sky-500" :
                                    sample.status === 'pending' ? "bg-amber-500" :
                                    "bg-slate-300 dark:bg-slate-700"
                                  )}
                                  title={
                                    isResultDone ? "ئەنجام هاتە ئامادەکرن" :
                                    sample.status === 'processing' ? "ئەنجام د کاردا نە..." : "ل هیڤیا ئەنجامان"
                                  }
                                />
                                {sample.status === 'processing' && (
                                  <div className="absolute top-0 h-2.5 w-2.5 rounded-full bg-sky-500 border-2 border-white dark:border-slate-900 animate-ping cursor-pointer pointer-events-none" />
                                )}
                                {sample.status === 'pending' && (
                                  <div className="absolute top-0 h-2.5 w-2.5 rounded-full bg-amber-500 border-2 border-white dark:border-slate-900 animate-pulse cursor-pointer pointer-events-none" />
                                )}
                                <span className={cn(
                                  "text-[8px] font-black mt-1 whitespace-nowrap text-center",
                                  isResultDone ? "text-emerald-600 dark:text-emerald-400 font-bold" :
                                  isResultActive ? "text-amber-500 animate-pulse" : "text-muted-foreground/50"
                                )}>ئەنجام</span>
                              </div>

                              {/* Step 3: Accounting */}
                              <div className="flex flex-col items-center w-0 overflow-visible relative z-10">
                                <div 
                                  className={cn(
                                    "h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900 transition-all duration-300 cursor-pointer",
                                    isAccountingDone ? "bg-emerald-500 shadow-[0_0_4px_rgba(16,185,129,0.4)]" :
                                    isAccountingActive ? "bg-amber-500" :
                                    "bg-slate-300 dark:bg-slate-700"
                                  )}
                                  title={isAccountingDone ? "پارە رادەستکریە" : isAccountingActive ? "ل هیڤیا پێدانا پارەی" : "ل هیڤیا قۆناغا ژمێریاریێ"}
                                />
                                {isAccountingActive && (
                                  <div className="absolute top-0 h-2.5 w-2.5 rounded-full bg-amber-500 border-2 border-white dark:border-slate-900 animate-pulse cursor-pointer pointer-events-none" />
                                )}
                                <span className={cn(
                                  "text-[8px] font-black mt-1 whitespace-nowrap text-center",
                                  isAccountingDone ? "text-emerald-600 dark:text-emerald-400 font-bold" :
                                  isAccountingActive ? "text-amber-500 animate-pulse" : "text-muted-foreground/50"
                                )}>ژمێریاری</span>
                              </div>

                              {/* Step 4: Archive */}
                              <div className="flex flex-col items-center w-0 overflow-visible relative z-10">
                                <div 
                                  className={cn(
                                    "h-2.5 w-2.5 rounded-full border-2 border-white dark:border-slate-900 transition-all duration-300 cursor-pointer",
                                    isArchiveDone ? "bg-emerald-500 shadow-[0_0_4px_rgba(16,185,129,0.4)]" : "bg-slate-300 dark:bg-slate-700"
                                  )}
                                  title={isArchiveDone ? "هاتیە ئەرشیفکرن" : "ل هیڤیا ئەرشیفکرنێ"}
                                />
                                <span className={cn(
                                  "text-[8px] font-black mt-1 whitespace-nowrap text-center",
                                  isArchiveDone ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-muted-foreground/50"
                                )}>ئەرشیف</span>
                              </div>
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="text-right py-2 pr-24">
                        {sample.isPaid ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                             <span className="h-1 w-1 rounded-full bg-emerald-500" />
                            هاتیەدان
                          </span>
                        ) : sample.notReachedAccounting ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-600">
                             <span className="h-1 w-1 rounded-full bg-amber-500" />
                            د بێژنەدا
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black text-rose-500">
                             <span className="h-1 w-1 rounded-full bg-rose-500 animate-pulse" />
                            ل چاڤەرێیا دانی
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center pl-6 py-2" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center">
                          {sample.report?.pdfUrl ? (
                            <Button 
                              variant="default" 
                              size="sm"
                              className="h-8 px-2.5 rounded-lg text-[10px] font-black bg-emerald-600 hover:bg-emerald-700 text-white transition-all flex items-center justify-center gap-1 shadow-md shadow-emerald-500/10 active:scale-95 cursor-pointer shrink-0"
                              onClick={() => {
                                downloadReportFile(sample.report!.pdfUrl!, sample.labCode);
                              }}
                              title="داگرتنا ڕاپۆرتێ"
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              <span>داگرتن</span>
                            </Button>
                          ) : (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              disabled
                              className="h-8 px-2.5 rounded-lg text-[10px] font-black text-muted-foreground/35 bg-slate-150/40 dark:bg-slate-900/40 border border-slate-200/10 shrink-0"
                            >
                              <span>یا ل ژێر کارە</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="pt-2 shrink-0">
              <PaginationControl
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </Card>
      </div>

      {/* PDF View Modal */}
      {previewPdfUrl && (
        <Dialog open={true} onOpenChange={() => setPreviewPdfUrl(null)}>
          <DialogContent className="max-w-5xl h-[88vh] p-0 overflow-hidden bg-background border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col" dir="rtl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/40 bg-slate-50/50 dark:bg-slate-900/20 shrink-0">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <FileText className="h-4.5 w-4.5" />
                </div>
                <div className="flex flex-col text-right">
                  <span className="text-xs font-black text-foreground">ڕاپۆرتا تێستێ تاقیگەهێ</span>
                  <span className="text-[10px] text-muted-foreground font-semibold font-mono">کۆد: {previewLabCode}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a 
                  href={previewPdfUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-bold bg-primary text-white hover:bg-primary/95 transition-all shadow-sm"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>داگرتن</span>
                </a>
                <Button 
                  type="button"
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  onClick={() => setPreviewPdfUrl(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 dark:bg-slate-950 p-2 md:p-4 overflow-hidden relative flex items-center justify-center">
              <object
                data={`${getSafePdfUrl(previewPdfUrl)}#view=FitH&scrollbar=1&toolbar=1&navpanes=1`}
                type="application/pdf"
                className="w-full h-full rounded-2xl border-0 bg-white"
              >
                <iframe 
                  src={`${getSafePdfUrl(previewPdfUrl)}#view=FitH&scrollbar=1&toolbar=1&navpanes=1`} 
                  className="w-full h-full rounded-2xl border-0 bg-white" 
                  title={`Report ${previewLabCode}`}
                  referrerPolicy="no-referrer"
                />
              </object>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Details Dialog Component */}
      <SampleDetailsDialog 
        sample={selectedSample} 
        isOpen={isDetailsOpen} 
        onOpenChange={setIsDetailsOpen} 
      />
    </div>
  );
}
