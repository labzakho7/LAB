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
  '#10b981', // emerald
  '#f59e0b', // amber
  '#6366f1', // indigo
  '#ef4444', // rose
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#14b8a6', // teal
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

      latestSamples.forEach(sample => {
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
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-7 gap-4.5 shrink-0">
        
        {/* Metric Card 1: Expected Revenue */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="group bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[22px] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between gap-4 font-sans"
        >
          <div className="h-12 w-12 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 shadow-sm">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div className="text-right flex-1 min-w-0 space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">داهاتێ خەملاندی</h4>
            <div className="flex items-baseline justify-end gap-1 flex-wrap">
              <span className="text-[17px] xl:text-[18px] 2xl:text-[20px] font-sans font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">
                {(stats.totalRevenue || 0).toLocaleString()}
              </span>
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 select-none">IQD</span>
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-bold truncate">کۆى گشتی داهاتێ پڕۆژان</span>
          </div>
        </motion.div>

        {/* Metric Card 2: Collected Funds (Paid) */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="group bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[22px] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between gap-4 font-sans"
        >
          <div className="h-12 w-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-sm">
            <BadgeDollarSign className="h-6 w-6" />
          </div>
          <div className="text-right flex-1 min-w-0 space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">پارێن وەرگرتی</h4>
            <div className="flex items-baseline justify-end gap-1 flex-wrap">
              <span className="text-[17px] xl:text-[18px] 2xl:text-[20px] font-sans font-black text-emerald-600 dark:text-emerald-400 tracking-tight leading-none">
                {(stats.totalPaid || 0).toLocaleString()}
              </span>
              <span className="text-[10px] font-black text-emerald-550 dark:text-emerald-400 select-none">IQD</span>
            </div>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block font-black truncate">
              {stats.totalRevenue ? Math.round(((stats.totalPaid || 0) / stats.totalRevenue) * 100) : 0}% ڕێژەیا وەرگرتنێ
            </span>
          </div>
        </motion.div>

        {/* Metric Card 3: Outstanding Debit (Unpaid) */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="group bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[22px] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between gap-4 font-sans"
        >
          <div className="h-12 w-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 shadow-sm">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="text-right flex-1 min-w-0 space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">پارێن نەداین</h4>
            <div className="flex items-baseline justify-end gap-1 flex-wrap">
              <span className="text-[17px] xl:text-[18px] 2xl:text-[20px] font-sans font-black text-rose-600 dark:text-rose-400 tracking-tight leading-none">
                {(stats.totalUnpaid || 0).toLocaleString()}
              </span>
              <span className="text-[10px] font-black text-rose-500 dark:text-rose-400 select-none">IQD</span>
            </div>
            <span className="text-[10px] text-rose-500 dark:text-rose-400 block font-bold truncate">باقییێ ل سەر کۆمپانیان</span>
          </div>
        </motion.div>

        {/* Metric Card 4: Yearly Revenue */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="group bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[22px] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between gap-4 font-sans"
        >
          <div className="h-12 w-12 rounded-full bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0 shadow-sm">
            <BarChart3 className="h-6 w-6" />
          </div>
          <div className="text-right flex-1 min-w-0 space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">داهاتێ سالانە</h4>
            <div className="flex items-baseline justify-end gap-1 flex-wrap">
              <span className="text-[17px] xl:text-[18px] 2xl:text-[20px] font-sans font-black text-violet-600 dark:text-violet-400 tracking-tight leading-none">
                {(yearlyTotalRevenue || 0).toLocaleString()}
              </span>
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 select-none">IQD</span>
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-bold truncate">داهاتێ سالا {selectedYear}</span>
          </div>
        </motion.div>

        {/* Metric Card 5: Total Samples */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="group bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[22px] p-4 sm:p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-3 font-sans relative overflow-hidden"
        >
          <div className="flex items-center justify-between gap-4 w-full relative z-10">
            <div className="h-12 w-12 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-105">
              <Activity className="h-6 w-6" />
            </div>
            <div className="text-right flex-1 min-w-0 space-y-1">
              <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">نمونەیێن گشتی</h4>
              <div className="flex items-baseline justify-end gap-1 flex-wrap">
                <span className="text-[17px] xl:text-[18px] 2xl:text-[20px] font-sans font-black text-teal-600 dark:text-teal-400 tracking-tight leading-none">
                  {(stats.totalSamples || 0).toLocaleString()}
                </span>
                <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 select-none">نمونە</span>
              </div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-bold truncate">کۆى گشتى نمونەیێن تاقیگەهێ</span>
            </div>
          </div>

          {/* Mini Sparkline Chart */}
          <div className="h-10 w-full -mb-2 -mx-1 pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparklineData}>
                <defs>
                  <linearGradient id="tealSparkline" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <Area 
                  type="monotone" 
                  dataKey="samples" 
                  stroke="#0d9488" 
                  strokeWidth={2} 
                  fillOpacity={1} 
                  fill="url(#tealSparkline)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Metric Card 6: Total Reports */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="group bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[22px] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between gap-4 font-sans"
        >
          <div className="h-12 w-12 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-sm">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <div className="text-right flex-1 min-w-0 space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">کۆما ڕاپۆرتان</h4>
            <div className="flex items-baseline justify-end gap-1 flex-wrap">
              <span className="text-[17px] xl:text-[18px] 2xl:text-[20px] font-sans font-black text-blue-600 dark:text-blue-400 tracking-tight leading-none">
                {(stats.totalReports || 0).toLocaleString()}
              </span>
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 select-none">ڕاپۆرت</span>
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-bold truncate">ڕاپۆرتێن تەواوکری</span>
          </div>
        </motion.div>

        {/* Metric Card 7: Available Tests */}
        <motion.div 
          whileHover={{ y: -4, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 350, damping: 22 }}
          className="group bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[22px] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between gap-4 font-sans"
        >
          <div className="h-12 w-12 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-500 flex items-center justify-center shrink-0 shadow-sm">
            <FlaskConical className="h-6 w-6" />
          </div>
          <div className="text-right flex-1 min-w-0 space-y-1">
            <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">کۆما پشکنینان</h4>
            <div className="flex items-baseline justify-end gap-1 flex-wrap">
              <span className="text-[17px] xl:text-[18px] 2xl:text-[20px] font-sans font-black text-amber-600 dark:text-amber-550 tracking-tight leading-none">
                {(docsCount.tests || stats.totalTests || 0).toLocaleString()}
              </span>
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 select-none">پشکنین</span>
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-bold truncate">جۆرێن تاقیکرنان</span>
          </div>
        </motion.div>
      </div>


      {/* 3. Magnificent Visual Charts Layout stretching to reach the bottom of the screen */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2 min-h-[300px]">
        
        {/* Left Column: Vertical Bar Chart (Samples Distribution by Department) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[24px] p-5 shadow-sm flex flex-col gap-4">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800/50 text-right space-y-1">
            <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 justify-end">
              <Layers className="h-4.5 w-4.5 text-indigo-500" />
              <span>دابەشبوونا کاران لسەر بەشان</span>
            </h3>
            <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
              ڕێژە و کێشێ نمونەیێن پشکنینێ ل سەر بەشێن تاقیگەهێ
            </p>
          </div>

          <div className="flex-1 w-full min-h-[250px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pieChartData} margin={{ top: 10, right: 5, left: 5, bottom: 5 }}>
                <XAxis 
                  dataKey="name" 
                  stroke="#94a3b8" 
                  fontSize={9} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(val) => val && val.length > 12 ? `${val.substring(0, 10)}...` : val} 
                />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={9} 
                  tickLine={false} 
                  axisLine={false} 
                  orientation="right" 
                />
                <Tooltip cursor={{ fill: 'rgba(99, 102, 241, 0.03)' }} content={<CustomPieTooltip />} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={28}>
                  {pieChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Column: Beautiful Curved Area Spline Chart (Daily registered samples trend over selected month) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800/80 rounded-[24px] p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/50">
            {/* Year & Month Selection dropdown styled elegantly */}
            <div className="flex items-center gap-2">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="text-[11px] font-bold bg-slate-50 dark:bg-slate-800/60 border border-slate-250 dark:border-slate-700/60 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/20 text-slate-700 dark:text-slate-200 cursor-pointer"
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
                className="text-[11px] font-bold bg-slate-50 dark:bg-slate-800/60 border border-slate-250 dark:border-slate-700/60 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/20 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {[2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="text-right space-y-1">
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 justify-end">
                <TrendingUp className="h-4.5 w-4.5 text-blue-500" />
                <span>ئامارێن تۆمارکرنا نمونەیان یا ڕۆژانە</span>
              </h3>
              <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                ڕەوتێ گەشەیا نمونەیێن نوو یێن هاتین د هەیڤا دیارکری دا
              </p>
            </div>
          </div>

          <div className="flex-1 w-full min-h-[250px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyChartData} margin={{ top: 10, right: 5, left: 5, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <XAxis 
                  dataKey="day" 
                  stroke="#94a3b8" 
                  fontSize={9} 
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(day) => `ڕۆژا ${day}`}
                />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={9} 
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
                  strokeWidth={3} 
                  fillOpacity={1} 
                  fill="url(#colorUv)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      <DashboardFooter isCompact={true} className="-mx-4 md:-mx-5 lg:-mx-6 mb-[-16px] md:mb-[-20px] lg:mb-[-24px] xl:mb-0 xl:mx-0 xl:mt-3 mt-auto pt-5 xl:pt-0 shrink-0" />
    </div>
  );
}
