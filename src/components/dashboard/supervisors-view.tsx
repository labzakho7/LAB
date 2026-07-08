import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { Card, CardContent } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { PaginationControl } from '../../../components/ui/pagination-control';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../../../components/ui/dialog";
import { cn } from "@/lib/utils";
import { Plus, Search, UserCheck, Pencil, Trash2, MoreVertical, ChevronLeft, ChevronRight, UserCog2, User, AtSign, Hash, ShieldCheck, Activity, Layers } from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { getPermissions } from '../../lib/permissions';
import { Supervisor } from '../../types/dashboard';

import { motion } from "motion/react";

export function SupervisorsView({ currentUserProfile }: { currentUserProfile: any }) {
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSupervisor, setEditingSupervisor] = useState<Supervisor | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [supervisorToDelete, setSupervisorToDelete] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [newSupervisor, setNewSupervisor] = useState({
    name: '',
    code: '',
    notes: ''
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const permissions = getPermissions(currentUserProfile?.role, 'supervisors', currentUserProfile?.permissions);

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const q = query(collection(db, 'supervisors'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const supervisorsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Supervisor[];
      setSupervisors(supervisorsData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching supervisors:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUserProfile]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const generateCode = () => {
    const prefix = 'DIR-';
    if (supervisors.length === 0) return prefix + '1';
    
    const codes = supervisors.map(s => {
      const numPart = s.code.startsWith(prefix) ? s.code.slice(prefix.length) : s.code;
      return parseInt(numPart);
    }).filter(c => !isNaN(c));
    
    if (codes.length === 0) return prefix + '1';
    return prefix + (Math.max(...codes) + 1).toString();
  };

  const handleAddSupervisor = async () => {
    try {
      if (!newSupervisor.name) return;

      const supervisorData = {
        name: newSupervisor.name,
        code: newSupervisor.code || generateCode(),
        notes: newSupervisor.notes || ''
      };

      if (editingSupervisor) {
        await updateDoc(doc(db, 'supervisors', editingSupervisor.id), {
          ...supervisorData,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'supervisors'), {
          ...supervisorData,
          createdAt: serverTimestamp()
        });
      }

      setNewSupervisor({ name: '', code: '', notes: '' });
      setEditingSupervisor(null);
      setIsDialogOpen(false);
    } catch (error) {
      handleFirestoreError(error, editingSupervisor ? OperationType.UPDATE : OperationType.CREATE, 'supervisors');
    }
  };

  const handleDeleteSupervisor = async () => {
    if (!supervisorToDelete) return;
    try {
      await deleteDoc(doc(db, 'supervisors', supervisorToDelete));
      setIsDeleteDialogOpen(false);
      setSupervisorToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'supervisors');
    }
  };

  const openEditDialog = (supervisor: Supervisor) => {
    setEditingSupervisor(supervisor);
    setNewSupervisor({
      name: supervisor.name,
      code: supervisor.code,
      notes: supervisor.notes || ''
    });
    setIsDialogOpen(true);
  };

  const handleSelectDelete = (id: string) => {
    setSupervisorToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const filteredSupervisors = supervisors.filter(supervisor => 
    supervisor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    supervisor.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredSupervisors.length / itemsPerPage);
  const paginatedSupervisors = filteredSupervisors.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalCount = supervisors.length;
  const notesCount = supervisors.filter(s => s.notes && s.notes.trim() !== '').length;
  const noNotesCount = totalCount - notesCount;
  const latestName = supervisors.length > 0 ? supervisors[0]?.name : 'نەهاتییە دیارکرن';

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Kurdish Header breadcrumbs & Controls matching the OverviewView */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <UserCog2 className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>سەرپەرشتیارێن تاقیگەهێ</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span>رێکخستن کارگێری</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">سەرپەرشتیار</span>
          </div>
        </div>

        {/* Dynamic Controls Side */}
        <div className="flex items-center gap-3.5 flex-wrap">
          <div className="relative group w-[280px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="گەڕیان ب ناڤ، کۆد..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                setEditingSupervisor(null);
                setNewSupervisor({ name: '', code: generateCode(), notes: '' });
                setIsDialogOpen(true);
              }}
              className="h-11 rounded-xl px-5 font-black text-xs gap-1.5 bg-primary hover:bg-primary/95 text-white shadow-sm active:scale-95 transition-all cursor-pointer border-none"
            >
              <Plus className="h-4 w-4" />
              زێدەکرنا سەرپەرشتیاری
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: Clean and Simple Metric Cards Area */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 shrink-0">
        {[
          { label: 'کۆما سەرپەرشتیاران', value: totalCount.toLocaleString(), sub: 'سەرپەرشتیار', icon: UserCog2, bg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
          { label: 'پسپۆڕی دیارکری', value: notesCount.toLocaleString(), sub: 'ئەندازیار', icon: Layers, bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' },
          { label: 'سەرپەرشتیارێن گشتی', value: noNotesCount.toLocaleString(), sub: 'کەس', icon: Activity, bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-450' },
          { label: 'نووترین ئەندام', value: latestName, sub: 'تۆمار', icon: ShieldCheck, bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-450', isStringValue: true },
        ].map((item, idx) => (
          <motion.div
            key={idx}
            whileHover={{ y: -2 }}
            className="bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-xl p-4 flex items-center justify-between gap-4 shadow-sm"
          >
            <div className="text-right space-y-1 flex-1 min-w-0">
              <h4 className="text-slate-400 dark:text-slate-500 font-bold text-[11px] uppercase tracking-wide truncate">{item.label}</h4>
              <div className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-none font-sans flex items-baseline gap-1">
                <span className={cn(
                  "font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none truncate",
                  item.isStringValue ? "text-xs" : "text-base"
                )}>{item.value}</span>
                {!item.isStringValue && <span className="text-[10px] font-bold text-slate-400">{item.sub}</span>}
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

      {/* SECTION 3: Add / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-md p-0 overflow-hidden rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-background shadow-lg" dir="rtl">
          <div className="p-6 border-b border-slate-200/60 dark:border-slate-800 bg-muted/30 text-right">
            <DialogTitle className="text-lg font-bold text-foreground">
              {editingSupervisor ? 'دەستکاریکرنا سەرپەرشتیاری' : 'تۆمارکرنا سەرپەرشتیاری'}
            </DialogTitle>
          </div>
          
          <div className="p-6 space-y-4 text-right">
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1.5 text-right">
                <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">کۆدێ سەرپەرشتیاری</Label>
                <div className="h-11 flex items-center justify-center bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800 text-base font-bold font-mono text-primary shadow-xs">
                  {newSupervisor.code}
                </div>
              </div>

              <div className="space-y-1.5 text-right">
                <Label htmlFor="super-name" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">ناڤێ سەرپەرشتیاری</Label>
                <Input 
                  id="super-name"
                  autoFocus
                  value={newSupervisor.name}
                  onChange={(e) => setNewSupervisor({...newSupervisor, name: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                  placeholder="ناڤێ سەرپەرشتیاری ل ڤێرێ بنڤیسە..."
                />
              </div>

              <div className="space-y-1.5 text-right">
                <Label htmlFor="super-notes" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">پسپۆری یان تێبینی یێن زێدە</Label>
                <Input 
                  id="super-notes"
                  value={newSupervisor.notes}
                  onChange={(e) => setNewSupervisor({...newSupervisor, notes: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                  placeholder="پسپۆری ل ڤێرێ بنڤیسە..."
                />
              </div>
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
              onClick={handleAddSupervisor} 
              className="rounded-xl h-11 px-6 flex-1 font-bold text-sm bg-primary text-white hover:bg-primary/95 shadow-md shadow-primary/15 hover:scale-[1.01] active:scale-95 transition-all"
            >
              {editingSupervisor ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا سەرپەرشتیاری'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* SECTION 4: Main Table Area */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[120px]">کۆدێ ناسنامێ</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ناڤێ سەرپەرشتیاری</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">تێبینی یێن زێدە</TableHead>
                {(permissions.canEdit || permissions.canDelete) && <TableHead className="w-[80px] pl-[10px] h-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-none h-12">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <TableCell key={j} className="h-10 py-1">
                        <div className="h-3 w-16 bg-muted rounded-full"></div>
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filteredSupervisors.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-slate-400 dark:text-slate-500 font-bold text-xs">
                    چ سەرپەرشتیار نە هاتینە دیتن
                  </TableCell>
                </TableRow>
              ) : paginatedSupervisors.map((supervisor, index) => {
                const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                return (
                  <TableRow 
                    key={supervisor.id} 
                    className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer h-12"
                  >
                    <TableCell className="font-bold text-slate-400/40 dark:text-slate-500/30 text-[11px] pr-6 tabular-nums text-right">
                      {serialNumber}
                    </TableCell>

                    <TableCell className="h-12 py-1">
                      <span className="text-[12px] font-mono font-black text-primary">
                        {supervisor.code}
                      </span>
                    </TableCell>

                    <TableCell className="h-12 py-1 text-right text-[13px] font-semibold text-foreground">
                      {supervisor.name}
                    </TableCell>

                    <TableCell className="text-right text-xs text-slate-500 h-12 py-1">
                      {supervisor.notes || 'تێبینی نە هاتینە تۆمارکرن'}
                    </TableCell>

                    {(permissions.canEdit || permissions.canDelete) && (
                      <TableCell className="pl-6 text-left h-12 py-1" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-start gap-1">
                          {permissions.canEdit && (
                            <Button
                              onClick={() => openEditDialog(supervisor)}
                              variant="ghost"
                              size="icon"
                              className="h-7.5 w-7.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 dark:text-indigo-400 transition-colors cursor-pointer border border-indigo-500/10"
                              title="دەستکاریکرن"
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          )}
                          {permissions.canDelete && (
                            <Button
                              onClick={() => handleSelectDelete(supervisor.id)}
                              variant="ghost"
                              size="icon"
                              className="h-7.5 w-7.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 dark:text-rose-400 transition-colors cursor-pointer border border-rose-500/10"
                              title="ژێبرن"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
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
                ئەو سەرپەرشتیارێ تە هەلبژارتی دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی. ئەڤ کارە ناهێتە پاشگەزکرن.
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
                onClick={handleDeleteSupervisor}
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
