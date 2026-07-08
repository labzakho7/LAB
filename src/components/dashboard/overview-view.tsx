import * as React from 'react';
import { motion } from 'motion/react';
import { 
  BarChart3, 
  Calendar, 
  ChevronDown, 
  MoreVertical, 
  BadgeDollarSign, 
  Sparkles,
  CheckCircle2,
  Lock,
  Compass,
  FileSpreadsheet,
  Layers,
  HelpCircle,
  Sliders,
  Award,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  History,
  User,
  Info,
  AlertCircle,
  XCircle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  CheckCircle,
  Construction,
  FlaskConical,
  Container,
  HardHat,
  LayoutGrid
} from 'lucide-react';
import { cn, isZakhoBranch } from '@/lib/utils';
import { DashboardFooter } from './footer';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, onSnapshot, query, orderBy, limit, where } from 'firebase/firestore';
import { 
  ResponsiveContainer, 
  AreaChart,
  BarChart,
  ComposedChart, 
  Area, 
  Bar,
  Line,
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from 'recharts';

interface OverviewViewProps {
  stats: {
    totalRevenue: number;
    totalPaid: number;
    totalUnpaid: number;
    totalReports: number;
    totalSamples: number;
    totalUsers: number;
    totalTests?: number;
  };
  currentUserProfile: any;
  onNavigate?: (tab: string) => void;
  labSections?: { id: string; name: string }[];
  sectionCounts?: Record<string, number>;
}

const CustomChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 p-4 rounded-xl shadow-xl space-y-2.5 text-right min-w-[200px]" dir="rtl">
        <p className="text-[11px] font-black text-slate-400 dark:text-slate-500 font-mono">
          ڕۆژا {label} ژ هەیڤێ
        </p>
        <div className="space-y-1.5">
          {payload.map((item: any, idx: number) => {
            const isPayment = item.name === 'کۆما پارێن وەرگرتی' || item.name === 'کۆما پارێن نەداین';
            return (
              <div key={idx} className="flex items-center justify-between gap-4 text-xs font-bold">
                <span style={{ color: item.color }} className="shrink-0 text-[10px]">●</span>
                <span className="text-slate-500 dark:text-slate-400 text-[11px] ml-auto">{item.name}:</span>
                <span className="text-slate-850 dark:text-slate-50 font-sans font-black tabular-nums">
                  {isPayment 
                    ? `${Number(item.value).toLocaleString()} IQD`
                    : `${item.value} نمونە`
                  }
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  return null;
};

const PIE_COLORS = [
  '#3b82f6', // blue
  '#0ea5e9', // sky blue
  '#10b981', // emerald
  '#8b5cf6', // purple
  '#f59e0b', // amber
  '#ef4444', // rose
  '#14b8a6', // teal
  '#6366f1', // indigo
];

const CustomPieTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 p-3 rounded-xl shadow-xl space-y-1 text-right min-w-[150px]" dir="rtl">
        <p className="text-xs font-black text-slate-800 dark:text-slate-100">
          {data.name}
        </p>
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
          نمونە: <span className="text-primary font-black font-sans tabular-nums">{Number(data.value).toLocaleString()}</span>
        </p>
      </div>
    );
  }
  return null;
};

export function OverviewView({ stats, currentUserProfile, onNavigate, labSections = [], sectionCounts = {} }: OverviewViewProps) {
  const pieChartData = React.useMemo(() => {
    const allSections = [...(labSections || [])];

    return allSections
      .map(section => {
        let value = sectionCounts[section.id] || 0;
        
        // Also look up by any keys in sectionCounts that might match this section by name variations
        const sName = (section.name || '').toLowerCase().trim();
        const sId = (section.id || '').toLowerCase().trim();
        
        const isSecConcrete = sId === 'dept_concrete' || 
                              sName.includes('كونكریت') || 
                              sName.includes('كۆنكریت') || 
                              sName.includes('کۆنکریت') || 
                              sName.includes('کونکریت') || 
                              sName.includes('concrete');
                              
        const isSecSoil = sId === 'dept_soil' || 
                           sName.includes('خاك') || 
                           sName.includes('خاک') || 
                           sName.includes('soil');
                           
        const isSecAsphalt = sId === 'dept_asphalt' || 
                             sName.includes('رێك') || 
                             sName.includes('ڕێك') || 
                             sName.includes('ئەسفەلت') || 
                             sName.includes('اسفلت') || 
                             sName.includes('asphalt') || 
                             sName.includes('road');
                             
        const isSecChemical = sId === 'dept_chemical' || 
                              sName.includes('كیمیا') || 
                              sName.includes('کیمیا') || 
                              sName.includes('chemical');
        
        Object.keys(sectionCounts).forEach(key => {
          if (key === section.id) return; // already counted
          
          const keyLower = key.toLowerCase().trim();
          
          if (isSecConcrete) {
            const isKeyConcrete = keyLower === 'dept_concrete' || 
                                  keyLower.includes('كونكریت') || 
                                  keyLower.includes('كۆنكریت') || 
                                  keyLower.includes('کۆنکریت') || 
                                  keyLower.includes('کونکریت') || 
                                  keyLower.includes('concrete');
            if (isKeyConcrete) {
              value += (sectionCounts[key] || 0);
            }
          } else if (isSecSoil) {
            const isKeySoil = keyLower === 'dept_soil' || 
                              keyLower.includes('خاك') || 
                              keyLower.includes('خاک') || 
                              keyLower.includes('soil');
            if (isKeySoil) {
              value += (sectionCounts[key] || 0);
            }
          } else if (isSecAsphalt) {
            const isKeyAsphalt = keyLower === 'dept_asphalt' || 
                                 keyLower.includes('رێك') || 
                                 keyLower.includes('ڕێك') || 
                                 keyLower.includes('ئەسفەلت') || 
                                 keyLower.includes('اسفلت') || 
                                 keyLower.includes('asphalt') || 
                                 keyLower.includes('road');
            if (isKeyAsphalt) {
              value += (sectionCounts[key] || 0);
            }
          } else if (isSecChemical) {
            const isKeyChemical = keyLower === 'dept_chemical' || 
                                  keyLower.includes('كیمیا') || 
                                  keyLower.includes('کیمیا') || 
                                  keyLower.includes('chemical');
            if (isKeyChemical) {
              value += (sectionCounts[key] || 0);
            }
          } else if (keyLower === sName || keyLower === sId) {
            value += (sectionCounts[key] || 0);
          }
        });

        return {
          name: section.name,
          value: value
        };
      });
  }, [labSections, sectionCounts]);

  const hasPieData = React.useMemo(() => pieChartData.some(item => item.value > 0), [pieChartData]);

  const [docsCount, setDocsCount] = React.useState({ tests: 0, companies: 0, projects: 0 });
  const [monthlyChartData, setMonthlyChartData] = React.useState<any[]>([]);

  const sparklineData = React.useMemo(() => {
    if (monthlyChartData && monthlyChartData.length > 0 && monthlyChartData.some(d => (d.samples || 0) > 0)) {
      return monthlyChartData;
    }
    return [
      { day: 1, samples: 4 },
      { day: 5, samples: 10 },
      { day: 10, samples: 8 },
      { day: 15, samples: 16 },
      { day: 20, samples: 22 },
      { day: 25, samples: 18 },
      { day: 30, samples: 28 }
    ];
  }, [monthlyChartData]);

  const [loadingChart, setLoadingChart] = React.useState(true);
  const [monthlyTotalPaid, setMonthlyTotalPaid] = React.useState(0);
  const [monthlyTotalUnpaid, setMonthlyTotalUnpaid] = React.useState(0);
  const [monthlyTotalSamples, setMonthlyTotalSamples] = React.useState(0);
  const [yearlyTotalRevenue, setYearlyTotalRevenue] = React.useState(0);
  const [yearlyTotalPaid, setYearlyTotalPaid] = React.useState(0);
  const [yearlyTotalUnpaid, setYearlyTotalUnpaid] = React.useState(0);
  const [yearlyTotalReports, setYearlyTotalReports] = React.useState(0);

  const [selectedMonth, setSelectedMonth] = React.useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = React.useState<number>(new Date().getFullYear());

  const [recentSamples, setRecentSamples] = React.useState<any[]>([]);
  const [paymentsMap, setPaymentsMap] = React.useState<Record<string, string>>({});
  const [liveTime, setLiveTime] = React.useState(new Date());

  React.useEffect(() => {
    const timer = setInterval(() => {
      setLiveTime(new Date());
    }, 15000); // update closely
    return () => clearInterval(timer);
  }, []);

  const getKurdishDayName = (date: Date) => {
    const days = ['ئێک شەمب', 'دووشەمب', 'سێشەمب', 'چارشەمب', 'پێنجشەمب', 'ئەینی', 'شەمب'];
    return days[date.getDay()];
  };

  const getKurdishMonthName = (date: Date) => {
    const months = [
      'کانوونا دووێ', 'شوبات', 'ئادار', 'نیسان', 'گولان', 'حوزەیران',
      'تەممووز', 'ئاب', 'ئەیلول', 'تشرینا ئێکێ', 'تشرینا دووێ', 'کانوونا ئێکێ'
    ];
    return months[date.getMonth()];
  };

  const formattedDateKurdish = `${getKurdishDayName(liveTime)}، ${liveTime.getDate()}ی ${getKurdishMonthName(liveTime)}ی ${liveTime.getFullYear()}`;
  const formattedTimeString = liveTime.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit' });

  // Fetch quick general metadata counts for decorative badges
  React.useEffect(() => {
    const projectsUnsub = onSnapshot(collection(db, 'projects'), (s) => {
      setDocsCount(prev => ({ ...prev, projects: s.size }));
    });
    const companiesUnsub = onSnapshot(collection(db, 'companies'), (s) => {
      setDocsCount(prev => ({ ...prev, companies: s.size }));
    });
    const testsUnsub = onSnapshot(collection(db, 'tests'), (s) => {
      setDocsCount(prev => ({ ...prev, tests: s.size }));
    });

    return () => {
      projectsUnsub();
      companiesUnsub();
      testsUnsub();
    };
  }, []);

  // Subscribe to chart telemetry mapping
  React.useEffect(() => {
    if (!currentUserProfile) return;

    setLoadingChart(true);

    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const branches = currentUserProfile?.allowedBranches || [];

    let samplesQ = query(collection(db, 'samples'));
    let paymentsQ = query(collection(db, 'payments'));

    if (!isAdmin && branches.length > 0) {
      samplesQ = query(collection(db, 'samples'), where('branchId', 'in', branches));
      paymentsQ = query(collection(db, 'payments'), where('branchId', 'in', branches));
    }

    const year = selectedYear;
    const month = selectedMonth; 

    const daysInMonth = new Date(year, month + 1, 0).getDate();

    let latestSamples: any[] = [];
    let latestPayments: any[] = [];

    const updateChartData = () => {
      const daysMap: Record<number, { day: number; dateStr: string; samples: number; payments: number; unpaidPayments: number }> = {};
      for (let i = 1; i <= daysInMonth; i++) {
        daysMap[i] = {
          day: i,
          dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`,
          samples: 0,
          payments: 0,
          unpaidPayments: 0
        };
      }

      let samplesSum = 0;
      let paidSum = 0;
      let unpaidSum = 0;
      let yearlyReportsSum = 0;

      latestSamples.forEach(sample => {
        const hasReport = !!(sample.report?.pdfUrl);
        if (sample.receivedDate) {
          const parts = sample.receivedDate.split('-');
          if (parts.length === 3) {
            const sYear = parseInt(parts[0], 10);
            const sMonth = parseInt(parts[1], 10);
            const sDay = parseInt(parts[2], 10);
            if (sYear === year && sMonth === (month + 1)) {
              samplesSum += 1;
              if (daysMap[sDay]) {
                daysMap[sDay].samples += 1;
              }
            }
            if (sYear === year && hasReport) {
              yearlyReportsSum += 1;
            }
          }
        }
      });

      let yearlyPaidSum = 0;
      let yearlyUnpaidSum = 0;

      latestPayments.forEach(payment => {
        if (payment.dateStr) {
          const parts = payment.dateStr.split('-');
          if (parts.length === 3) {
            const pYear = parseInt(parts[0], 10);
            const pMonth = parseInt(parts[1], 10);
            const pDay = parseInt(parts[2], 10);
            
            // Accumulate yearly totals if the payment falls in the selected year
            if (pYear === year) {
              if (payment.status === 'paid') {
                yearlyPaidSum += payment.amount;
              } else if (payment.status === 'unpaid') {
                yearlyUnpaidSum += payment.amount;
              }
            }

            if (pYear === year && pMonth === (month + 1)) {
              if (payment.status === 'paid') {
                paidSum += payment.amount;
                if (daysMap[pDay]) {
                  daysMap[pDay].payments += payment.amount;
                }
              } else if (payment.status === 'unpaid') {
                unpaidSum += payment.amount;
                if (daysMap[pDay]) {
                  daysMap[pDay].unpaidPayments += payment.amount;
                }
              }
            }
          }
        }
      });

      const chartData = Object.values(daysMap).sort((a, b) => a.day - b.day);
      setMonthlyChartData(chartData);
      setMonthlyTotalSamples(samplesSum);
      setMonthlyTotalPaid(paidSum);
      setMonthlyTotalUnpaid(unpaidSum);
      setYearlyTotalPaid(yearlyPaidSum);
      setYearlyTotalUnpaid(yearlyUnpaidSum);
      setYearlyTotalRevenue(yearlyPaidSum + yearlyUnpaidSum);
      setYearlyTotalReports(yearlyReportsSum);

      // Extract fresh list of 5 most recent samples & their associated payment status
      const sortedRecent = [...latestSamples]
        .sort((a, b) => {
          const timeA = a.createdAt?.seconds 
            ? a.createdAt.seconds * 1000 
            : a.createdAt?.toDate 
              ? a.createdAt.toDate().getTime() 
              : new Date(a.createdAt || a.receivedDate || 0).getTime();
          const timeB = b.createdAt?.seconds 
            ? b.createdAt.seconds * 1000 
            : b.createdAt?.toDate 
              ? b.createdAt.toDate().getTime() 
              : new Date(b.createdAt || b.receivedDate || 0).getTime();
          return timeB - timeA;
        })
        .slice(0, 5);
      setRecentSamples(sortedRecent);

      const payMap: Record<string, string> = {};
      latestPayments.forEach(p => {
        if (p.labCode) {
          payMap[p.labCode] = p.status;
        }
      });
      setPaymentsMap(payMap);

      setLoadingChart(false);
    };

    const unsubscribeSamples = onSnapshot(samplesQ, (samplesSnap) => {
      latestSamples = samplesSnap.docs.map(doc => {
        const d = doc.data();
        return {
          id: doc.id,
          receivedDate: d.receivedDate || '',
          ...d
         };
      });
      updateChartData();
    }, (error) => {
      console.error("Error fetching samples for overview chart:", error);
      handleFirestoreError(error, OperationType.LIST, 'samples');
      setLoadingChart(false);
    });

    const unsubscribePayments = onSnapshot(paymentsQ, (paymentsSnap) => {
      latestPayments = paymentsSnap.docs.map(doc => {
        const d = doc.data();
        let pDateStr = '';
        if (d.paymentDate) {
          pDateStr = d.paymentDate;
        } else if (d.createdAt) {
          const dateObj = d.createdAt.toDate ? d.createdAt.toDate() : new Date(d.createdAt);
          if (!isNaN(dateObj.getTime())) {
            pDateStr = dateObj.toISOString().split('T')[0];
          }
        }
        return {
          id: doc.id,
          amount: Number(d.amount) || 0,
          status: d.status || '',
          dateStr: pDateStr,
          ...d
        };
      });
      updateChartData();
    }, (error) => {
      console.error("Error fetching payments for overview chart:", error);
      handleFirestoreError(error, OperationType.LIST, 'payments');
      setLoadingChart(false);
    });

    return () => {
      unsubscribeSamples();
      unsubscribePayments();
    };
  }, [currentUserProfile, selectedMonth, selectedYear]);

  return (
    <div className="flex-1 flex flex-col p-4 md:p-6 space-y-6 w-full h-full bg-slate-50/40 dark:bg-[#070b13] text-slate-800 dark:text-slate-100 transition-colors duration-300 overflow-y-auto modern-scrollbar" dir="rtl">
      
      {/* 1. Luxurious Modern Welcome Card */}
      <motion.div 
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative overflow-hidden w-full bg-gradient-to-br from-slate-900 via-[#0d1527] to-slate-950 text-slate-100 border border-slate-200/5 dark:border-indigo-500/15 rounded-3xl p-6 sm:p-7 md:p-8 xl:py-5 xl:px-8 shadow-md shadow-indigo-950/20 shrink-0 text-right"
      >
        {/* Decorative background visual glow spots */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-500/15 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-80 h-80 bg-emerald-500/10 rounded-full blur-[90px] pointer-events-none" />
        <div className="absolute top-0 right-0 w-full h-[1px] bg-gradient-to-r from-transparent via-indigo-400/40 to-transparent" />
        
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/15 text-indigo-300 text-[10.5px] font-black rounded-full border border-indigo-500/25">
                <Sparkles className="h-3 w-3 text-indigo-400 animate-pulse" />
                <span>چاودێریا دڵنیایی کوالیتی یا تاقیگەهێ</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/15 text-emerald-300 text-[10.5px] font-bold rounded-full border border-emerald-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                <span>دیجیتال چاودێری چالاکە</span>
              </span>
            </div>
 
            <div className="space-y-1.5">
              <h2 className="text-sm sm:text-base md:text-[17px] font-black text-white flex items-center flex-wrap gap-2.5 leading-relaxed">
                <LayoutGrid className="h-5.5 w-5.5 text-amber-500 shrink-0 animate-pulse" />
                <span>
                  بخێرهاتنا جەنابێ تە دکەین، رێڤەبەرێ سیستمى <span className="text-amber-500 font-black">{(currentUserProfile?.displayName && currentUserProfile.displayName !== "کاریارێ بەڕێز" ? currentUserProfile.displayName : "سعدالله")}</span> — بۆ سەکۆیا دیجیتالی یا دڵنیایییا کوالیتیێ و بڕێڤەبرنا هوشیار یا تاقیکرنان ل زاخۆ.
                </span>
              </h2>
            </div>
          </div>

          {/* Time & Date Badge beautifully layout inside card */}
          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-end xl:items-center gap-3 shrink-0">
            <div className="flex items-center justify-between sm:justify-start gap-4 px-4 py-2.5 bg-slate-900/60 backdrop-blur-md border border-slate-700/30 rounded-2xl font-sans min-w-[155px]">
              <div className="flex items-center gap-2">
                <Clock className="h-4.5 w-4.5 text-amber-400 shrink-0" />
                <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">کۆژێریا نوکە</span>
              </div>
              <span className="text-sm sm:text-base font-black text-amber-200 tracking-tight tabular-nums leading-none">{formattedTimeString}</span>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-4 px-4 py-2.5 bg-slate-900/60 backdrop-blur-md border border-slate-700/30 rounded-2xl font-sans min-w-[215px]">
              <div className="flex items-center gap-2">
                <Calendar className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
                <span className="text-[10px] font-bold text-slate-400 block tracking-wider uppercase">ڕێکەفت</span>
              </div>
              <span className="text-xs sm:text-[13px] font-semibold text-emerald-300 leading-none">{formattedDateKurdish}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* 2. Premium Grid of Cards - Elegant and Clean like the requested design */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5 shrink-0">
        
        {/* Metric Card 1: Total Annual Revenue */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-10 w-10 rounded-full bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400 flex items-center justify-center shrink-0">
              <BadgeDollarSign className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 bg-purple-55/5 text-purple-600 dark:text-purple-450 rounded-md">هەمی سالان</span>
          </div>
          <div className="text-right space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">داهاتێ هەمی سالان</h4>
            <div className="text-[17px] font-black text-[#0f172a] dark:text-white tracking-tight leading-none font-sans">
              {stats.totalRevenue ? stats.totalRevenue.toLocaleString() : "0"} <span className="text-[9px] font-bold text-slate-450">IQD</span>
            </div>
          </div>
        </motion.div>

        {/* Metric Card 2: Current Year Revenue */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 bg-emerald-55/5 text-emerald-600 dark:text-emerald-450 rounded-md">{selectedYear}</span>
          </div>
          <div className="text-right space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">داهاتێ ئەڤ سالە</h4>
            <div className="text-[17px] font-black text-[#0f172a] dark:text-white tracking-tight leading-none font-sans">
              {yearlyTotalRevenue ? yearlyTotalRevenue.toLocaleString() : "0"} <span className="text-[9px] font-bold text-slate-450">IQD</span>
            </div>
          </div>
        </motion.div>

        {/* Metric Card 3: Unpaid Revenue */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-10 w-10 rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertCircle className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 bg-rose-55/5 text-rose-600 dark:text-rose-450 rounded-md">نەداین</span>
          </div>
          <div className="text-right space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">پارێ نەهاتیەدان</h4>
            <div className="text-[17px] font-black text-[#0f172a] dark:text-white tracking-tight leading-none font-sans">
              {stats.totalUnpaid ? stats.totalUnpaid.toLocaleString() : "0"} <span className="text-[9px] font-bold text-slate-450">IQD</span>
            </div>
          </div>
        </motion.div>

        {/* Metric Card 4: All-time Reports */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-10 w-10 rounded-full bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 bg-sky-55/5 text-sky-600 dark:text-sky-450 rounded-md">کۆم</span>
          </div>
          <div className="text-right space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">راپورتا هەمی سالان</h4>
            <div className="text-[17px] font-black text-[#0f172a] dark:text-white tracking-tight leading-none font-sans">
              {stats.totalReports ? stats.totalReports.toLocaleString() : "0"} <span className="text-[10px] font-bold text-slate-400">ڕاپۆرت</span>
            </div>
          </div>
        </motion.div>

        {/* Metric Card 5: Current Year Reports */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-10 w-10 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 flex items-center justify-center shrink-0">
              <CheckCircle className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 bg-blue-55/5 text-blue-600 dark:text-blue-450 rounded-md">{selectedYear}</span>
          </div>
          <div className="text-right space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">راپورتا ئەڤ سالە</h4>
            <div className="text-[17px] font-black text-[#0f172a] dark:text-white tracking-tight leading-none font-sans">
              {yearlyTotalReports ? yearlyTotalReports.toLocaleString() : "0"} <span className="text-[10px] font-bold text-slate-400">ڕاپۆرت</span>
            </div>
          </div>
        </motion.div>

        {/* Metric Card 6: Test Count */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-10 w-10 rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FlaskConical className="h-5 w-5" />
            </div>
            <span className="text-[10px] font-black px-2 py-0.5 bg-amber-55/5 text-amber-600 dark:text-amber-450 rounded-md">تاقیکاری</span>
          </div>
          <div className="text-right space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">ژمارا تێستان</h4>
            <div className="text-[17px] font-black text-[#0f172a] dark:text-white tracking-tight leading-none font-sans">
              {(stats.totalTests || docsCount.tests || 0).toLocaleString()} <span className="text-[10px] font-bold text-slate-400">پشکنین</span>
            </div>
          </div>
        </motion.div>

      </div>

      {/* 3. Magnificent Visual Charts Layout stretching to reach the bottom of the screen */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2 shrink-0">
        
        {/* Left Column: Vertical Bar Chart (Samples Distribution by Department) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div className="pb-3 border-b border-slate-100/80 dark:border-slate-800/40 text-right space-y-1">
            <h3 className="text-[15px] font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 justify-end">
              <Layers className="h-4.5 w-4.5 text-[#2563eb]" />
              <span>توزيع المهام حسب القسم (تەشینێ گشتی یێ بەشان)</span>
            </h3>
            <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
              دابەشبوونا نمونەیێن پشکنینێ ل سەر بەشێن تاقیگەهێ
            </p>
          </div>

          <div className="flex-1 w-full min-h-[250px] min-w-0">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={pieChartData} margin={{ top: 10, right: 5, left: 5, bottom: 5 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-800/20" />
                <XAxis 
                  dataKey="name" 
                  stroke="#94a3b8" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => val && val.length > 12 ? `${val.substring(0, 10)}...` : val} 
                />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false} 
                  orientation="right" 
                />
                <Tooltip cursor={{ fill: 'rgba(37, 99, 235, 0.02)' }} content={<CustomPieTooltip />} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={32}>
                  {pieChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Column: Beautiful Curved Area Spline Chart (Daily registered samples trend over selected month) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100/80 dark:border-slate-800/40">
            {/* Year & Month Selection dropdown styled elegantly */}
            <div className="flex items-center gap-2">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="text-[11px] font-black bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20 text-slate-700 dark:text-slate-200 cursor-pointer shadow-xs"
              >
                {Array.from({ length: 12 }).map((_, i) => (
                  <option key={i} value={i}>
                    {['کانوونا دووێ', 'شوبات', 'ئادار', 'نیسان', 'گولان', 'حوزەیران', 'تەممووز', 'ئاب', 'ئەیلول', 'تشرینا ئێکێ', 'تشرینا دووێ', 'کانوونا ئێکێ'][i]}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="text-[11px] font-black bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20 text-slate-700 dark:text-slate-200 cursor-pointer shadow-xs"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <span className="hidden sm:inline-block px-3 py-1.5 bg-indigo-500/5 text-indigo-600 dark:text-indigo-400 text-[10px] font-black rounded-lg border border-indigo-500/10">
                ئامارێن گشتی
              </span>
            </div>

            <div className="text-right space-y-1">
              <h3 className="text-[15px] font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 justify-end">
                <span className="inline-flex items-center gap-1.5 text-xs text-primary font-bold mr-2">
                  <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                  <span>إحصائيات المستخدمين الأسبوعية (ئامارێن گشتی یێن هەیڤانە)</span>
                </span>
              </h3>
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                ئامارێن تۆمارکرنا نمونەیان یا ڕۆژانە د هەیڤا دیارکری دا
              </p>
            </div>
          </div>

          <div className="flex-1 w-full min-h-[250px] min-w-0">
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={monthlyChartData} margin={{ top: 10, right: 5, left: 5, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-800/20" />
                <XAxis 
                  dataKey="day" 
                  stroke="#94a3b8" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(day) => `ڕۆژا ${day}`}
                />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false} 
                  orientation="right" 
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Area 
                  type="monotone" 
                  dataKey="samples" 
                  name="نمونەیێن تۆمارکری"
                  stroke="#2563eb" 
                  strokeWidth={3.5} 
                  fillOpacity={1} 
                  fill="url(#colorUv)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>


      <DashboardFooter isCompact={true} className="w-full mt-auto pt-6 shrink-0" />
    </div>
  );
}
