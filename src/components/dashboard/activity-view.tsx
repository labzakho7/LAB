import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { History, Search, User, Info, CheckCircle2, AlertCircle, XCircle, ChevronLeft, ChevronRight, Activity, Terminal, AlertTriangle } from 'lucide-react';
import { Input } from "../../../components/ui/input";
import { Button } from "../../../components/ui/button";
import { cn } from "@/lib/utils";

interface ActivityLog {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  userId?: string;
  userName?: string;
  createdAt: any;
}

export function ActivityView({ currentUserProfile }: { currentUserProfile: any }) {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ActivityLog[];
      setActivities(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    });

    return () => unsubscribe();
  }, []);

  const filteredActivities = activities.filter(act => 
    act.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    act.message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    act.userName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredActivities.length / itemsPerPage);
  const paginatedActivities = filteredActivities.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalLogs = filteredActivities.length;
  const successCount = activities.filter(act => act.type === 'success').length;
  const warningCount = activities.filter(act => act.type === 'warning').length;
  const errorCount = activities.filter(act => act.type === 'error').length;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Kurdish Header breadcrumbs & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <History className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>تۆمارا چالاکییان</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span>رێکخستن</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">چالاکی</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3.5 flex-wrap">
          {/* Custom Search Box */}
          <div className="relative group w-[280px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="لێگەڕیان د چالاکیان دا..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>
        </div>
      </div>

      {/* SECTION 2: Metric Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-2.5 shrink-0">
        {[
          { label: 'کۆما چالاکییان', value: totalLogs, sub: 'تۆمار', icon: History, color: 'sky', bg: 'bg-sky-500/10 dark:bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5' },
          { label: 'ئۆپەراسیۆنێن سەرکەفتی', value: successCount, sub: 'بەرچاو', icon: CheckCircle2, color: 'emerald', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5' },
          { label: 'ئاگەهداری د سیستەمی دا', value: warningCount, sub: 'ئاگەهداری', icon: AlertTriangle, color: 'amber', bg: 'bg-amber-500/10 dark:bg-amber-500/20', text: 'text-amber-600 dark:text-amber-400', glow: 'shadow-amber-500/5' },
          { label: 'شەکستی یان خەلەتی', value: errorCount, sub: 'خەلەتی', icon: XCircle, color: 'rose', bg: 'bg-rose-500/10 dark:bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', glow: 'shadow-rose-500/5' },
        ].map((item, idx) => (
          <div
            key={idx}
            className={cn(
              "relative bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl p-2.5 py-2 flex items-center gap-3 transition-all duration-300 overflow-hidden min-h-[64px] h-auto hover:-translate-y-1 hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)]",
              item.glow
            )}
          >
            <div className={cn("absolute bottom-0 left-0 right-0 h-1", 
              item.color === 'emerald' ? "bg-emerald-500" :
              item.color === 'sky' ? "bg-sky-500" :
              item.color === 'rose' ? "bg-rose-500" : "bg-amber-500"
            )} />

            <div className={cn(
              "h-9 w-9 rounded-xl flex items-center justify-center transition-all duration-300 shrink-0",
              item.bg,
              item.text
            )}>
              <item.icon className="h-4.5 w-4.5" />
            </div>
            
            <div className="space-y-1 min-w-0 text-right flex-1">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block leading-none">{item.label}</span>
              <div className="flex items-baseline justify-start gap-1">
                <span className="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none truncate">{item.value}</span>
                <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Data Table Area */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-muted/30 sticky top-0 z-10 backdrop-blur-xl border-b border-border/40">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">چالاکی</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">بکارهێنەر</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40 w-[160px]">مێژوو</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10">
                    <TableCell className="h-14"><div className="h-2 w-8 bg-muted rounded-full" /></TableCell>
                    <TableCell className="h-14"><div className="h-2 w-48 bg-muted rounded-full" /></TableCell>
                    <TableCell className="h-14"><div className="h-2 w-24 bg-muted rounded-full" /></TableCell>
                    <TableCell className="h-14"><div className="h-2 w-32 bg-muted rounded-full" /></TableCell>
                  </TableRow>
                ))
              ) : filteredActivities.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20 italic">
                      <Terminal className="h-10 w-10 text-muted-foreground" />
                      <p className="text-[10px] font-bold uppercase tracking-wider">چ چالاکی نەهاتنە دیتن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedActivities.map((act, index) => {
                  const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                  return (
                    <TableRow 
                      key={act.id} 
                      className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer duration-250 hover:shadow-inner"
                    >
                      <TableCell className="font-bold text-muted-foreground/20 text-[10px] pr-6 tabular-nums">
                        {serialNumber.toString().padStart(4, '0')}
                      </TableCell>
                      
                      <TableCell className="h-12">
                        <div className="flex items-center gap-3 justify-start">
                          <div className={cn(
                            "h-7 w-7 rounded-lg flex items-center justify-center shrink-0 border",
                            act.type === 'success' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400" : 
                            act.type === 'warning' ? "bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400" : 
                            act.type === 'error' ? "bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400" : 
                            "bg-sky-500/10 border-sky-500/20 text-sky-600 dark:text-sky-400"
                          )}>
                            {act.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> :
                             act.type === 'warning' ? <AlertCircle className="h-4 w-4" /> :
                             act.type === 'error' ? <XCircle className="h-4 w-4" /> :
                             <Info className="h-4 w-4" />}
                          </div>
                          <div className="text-right">
                            <p className="text-[12px] font-bold text-slate-800 dark:text-slate-100">{act.title}</p>
                            <p className="text-[10px] text-muted-foreground font-semibold">{act.message}</p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700/50">
                          <User className="h-3.5 w-3.5 text-muted-foreground/45" />
                          <span className="text-[10px] font-black text-slate-700 dark:text-slate-300">{act.userName || 'System'}</span>
                        </div>
                      </TableCell>

                      <TableCell className="text-right pr-4">
                        <span className="text-[10px] font-bold font-mono text-muted-foreground/60">
                          {act.createdAt?.toDate ? act.createdAt.toDate().toLocaleString('ku-IQ') : '---'}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none">
              نیشاندان <span className="text-slate-700 dark:text-slate-300">{paginatedActivities.length}</span> ژ کۆمێ <span className="text-slate-700 dark:text-slate-300">{filteredActivities.length}</span> چالاکیان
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
    </div>
  );
}
