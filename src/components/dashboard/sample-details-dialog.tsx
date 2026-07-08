import * as React from 'react';
import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogTitle } from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { motion, AnimatePresence } from "motion/react";
import { db } from '../../lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { 
  Beaker, 
  Building2, 
  Construction, 
  Calendar, 
  User, 
  Wallet, 
  History, 
  MapPin, 
  CheckCircle2, 
  X, 
  TrendingUp, 
  ShieldCheck, 
  FileText, 
  Clock, 
  Tag,
  CircleDot,
  Activity,
  AlertTriangle
} from 'lucide-react';
import { cn, downloadReportFile, isZakhoBranch } from '@/lib/utils';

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
}

interface SampleDetailsDialogProps {
  sample: Sample | any | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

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

export function SampleDetailsDialog({ sample, isOpen, onOpenChange }: SampleDetailsDialogProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'results' | 'finance' | 'history'>('info');
  const [payment, setPayment] = useState<any | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!sample || !isOpen) return;

    setLoading(true);
    let unsubPayment = () => {};
    let unsubResult = () => {};

    try {
      const qPays = query(collection(db, 'payments'), where('labCode', '==', sample.labCode));
      unsubPayment = onSnapshot(qPays, (snapshot) => {
        if (!snapshot.empty) {
          setPayment({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
        } else {
          setPayment(null);
        }
      });

      const qRes = query(collection(db, 'results'), where('labCode', '==', sample.labCode));
      unsubResult = onSnapshot(qRes, (snapshot) => {
        if (!snapshot.empty) {
          setResult({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
        } else {
          setResult(null);
        }
        setLoading(false);
      });
    } catch (err) {
      console.error("Error fetching sample details metadata:", err);
      setLoading(false);
    }

    return () => {
      unsubPayment();
      unsubResult();
    };
  }, [sample, isOpen]);

  if (!sample) return null;

  const delayInfo = getSampleDelayInfo(sample);

  const isPaid = payment?.status === 'paid';
  const isCompleted = sample.status === 'completed';
  
  let mainStatusLabel = 'د لێکۆڵینەوەیێ دا'; 
  let mainStatusColor = 'text-sky-600 bg-sky-500/10 border-sky-500/20 dark:bg-sky-500/20 dark:text-sky-400';
  
  if (isCompleted) {
    if (isPaid) {
      mainStatusLabel = 'ئەرشیف کری'; 
      mainStatusColor = 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20 dark:bg-emerald-500/20 dark:text-emerald-400';
    } else {
      mainStatusLabel = 'بەشێ دارایى (ژمێریار)'; 
      mainStatusColor = 'text-amber-600 bg-amber-500/10 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400';
    }
  } else if (sample.status === 'pending') {
    mainStatusLabel = 'ل هیڤیا ئەنجامان'; 
    mainStatusColor = 'text-violet-600 bg-violet-500/10 border-violet-500/20 dark:bg-violet-500/20 dark:text-violet-400';
  }

  const testPrice = parseFloat(sample.price || result?.resultValue || '0') || 0;
  const paidAmount = payment?.amount || 0;
  const remainingDebt = isPaid ? 0 : Math.max(0, testPrice - paidAmount);

  const reportUrl = sample.report?.pdfUrl || result?.pdfUrl || '';
  const qrText = (reportUrl && reportUrl.startsWith('http')) 
    ? reportUrl 
    : `ناسنامەیا نمونا تاقیگەها زاخۆ (Zakho Lab Verification):\n----------------------------------------\nکۆدێ نمونێ (Lab Code): ${sample.labCode}\nخۆدانکار (Company): ${sample.companyName || '---'}\nپڕۆژە (Project): ${sample.projectName || '---'}\nڕێکەفت (Date): ${sample.receivedDate || ''}\nپشکنین (Test): ${sample.testName || '---'}\nرەوشا ڕاپۆرتێ (Status): یا رەسەن و پشتڕاستکرییە (Verified Official Report)`;
  const dynamicQrUrl = sample.report?.qrCode?.replace('size=250x250', 'size=400x400') || `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(qrText)}`;
  const showQr = isCompleted || !!sample.report?.pdfUrl || !!result?.pdfUrl;

  const tabs = [
    { id: 'info', label: 'زانیاریێن گشتی', icon: Beaker },
    { id: 'results', label: 'ئەنجام و پشکنین', icon: TrendingUp },
    { id: 'finance', label: 'بارێ دارایی', icon: Wallet },
    { id: 'history', label: 'مێژوو و بارودۆخ', icon: History },
  ] as const;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="w-full max-w-full sm:max-w-[95vw] md:max-w-6xl h-full sm:h-[90vh] md:h-[82vh] p-0 overflow-hidden rounded-none sm:rounded-[2.5rem] border-none shadow-2xl bg-card flex flex-col" dir="rtl">
        
        {/* Banner with Background Gradient */}
        <div className="relative p-6 md:p-8 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-b border-border/40 shrink-0">

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-2xl bg-primary/10 dark:bg-primary/25 flex items-center justify-center text-primary border border-primary/20 shrink-0">
                <Beaker className="h-7 w-7" />
              </div>
              
              <div className="space-y-1.5 text-right">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-black text-primary/80 bg-primary/5 px-2.5 py-0.5 rounded-md border border-primary/10">
                    {sample.branchName || 'لقێ تاقیگەهێ'}
                  </span>
                  <span className={cn("text-[10px] font-black px-2.5 py-0.5 rounded-full border uppercase tracking-wide", mainStatusColor)}>
                    {mainStatusLabel}
                  </span>
                </div>
                
                <DialogTitle className="text-xl md:text-2xl font-black font-sans text-foreground flex items-center gap-2 flex-row-reverse justify-end">
                  <span className="text-muted-foreground text-sm font-normal">کۆدێ نمونێ:</span>
                  <span className="font-mono text-primary font-black tracking-wider text-2xl md:text-3xl">
                    {isZakhoBranch(sample.branchCode) ? (
                      <span className="flex items-center gap-1.5 flex-row-reverse">
                        <span>{sample.receivedDate?.split('-')[0] || '---'}</span>
                        <span className="opacity-25">-</span>
                        <span>ZA</span>
                        <span className="opacity-25">-</span>
                        <span>{sample.labCode}</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 flex-row-reverse">
                        <span>{sample.receivedDate?.split('-')[0] || '---'}</span>
                        <span className="opacity-25">-</span>
                        <span>{sample.branchCode || '---'}</span>
                        <span className="opacity-25">-</span>
                        <span>{sample.labCode}</span>
                      </span>
                    )}
                  </span>
                </DialogTitle>
              </div>
            </div>

            {/* Quick stats on top */}
            <div className="flex items-center gap-4 self-start md:self-center pr-14 md:pr-0">
              <div className="bg-slate-50 dark:bg-slate-900/40 border border-border/30 rounded-2xl p-3 px-5 text-right min-w-[120px]">
                <span className="text-[9px] font-black text-muted-foreground tracking-wider block">جۆرێ پشکنینێ</span>
                <span className="text-xs font-black text-foreground block truncate">{sample.testName || 'تاقیکردنەوە'}</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-900/40 border border-border/30 rounded-2xl p-3 px-5 text-right min-w-[120px]">
                <span className="text-[9px] font-black text-muted-foreground tracking-wider block">ڕێکەفتا وەرگرتنێ</span>
                <span className="text-xs font-extrabold text-foreground block font-mono">{sample.receivedDate || '---'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Expansive Inner Content Grid */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* Right Side Column: Core Overview (Width 32%) */}
          <div className="w-full md:w-[32%] border-l md:border-l border-border/40 bg-slate-50/50 dark:bg-slate-900/20 p-6 md:p-8 space-y-6 overflow-y-auto no-scrollbar hidden md:block text-right">
            <div>
              <h3 className="text-xs font-black text-muted-foreground/60 uppercase tracking-wider mb-3">پوختەیا کارى</h3>
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground/50 font-bold block">کۆمپانیا خۆدانکار</span>
                  <p className="text-sm font-black text-foreground">{sample.companyName}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground/50 font-bold block">پڕۆژە / شوێن</span>
                  <p className="text-sm font-bold text-foreground leading-relaxed">{sample.projectName || '---'}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground/50 font-bold block">میکسەر / کارکەر</span>
                  <p className="text-sm font-semibold text-muted-foreground">{sample.workerName || 'دیار نەکری'}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-border/30 pt-4 space-y-4">
              <div className="flex justify-between items-center flex-row-reverse">
                <span className="text-xs text-muted-foreground/60 font-bold">رەوشا دارایى</span>
                {isPaid ? (
                  <span className="text-[10px] font-black bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> هاتیە دان
                  </span>
                ) : (
                  <span className="text-[10px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/20 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                    <CircleDot className="w-3 h-3 animate-pulse" /> ماى
                  </span>
                )}
              </div>

              {(result?.pdfUrl || sample.report?.pdfUrl) && (
                <div className="p-4 rounded-2xl bg-emerald-500/[0.03] border border-emerald-500/10 text-right space-y-2">
                  <p className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">ڕاپۆرت ئامادەیە ✓</p>
                  <p className="text-[10px] text-muted-foreground/80 leading-relaxed">تۆ دشێی فایلا پشکنینێن فەرمی ب شێوازێ PDF دۆنلۆد بکەی</p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full h-9 rounded-xl text-[11px] font-black text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/5 hover:text-emerald-500 cursor-pointer"
                    onClick={() => downloadReportFile(result?.pdfUrl || sample.report?.pdfUrl || '', sample.labCode)}
                  >
                    <FileText className="w-3.5 h-3.5 ml-1" /> داگرتنا ڕاپۆرتا فەرمی
                  </Button>
                </div>
              )}


            </div>
          </div>

          {/* Left Side Column: Multi-Tabs Dynamic Container (Width 68%) */}
          <div className="flex-1 flex flex-col overflow-hidden">
            
            {/* Custom Modern Tabs */}
            <div className="flex items-center gap-1.5 px-6 py-3.5 bg-muted/20 border-b border-border/40 overflow-x-auto no-scrollbar shrink-0">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2.5 text-xs font-black rounded-xl transition-all duration-150 relative shrink-0 cursor-pointer active:scale-95",
                      active 
                        ? "text-primary bg-primary/10 border border-primary/15 font-black" 
                        : "text-muted-foreground/70 hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", active ? "text-primary scale-110" : "text-muted-foreground/60")} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Inner Container */}
            <div className="flex-1 p-6 md:p-8 overflow-y-auto no-scrollbar">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-full min-h-[220px] space-y-3">
                  <div className="h-9 w-9 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  <p className="text-xs text-muted-foreground font-medium">پیتڤی یە ب چەند چرکەکێن کێم بۆ گەهاندنا زانیاریان...</p>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  {activeTab === 'info' && (
                    <motion.div
                      key="info"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={showQr ? "grid grid-cols-1 md:grid-cols-3 gap-6 text-right" : "space-y-6 text-right"}
                    >
                      {delayInfo.isOverdue && (
                        <div className="md:col-span-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl p-5 flex items-start gap-4 flex-row-reverse text-right">
                          <div className="p-3 bg-rose-500/10 rounded-xl text-rose-500 shrink-0">
                            <AlertTriangle className="h-6 w-6 animate-pulse" />
                          </div>
                          <div className="space-y-1">
                            <h5 className="font-bold text-sm text-rose-600 dark:text-rose-450">ئەڤ نمونەیە ژ دەمێ خۆ هاتیە پاشخستن (Overdue)</h5>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              ئەڤ تێستە پێدڤى ب چارەسەریا دەستبەجێ یە. تا نوکە {delayInfo.elapsedDays} ڕۆژ ل سەر کارهێنانێ دەرباز بووینە، د کاتەکێ دا دەمێ پێدڤى یێ ستاندارد {delayInfo.allowedDays} ڕۆژن بۆ تەواوکرنێ. تکایە کار لسەر کێشێ بکەن ب زووترین دەم.
                            </p>
                          </div>
                        </div>
                      )}
                      
                      <div className={showQr ? "md:col-span-2 space-y-6" : "space-y-6"}>
                        {/* Responsive Mobile Overview */}
                        <div className="block md:hidden space-y-3 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-border/30 text-right">
                          <h4 className="text-xs font-black text-primary">ڕاوەستاوا کۆمپانیا و کارى</h4>
                          <div className="grid grid-cols-1 gap-2.5 text-xs text-foreground/80 font-bold">
                            <div>
                              <span className="text-[10px] text-muted-foreground block font-medium">کۆمپانیا خۆدانکار</span>
                              <p>{sample.companyName}</p>
                            </div>
                            <div>
                              <span className="text-[10px] text-muted-foreground block font-medium">پڕۆژە / شوێن</span>
                              <p>{sample.projectName || '---'}</p>
                            </div>
                          </div>
                        </div>

                        {/* Info Cards Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl border border-border/50 bg-muted/10">
                            <div className="flex items-center gap-3 flex-row-reverse">
                              <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <MapPin className="h-5 w-5" />
                              </div>
                              <div className="space-y-0.5 text-right flex-1 min-w-0">
                                <p className="text-[10px] text-muted-foreground font-black uppercase tracking-wider">لۆکەیشنێ پشکنینێ</p>
                                <p className="text-sm font-bold text-foreground truncate">{sample.testLocation || 'دیار نینە'}</p>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 rounded-xl border border-border/50 bg-muted/10">
                            <div className="flex items-center gap-3 flex-row-reverse">
                              <div className="h-9 w-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                                <CircleDot className="h-5 w-5" />
                              </div>
                              <div className="space-y-0.5 text-right flex-1 min-w-0">
                                <p className="text-[10px] text-muted-foreground font-black uppercase tracking-wider">ژمارا قالبێن پشکنینێ</p>
                                <p className="text-sm font-bold text-foreground truncate">{sample.testCount || 0} دانە</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Detailed Fields */}
                        <div className="border-t border-border/30 pt-6">
                          <h4 className="text-xs font-black text-foreground/60 tracking-wider uppercase mb-4 text-right">پێزانینێن لۆجیستی و وێستگەهان</h4>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                            <div className="space-y-1 text-right">
                              <p className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 justify-start">
                                <Calendar className="h-3 w-3" /> ڕێکەفتا وەرگرتنێ
                              </p>
                              <p className="text-xs font-mono text-foreground font-black">{sample.receivedDate || '---'}</p>
                            </div>

                            <div className="space-y-1 text-right">
                              <p className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 justify-start">
                                <Calendar className="h-3 w-3" /> ڕێکەفتا کێشانێ / رێژتنێ
                              </p>
                              <p className="text-xs font-mono text-foreground font-black">{sample.castingDate || '---'}</p>
                            </div>

                            <div className="space-y-1 text-right">
                              <p className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 justify-start">
                                <User className="h-3 w-3" /> میکسەر ( خباطه )
                              </p>
                              <p className="text-xs text-foreground font-bold">{sample.workerName || 'دیار نینە'}</p>
                            </div>

                            <div className="space-y-1 text-right">
                              <p className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 justify-start">
                                <User className="h-3 w-3" /> ئەندازیارێ سەرپەرشت
                              </p>
                              <p className="text-xs text-foreground font-bold">{sample.supervisorName || 'دیار نینە'}</p>
                            </div>

                            <div className="space-y-1 text-right">
                              <p className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 justify-start">
                                <Activity className="h-3 w-3" /> جۆرێ پشکنینێ
                              </p>
                              {sample.isRetest ? (
                                <div className="flex flex-col gap-1 items-start">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-600 border border-amber-500/20">
                                    ئیعاده فحص
                                  </span>
                                  {sample.retestLabCode && (
                                    <p className="text-[10px] text-amber-600 dark:text-amber-400 font-bold mt-1">
                                      کۆدێ بەری نوو: <span className="font-mono bg-amber-500/5 px-1.5 py-0.5 rounded border border-amber-500/10">{sample.retestLabCode}</span>
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                  ئاسایی
                                </span>
                              )}
                            </div>

                            {sample.station && (
                              <div className="space-y-1 text-right">
                                <p className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 justify-start">
                                  <Tag className="h-3 w-3" /> ستیشن / وێستگە
                                </p>
                                <p className="text-xs text-foreground font-bold">{sample.station}</p>
                              </div>
                            )}

                            {sample.layer && (
                              <div className="space-y-1 text-right">
                                <p className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 justify-start">
                                  <Tag className="h-3 w-3" /> تەبەقە / پێشێ کار
                                </p>
                                <p className="text-xs text-foreground font-bold">{sample.layer}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* QC Verification QR Code Section on the side */}
                      {showQr && (
                        <div className="md:col-span-1 border-t md:border-t-0 md:border-r border-border/35 pt-6 md:pt-0 md:pr-6 flex flex-col items-center justify-center md:justify-start text-center gap-3">
                          <h4 className="text-xs font-black text-foreground/60 tracking-wider uppercase text-center w-full">کۆدێ پشتڕاستکرنێ QR</h4>
                          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-border/40 shadow-xs flex flex-col items-center gap-2">
                            <img 
                              src={dynamicQrUrl}
                              alt="Verification QR"
                              className="w-40 h-40 md:w-48 md:h-48 object-contain bg-white p-2.5 border border-border/20 rounded-xl"
                              referrerPolicy="no-referrer"
                            />
                            <p className="text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400">ڕاپۆرتا پشکنینێ یا فەرمی هاتیە پشتڕاستکرن</p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {activeTab === 'results' && (
                    <motion.div
                      key="results"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={showQr ? "grid grid-cols-1 md:grid-cols-3 gap-6 text-right" : "space-y-6 text-right"}
                    >
                      <div className={showQr ? "md:col-span-2 space-y-6" : "space-y-6"}>
                        <div className="p-5 rounded-2xl border border-emerald-500/10 bg-emerald-500/[0.02] text-right space-y-2">
                          <div className="flex items-center gap-2 justify-start text-emerald-600 dark:text-emerald-400">
                            <span className="text-xs font-black">بەشێ ئەنجامێن تەکنیکى یێن تاقیگەهێ</span>
                            <Beaker className="h-4.5 w-4.5" />
                          </div>
                          <p className="text-lg font-black text-foreground">{sample.testName || 'تاقیکرنا کەرەستەیان'}</p>
                          <p className="text-xs text-muted-foreground font-semibold">{sample.departmentName || 'ناڤێ بەشی ل تاقیگەهێ'}</p>
                        </div>

                        <div className="p-6 rounded-2xl border border-border bg-muted/10 text-right space-y-4">
                          <h4 className="text-xs font-black text-muted-foreground tracking-wider uppercase border-b border-border/40 pb-3 flex items-center gap-1.5 justify-start">
                            ئەنجامێن تاقیکرنێ و فایلا فەرمی <FileText className="h-4 w-4" />
                          </h4>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <div className="space-y-1">
                              <span className="text-[10px] text-muted-foreground block font-black uppercase">بها یێ کۆنکرێتێ / ئەنجام</span>
                              {result?.resultValue || sample.resultName ? (
                                <span className="text-lg font-black text-primary font-mono bg-primary/5 px-2.5 py-1 rounded-lg border border-primary/10 inline-block">{result?.resultValue || 'تۆمارکری'}</span>
                              ) : (
                                <span className="text-xs text-muted-foreground/50 italic block mt-1">ژ بەشێ تاقیکردنەوە هێژ تەکەز نەکریە</span>
                              )}
                            </div>

                            <div className="space-y-1">
                              <span className="text-[10px] text-muted-foreground block font-black">ناڤێ نووسینا ئەنجامی</span>
                              {result?.resultName || sample.resultName ? (
                                <span className="text-xs font-bold text-foreground font-mono truncate block max-w-full" title={result?.resultName || sample.resultName}>
                                  {result?.resultName || sample.resultName}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground/50 italic block mt-1">نەهاتیە ڕەوانەکرن</span>
                              )}
                            </div>
                          </div>

                          {/* PDF Report Section if Available */}
                          {(result?.pdfUrl || sample.report?.pdfUrl) && (
                            <div className="bg-emerald-500/[0.04] p-4 rounded-xl border border-emerald-500/15 flex items-center justify-between gap-3 flex-row-reverse mt-4 font-sans">
                              <div className="text-right">
                                <p className="text-xs font-black text-foreground">کۆپییا پی دی ئێف (PDF)</p>
                                <p className="text-[10px] text-muted-foreground font-sans mt-0.5">دۆکومێنتا پشکنینێ یا فەرمی یا واژۆکری ئامادەیە بۆ وەرگرتنێ</p>
                              </div>
                              <Button 
                                type="button"
                                size="sm" 
                                className="h-10 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer shadow-md shadow-emerald-500/10"
                                onClick={() => downloadReportFile(result?.pdfUrl || sample.report?.pdfUrl || '', sample.labCode)}
                              >
                                <FileText className="h-4 w-4" /> داگرتنا راپۆرتێ
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* QC Verification QR Code Section on the side */}
                      {showQr && (
                        <div className="md:col-span-1 border-t md:border-t-0 md:border-r border-border/35 pt-6 md:pt-0 md:pr-6 flex flex-col items-center justify-center md:justify-start text-center gap-3">
                          <h4 className="text-xs font-black text-foreground/60 tracking-wider uppercase text-center w-full">کۆدێ پشتڕاستکرنێ QR</h4>
                          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-border/40 shadow-xs flex flex-col items-center gap-2">
                            <img 
                              src={dynamicQrUrl}
                              alt="Verification QR"
                              className="w-40 h-40 md:w-48 md:h-48 object-contain bg-white p-2.5 border border-border/20 rounded-xl"
                              referrerPolicy="no-referrer"
                            />
                            <p className="text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400">ڕاپۆرتا پشکنینێ یا فەرمی هاتیە پشتڕاستکرن</p>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {activeTab === 'finance' && (
                    <motion.div
                      key="finance"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-6"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl border border-slate-200/50 dark:border-slate-850 bg-slate-50/50 dark:bg-slate-900 text-center space-y-1">
                          <p className="text-[10px] text-muted-foreground font-bold">بهایێ گشتی (Total)</p>
                          <p className="text-lg font-sans font-black text-foreground">{testPrice.toLocaleString()} <span className="text-[10px] font-bold text-muted-foreground/60 mr-0.5">د.ع</span></p>
                        </div>

                        <div className="p-4 rounded-2xl border border-emerald-500/10 bg-emerald-500/5 text-center space-y-1">
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">پارا دراو (Paid)</p>
                          <p className="text-lg font-sans font-black text-emerald-600 dark:text-emerald-400">{paidAmount.toLocaleString()} <span className="text-[10px] font-bold text-emerald-500/60 mr-0.5">د.ع</span></p>
                        </div>

                        <div className="p-4 rounded-2xl border border-rose-500/10 bg-rose-500/5 text-center space-y-1">
                          <p className="text-[10px] text-rose-600 dark:text-rose-450 font-bold">پارا ماى (Remaining)</p>
                          <p className="text-lg font-sans font-black text-rose-600 dark:text-rose-455">{remainingDebt.toLocaleString()} <span className="text-[10px] font-bold text-rose-500/60 mr-0.5">د.ع</span></p>
                        </div>
                      </div>

                      {payment ? (
                        <div className="p-5 rounded-2xl border border-border bg-muted/10 text-right space-y-4">
                          <h4 className="text-xs font-black text-muted-foreground tracking-wider uppercase border-b border-border/40 pb-3 flex items-center gap-1.5 justify-start">
                            پسولە و پێزانینێن ژمێریاری <Wallet className="h-4 w-4" />
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                            <div>
                              <span className="text-[10px] text-muted-foreground block font-bold">بارودۆخێ پەرەدانێ مالی</span>
                              <span className={cn(
                                "inline-flex items-center justify-center px-3 py-1 rounded-full text-[10px] font-black border uppercase mt-1.5",
                                isPaid 
                                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" 
                                  : "bg-rose-500/10 text-rose-600 border-rose-500/20"
                              )}>
                                {isPaid ? "دراو (یا فەسڵکری)" : "قەردار (ب تەواوى نەداینە)"}
                              </span>
                            </div>

                            {payment.receiptNumber && (
                              <div>
                                <span className="text-[10px] text-muted-foreground block font-bold">ژمارا پسولێ (Invoice Number)</span>
                                <span className="text-xs font-bold text-foreground font-mono block mt-1.5">{payment.receiptNumber}</span>
                              </div>
                            )}

                            {payment.updatedAt ? (
                              <div>
                                <span className="text-[10px] text-muted-foreground block font-bold">دواین هەموارکرنێن دارایى</span>
                                <span className="text-xs text-foreground font-semibold block mt-1.5">
                                  {payment.updatedAt?.seconds 
                                    ? new Date(payment.updatedAt.seconds * 1000).toLocaleDateString('ku-Kurd') 
                                    : 'تۆمارکری'}
                                </span>
                              </div>
                            ) : null}

                            {payment.note && (
                              <div className="col-span-1 sm:col-span-2">
                                <span className="text-[10px] text-muted-foreground block font-bold">تێبینی سەر کۆژمەیى</span>
                                <p className="text-xs text-foreground font-medium mt-1.5 leading-relaxed bg-background/55 p-3 rounded-xl border border-border/40">{payment.note}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-6 rounded-2xl border border-amber-500/10 bg-amber-500/[0.02] text-center flex flex-col items-center justify-center space-y-3">
                          <div className="h-12 w-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center">
                            <Wallet className="h-5 w-5" />
                          </div>
                          <p className="text-sm font-black text-foreground">کۆنتڕۆڵا و سێندیکاتا دارایى تۆمار نەکریە</p>
                          <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">ئەڤ کۆدە هێشتا وەک پێلانەک یا داخستی یە و نەگەهشتی یە بەشێ دارایى یان کوژمەیێ لێ نەهاتیە تۆمارکرن.</p>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {activeTab === 'history' && (
                    <motion.div
                      key="history"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="space-y-6 text-right"
                    >
                      <h4 className="text-xs font-black text-muted-foreground/60 pr-2">لۆجیستیک و قوناغێن بڕێڤەچوونێ ژ لایێ تاقیگەیێڤە</h4>
                      
                      <div className="relative pl-2 pr-6 border-r border-border/40 mr-3 space-y-7">
                        {/* Step 1: Received */}
                        <div className="relative">
                          <div className="absolute top-1 -right-[30px] h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-background flex items-center justify-center" />
                          <div className="space-y-0.5">
                            <h5 className="text-xs font-black text-foreground flex items-center gap-1.5 justify-start">
                              وەرگرتنا نمونێ ل تاقیگەهێ <Clock className="h-3.5 h-3.5 text-muted-foreground" />
                            </h5>
                            <p className="text-[11px] text-muted-foreground">ل ڕێکەفتا {sample.receivedDate || '---'} ژ لایێ {sample.workerName || 'سەرپەرشتیاری'} هاتە وەرگرتن و پاشکەفتکرن ب دروستی</p>
                          </div>
                        </div>

                        {/* Step 2: Casting */}
                        <div className="relative">
                          <div className="absolute top-1 -right-[30px] h-3.5 w-3.5 rounded-full bg-sky-500 border-2 border-background flex items-center justify-center" />
                          <div className="space-y-0.5">
                            <h5 className="text-xs font-black text-foreground flex items-center gap-1.5 justify-start">
                              ڕێکەفتا چوون و رێژتنا کەرەستەی <Calendar className="h-3.5 h-3.5 text-muted-foreground" />
                            </h5>
                            <p className="text-[11px] text-muted-foreground">ڕێکەفت: {sample.castingDate || '---'} (رێژتنا بۆری یان کۆنکرێتێ تاقیگەهی بۆ پشکنینان)</p>
                          </div>
                        </div>

                        {/* Step 3: Result Submission */}
                        <div className="relative">
                          <div className={cn(
                            "absolute top-1 -right-[30px] h-3.5 w-3.5 rounded-full border-2 border-background flex items-center justify-center",
                            sample.status === 'completed' || result ? "bg-primary" : "bg-muted-foreground/25"
                          )} />
                          <div className="space-y-0.5">
                            <h5 className={cn(
                              "text-xs font-black flex items-center gap-1.5 justify-start",
                              sample.status === 'completed' || result ? "text-foreground" : "text-muted-foreground"
                            )}>
                              تۆمارکرنا ئەنجامێن کۆنترۆلێ <Beaker className="h-3.5 h-3.5 text-muted-foreground" />
                            </h5>
                            {result || sample.status === 'completed' ? (
                              <p className="text-[11px] text-muted-foreground">ئەنجامێ ({result?.resultValue || 'تۆمارکری'}) ل ژێر ناڤێ {result?.resultName || 'نمونە'} هاتە بەرهەڤکرن ل ئەرشیفی</p>
                            ) : (
                              <p className="text-[11px] text-muted-foreground/50 italic">د لێکۆڵین دایە ل ژێر چاڤدێرییا تاقیگەهێ</p>
                            )}
                          </div>
                        </div>

                        {/* Step 4: Accounting / Archive */}
                        <div className="relative">
                          <div className={cn(
                            "absolute top-1 -right-[30px] h-3.5 w-3.5 rounded-full border-2 border-background flex items-center justify-center",
                            isPaid ? "bg-indigo-500" : payment ? "bg-rose-500" : "bg-muted-foreground/25"
                          )} />
                          <div className="space-y-0.5">
                            <h5 className={cn(
                              "text-xs font-black flex items-center gap-1.5 justify-start",
                              isPaid ? "text-indigo-600 dark:text-indigo-400" : payment ? "text-rose-500" : "text-muted-foreground"
                            )}>
                              فەسڵکرنا دارایى و ئەرشیفکرن <ShieldCheck className="h-3.5 h-3.5 text-muted-foreground" />
                            </h5>
                            {isPaid ? (
                              <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">ب سەرکەفتی هاتە فەسڵکرن و ئەرشیفکرن. کار ب دوماهیک هات.</p>
                            ) : payment ? (
                              <p className="text-[11px] text-rose-500 font-bold">ل ژێر بەلا رەسیدێ ژمێریاری دایە. هێشتا پارە لێ وەرگرتن ژلایێ کڕیاریڤە تەواو نەبویە.</p>
                            ) : (
                              <p className="text-[11px] text-muted-foreground/50 italic">ل هیڤیا رەوانەکرنێ یە بۆ بەرێوەبەریا ژمێریاری</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </div>
          </div>

        </div>

        {/* Footer actions */}
        <div className="p-5 md:p-6 bg-slate-50 dark:bg-slate-900/40 border-t border-border/40 flex items-center justify-end gap-3 shrink-0 rounded-b-none sm:rounded-b-[2.5rem]">
          <Button 
            type="button"
            className="rounded-xl h-11 px-8 font-black text-xs shadow-md shadow-primary/10 cursor-pointer active:scale-95"
            onClick={() => onOpenChange(false)}
          >
            باشە، هەمى د دروستن (Close)
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
}
