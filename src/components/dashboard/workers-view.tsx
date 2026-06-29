import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc, getDocs, where } from 'firebase/firestore';
import { Card, CardContent } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../../../components/ui/dialog";
import { cn } from "@/lib/utils";
import { Plus, Search, UserCheck, Pencil, Trash2, MoreVertical, ChevronLeft, ChevronRight, User, Phone, Briefcase, AtSign, Users2, Activity, ShieldCheck, HelpCircle } from 'lucide-react';
import { PaginationControl } from "../../../components/ui/pagination-control";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { getPermissions } from '../../lib/permissions';
import { motion } from "motion/react";

interface Worker {
  id: string;
  name: string;
  phone?: string;
  position?: string;
  notes?: string;
  createdAt: any;
}

export function WorkersView({ currentUserProfile }: { currentUserProfile: any }) {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [workerToDelete, setWorkerToDelete] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [newWorker, setNewWorker] = useState({
    name: '',
    phone: '',
    position: '',
    notes: ''
  });

  const permissions = getPermissions(currentUserProfile?.role, 'workers', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const q = query(collection(db, 'workers'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const workersData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Worker[];
      setWorkers(workersData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'workers');
    });

    return () => unsubscribe();
  }, [currentUserProfile?.uid]);

  const handleAddWorker = async () => {
    if (!newWorker.name.trim()) return;
    setErrorMsg('');

    try {
      // Check for duplicate worker name
      const q = query(collection(db, 'workers'), where('name', '==', newWorker.name.trim()));
      const snapshot = await getDocs(q);
      const isDuplicate = snapshot.docs.some(doc => doc.id !== editingWorker?.id);

      if (isDuplicate) {
        setErrorMsg("ئەڤ مێکسەرە یێ تۆمارکرییە! هیڤییە ناڤەکێ دی هەلبژێرە.");
        return;
      }

      if (editingWorker) {
        const workerRef = doc(db, 'workers', editingWorker.id);
        await updateDoc(workerRef, {
          name: newWorker.name.trim(),
          phone: newWorker.phone.trim(),
          position: newWorker.position.trim(),
          notes: newWorker.notes.trim()
        });
      } else {
        await addDoc(collection(db, 'workers'), {
          name: newWorker.name.trim(),
          phone: newWorker.phone.trim(),
          position: newWorker.position.trim(),
          notes: newWorker.notes.trim(),
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.uid
        });
      }
      setNewWorker({ name: '', phone: '', position: '', notes: '' });
      setEditingWorker(null);
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving worker:", error);
      setErrorMsg("خەتەک چێبوو د دەمێ پاشکەفتنێ دا.");
    }
  };

  const handleDeleteWorker = async (id: string) => {
    setWorkerToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!workerToDelete) return;
    try {
      await deleteDoc(doc(db, 'workers', workerToDelete));
      setIsDeleteDialogOpen(false);
      setWorkerToDelete(null);
    } catch (error) {
      console.error("Error deleting worker:", error);
    }
  };

  const openEditDialog = (worker: Worker) => {
    setErrorMsg('');
    setEditingWorker(worker);
    setNewWorker({
      name: worker.name,
      phone: worker.phone || '',
      position: worker.position || '',
      notes: worker.notes || ''
    });
    setIsDialogOpen(true);
  };

  const [globalSearch, setGlobalSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const filteredWorkers = workers.filter(worker => {
    const searchLower = globalSearch.toLowerCase();
    return !globalSearch || 
           worker.name.toLowerCase().includes(searchLower) ||
           (worker.position && worker.position.toLowerCase().includes(searchLower));
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, filteredWorkers.length]);

  const totalPages = Math.ceil(filteredWorkers.length / itemsPerPage);
  const paginatedWorkers = filteredWorkers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // KPIs
  const totalCount = workers.length;
  const positionsDefined = workers.filter(w => w.position && w.position.trim() !== '').length;
  const withNotesCount = workers.filter(w => w.notes && w.notes.trim() !== '').length;
  const latestWorkerName = workers.length > 0 ? workers[0]?.name : 'نەهاتییە دیارکرن';

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Kurdish Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <Users2 className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>مێكسهر ( خباطة )</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span>ڕێکخستن کارگێری</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">مێکسەر</span>
          </div>
        </div>

        {/* Dynamic Controls Side */}
        <div className="flex items-center gap-3.5 flex-wrap">
          <div className="relative group w-[280px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="گەڕیان ب ناڤ، کار..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                setErrorMsg('');
                setEditingWorker(null);
                setNewWorker({ name: '', phone: '', position: '', notes: '' });
                setIsDialogOpen(true);
              }}
              className="h-11 rounded-xl px-5.5 font-black text-[12px] gap-2 bg-primary hover:bg-primary/95 text-white shadow-md shadow-primary/15 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="h-4.5 w-4.5 stroke-[2.5px]" />
              زێدەکرنا مێکسەری
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: 4 Beautiful Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-2.5 shrink-0">
        {[
          { label: 'کۆما مێکسەران', value: totalCount.toLocaleString(), sub: 'مێکسەر', icon: Users2, color: 'sky', bg: 'bg-sky-500/10 dark:bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5' },
          { label: 'مێکسەرێن پسپۆڕ / فەرمی', value: positionsDefined.toLocaleString(), sub: 'مێکسەر', icon: Briefcase, color: 'indigo', bg: 'bg-indigo-500/10 dark:bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', glow: 'shadow-indigo-500/5' },
          { label: 'مێکسەرێن کاتی / ئەهلی', value: (totalCount - positionsDefined).toLocaleString(), sub: 'مێکسەر', icon: Activity, color: 'rose', bg: 'bg-rose-500/10 dark:bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', glow: 'shadow-rose-500/5' },
          { label: 'نووترین مێکسەر', value: latestWorkerName, sub: 'ناو', icon: ShieldCheck, color: 'emerald', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5', isStringValue: true },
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
              item.color === 'rose' ? "bg-rose-500" : "bg-indigo-500"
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
                <span className={cn(
                  "font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none truncate",
                  item.isStringValue ? "text-[11px]" : "text-base"
                )}>{item.value}</span>
                {!item.isStringValue && <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* SECTION 3: Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        setIsDialogOpen(open);
        if (!open) {
          setEditingWorker(null);
          setNewWorker({ name: '', phone: '', position: '', notes: '' });
          setErrorMsg('');
        }
      }}>
        <DialogContent showCloseButton={false} className="sm:max-w-md p-0 overflow-hidden rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-background shadow-lg" dir="rtl">
          <div className="p-6 border-b border-slate-200/60 dark:border-slate-800 bg-muted/30 text-right">
            <DialogTitle className="text-lg font-bold text-foreground">
              {editingWorker ? 'دەستکاریکرنا مێکسەری' : 'تۆمارکرنا مێکسەرەکێ نوی'}
            </DialogTitle>
          </div>
          
          <div className="p-6 space-y-4 text-right">
            {errorMsg && (
              <div className="p-3 bg-red-500/10 text-red-600 dark:text-red-400 rounded-xl text-xs font-bold leading-relaxed border border-red-500/20">
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5 text-right">
              <Label htmlFor="worker-name" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">ناڤێ دەرباری (تەمام)</Label>
              <Input 
                id="worker-name"
                autoFocus
                value={newWorker.name}
                onChange={(e) => {
                  setNewWorker({...newWorker, name: e.target.value});
                  if(errorMsg) setErrorMsg('');
                }}
                className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                placeholder="ناڤێ مێکسەری ل ڤێرێ بنڤیسە..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 text-right">
                <Label htmlFor="worker-phone" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">ژمارە مۆبایل</Label>
                <Input 
                  id="worker-phone"
                  value={newWorker.phone}
                  onChange={(e) => setNewWorker({...newWorker, phone: e.target.value})}
                  className="h-11 rounded-xl text-right font-mono font-bold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                  placeholder="0750XXXXXXX"
                />
              </div>

              <div className="space-y-1.5 text-right">
                <Label htmlFor="worker-pos" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">پلە / پیشە</Label>
                <Input 
                  id="worker-pos"
                  value={newWorker.position}
                  onChange={(e) => setNewWorker({...newWorker, position: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                  placeholder="خەباتکار، چاڤدێر..."
                />
              </div>
            </div>

            <div className="space-y-1.5 text-right">
              <Label htmlFor="worker-notes" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">تێبینێ زێدە</Label>
              <Input 
                id="worker-notes"
                value={newWorker.notes}
                onChange={(e) => setNewWorker({...newWorker, notes: e.target.value})}
                className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                placeholder="تێبینی ل ڤێرێ بنڤیسە..."
              />
            </div>
          </div>

          <div className="p-5 bg-muted/30 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <Button 
              type="button"
              variant="ghost" 
              onClick={() => setIsDialogOpen(false)} 
              className="rounded-xl h-11 px-5 font-bold text-[12px] text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
            >
              پەشیمانبون
            </Button>
            <Button 
              type="button"
              onClick={handleAddWorker} 
              className="rounded-xl h-11 px-6 flex-1 font-bold text-sm bg-primary text-white hover:bg-primary/95 shadow-md shadow-primary/15 hover:scale-[1.01] active:scale-95 transition-all"
            >
              {editingWorker ? 'پاشکەفتنا گۆڕانکاریان' : 'پاشکەفتن و تۆمارکرن'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* SECTION 4: Main Workers List Table */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ناڤێ مێکسەری ( خباطة )</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[150px]">جۆر / دەرجە</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[150px]">ژمارا مۆبایلێ</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">تێبینێ زێدە</TableHead>
                {(permissions.canEdit || permissions.canDelete) && <TableHead className="w-[80px] pl-[10px] h-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-none h-12">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j} className="h-10 py-1">
                        <div className="h-3 w-16 bg-muted rounded-full"></div>
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filteredWorkers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-slate-400 dark:text-slate-500 font-bold text-xs">
                    چ مێکسەر نە هاتینە دیتن ل موافقەیێ دەستەیا داتایێ دا
                  </TableCell>
                </TableRow>
              ) : paginatedWorkers.map((worker, index) => {
                const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                return (
                  <TableRow 
                    key={worker.id} 
                    className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer h-12"
                  >
                    <TableCell className="font-bold text-slate-400/40 dark:text-slate-500/30 text-[11px] pr-6 tabular-nums text-right">
                      {serialNumber}
                    </TableCell>

                    <TableCell className="h-12 py-1 text-right text-[13px] font-bold text-foreground">
                      {worker.name}
                    </TableCell>

                    <TableCell className="h-12 py-1 text-right">
                      <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-100 dark:border-sky-500/20 text-[10px] font-bold">
                        {worker.position || 'مێکسەرێ گشتی'}
                      </span>
                    </TableCell>

                    <TableCell className="h-12 py-1 text-right font-mono font-bold text-[11px] text-slate-600 dark:text-slate-400">
                      {worker.phone || 'نە دیارکری'}
                    </TableCell>

                    <TableCell className="text-right text-xs text-slate-500 h-12 py-1">
                      {worker.notes || '---'}
                    </TableCell>

                    {(permissions.canEdit || permissions.canDelete) && (
                      <TableCell className="pl-6 text-left h-12 py-1">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 flex items-center justify-center transition-colors">
                              <MoreVertical className="h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="p-1 rounded-xl border border-slate-100 dark:border-slate-800 shadow-md bg-white dark:bg-slate-900 min-w-[120px]" dir="rtl">
                            {permissions.canEdit && (
                              <DropdownMenuItem 
                                onClick={() => openEditDialog(worker)}
                                className="text-right justify-end gap-2 p-2.5 rounded-lg text-xs font-bold hover:bg-primary/5 transition-colors cursor-pointer"
                              >
                                <span>دەستکاریکردن</span>
                                <Pencil className="h-3.5 w-3.5 opacity-55" />
                              </DropdownMenuItem>
                            )}
                            {permissions.canDelete && (
                              <DropdownMenuItem 
                                onClick={() => handleDeleteWorker(worker.id)}
                                className="text-right justify-end gap-2 p-2.5 rounded-lg text-xs font-bold text-rose-500 hover:bg-rose-500/5 transition-colors cursor-pointer border-t border-slate-50 dark:border-slate-800/50 mt-1"
                              >
                                <span>ژێبرن</span>
                                <Trash2 className="h-3.5 w-3.5 opacity-80" />
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center bg-slate-50/30 dark:bg-transparent shrink-0">
            <PaginationControl 
              currentPage={currentPage} 
              totalPages={totalPages} 
              onPageChange={setCurrentPage} 
            />
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[400px] p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl" dir="rtl">
          <div className="p-8 text-center space-y-6">
            <div className="mx-auto w-20 h-20 rounded-[2rem] bg-rose-500/5 flex items-center justify-center relative">
              <div className="absolute inset-0 rounded-[2rem] bg-rose-500/5 rotate-6" />
              <div className="absolute inset-0 rounded-[2rem] bg-rose-500/5 -rotate-3" />
              <div className="relative w-14 h-14 rounded-2xl bg-rose-500/10 flex items-center justify-center">
                <Trash2 className="h-7 w-7 text-rose-500" />
              </div>
            </div>
            
            <div className="space-y-2">
              <DialogTitle className="text-lg font-black text-foreground tracking-tight">پشتڕاستکرنا ژێبرنێ</DialogTitle>
              <p className="text-[12px] text-muted-foreground font-semibold leading-relaxed px-4 opacity-70">
                ئەو مێکسەرێ تە هەلبژارتی دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی. ئەڤ کارە ناهێتە پاشگەزکرن.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="ghost" 
                onClick={() => setIsDeleteDialogOpen(false)}
                className="h-11 rounded-xl font-bold text-xs text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-all active:scale-95 cursor-pointer"
              >
                نەخێر
              </Button>
              <Button 
                onClick={confirmDelete}
                className="h-11 rounded-xl bg-rose-500 text-white font-black text-xs hover:bg-rose-600 transition-all shadow-md shadow-rose-500/10 active:scale-95 cursor-pointer"
              >
                بەڵێ، ژێببە
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
