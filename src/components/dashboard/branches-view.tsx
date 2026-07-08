import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc, where } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { PaginationControl } from '../../../components/ui/pagination-control';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../../components/ui/dialog";
import { cn } from "@/lib/utils";
import { 
  Plus, 
  Search, 
  Pencil, 
  Trash2, 
  MoreVertical,
  Building2,
  MapPin,
  Hash,
  User,
  Phone,
  ShieldCheck,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { getPermissions } from '../../lib/permissions';
import { motion } from "framer-motion";

interface Branch {
  id: string;
  code: string;
  name: string;
  location: string;
  phone?: string;
  email?: string;
  manager?: string;
  status: 'active' | 'inactive';
  createdAt: any;
}

export function BranchesView({ currentUserProfile }: { currentUserProfile: any }) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<string | null>(null);
  
  const [newBranch, setNewBranch] = useState({
    code: '',
    name: '',
    location: '',
    phone: '',
    email: '',
    manager: '',
    status: 'active' as 'active' | 'inactive'
  });

  const permissions = getPermissions(currentUserProfile?.role, 'branches', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const branches = currentUserProfile?.allowedBranches || [];

    if (!isAdmin && branches.length === 0) {
      setBranches([]);
      setLoading(false);
      return;
    }

    let q = query(collection(db, 'branches'), orderBy('createdAt', 'desc'));
    
    if (!isAdmin) {
      q = query(collection(db, 'branches'), where('__name__', 'in', branches));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const branchesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Branch[];
      setBranches(branchesData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'branches');
    });

    return () => unsubscribe();
  }, [currentUserProfile?.uid]);

  const handleAddBranch = async () => {
    if (!newBranch.name || !newBranch.location) return;

    try {
      if (editingBranch) {
        const branchRef = doc(db, 'branches', editingBranch.id);
        await updateDoc(branchRef, {
          ...newBranch,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'branches'), {
          ...newBranch,
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.uid
        });
      }

      setNewBranch({ code: '', name: '', location: '', phone: '', email: '', manager: '', status: 'active' });
      setEditingBranch(null);
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving branch:", error);
    }
  };

  const handleDeleteBranch = async (id: string) => {
    setBranchToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!branchToDelete) return;
    try {
      await deleteDoc(doc(db, 'branches', branchToDelete));
      setIsDeleteDialogOpen(false);
      setBranchToDelete(null);
    } catch (error) {
      console.error("Error deleting branch:", error);
    }
  };

  const openEditDialog = (branch: Branch) => {
    setEditingBranch(branch);
    setNewBranch({
      code: branch.code || '',
      name: branch.name,
      location: branch.location,
      phone: branch.phone || '',
      email: branch.email || '',
      manager: branch.manager || '',
      status: branch.status
    });
    setIsDialogOpen(true);
  };

  const filteredBranchesList = branches.filter(b => {
    const searchLower = globalSearch.toLowerCase();
    return !globalSearch || 
           b.name.toLowerCase().includes(searchLower) ||
           b.location.toLowerCase().includes(searchLower) ||
           (b.code && b.code.toLowerCase().includes(searchLower));
  });

  const currentBranches = filteredBranchesList;

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, filteredBranchesList.length]);

  const totalBranchesCount = branches.length;
  const activeBranchesCount = branches.filter(b => b.status === 'active').length;
  const inactiveBranchesCount = branches.filter(b => b.status === 'inactive').length;
  const managersCount = new Set(branches.map(b => b.manager).filter(Boolean)).size;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Kurdish Header breadcrumbs & Controls matching the style guidelines */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <MapPin className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>لقێن تاقیگەهێ</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span>رێکخستن</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">لق</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3.5 flex-wrap">
          {/* Custom Search Box */}
          <div className="relative group w-[280px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="گەڕیان ب ناڤ، کۆد..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                setEditingBranch(null);
                setNewBranch({ code: '', name: '', location: '', phone: '', email: '', manager: '', status: 'active' });
                setIsDialogOpen(true);
              }}
              className="h-11 rounded-xl px-5 font-black text-xs gap-1.5 bg-primary hover:bg-primary/95 text-white shadow-sm active:scale-95 transition-all cursor-pointer border-none"
            >
              <Plus className="h-4 w-4" />
              زێدەکرنا لقی
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: Clean and Simple Metric Cards Area */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 shrink-0">
        {[
          { label: 'کۆما لقان', value: totalBranchesCount.toLocaleString(), sub: 'لق', icon: MapPin, bg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
          { label: 'لقێن چالاک', value: activeBranchesCount.toLocaleString(), sub: 'چالاک', icon: ShieldCheck, bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-450' },
          { label: 'لقێن نەچالاک', value: inactiveBranchesCount.toLocaleString(), sub: 'نەچالاک', icon: Trash2, bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-450' },
          { label: 'رێڤەبەرێن لقان', value: managersCount.toLocaleString(), sub: 'رێڤەبەر', icon: User, bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' },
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

      {/* Add / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-md p-0 overflow-hidden rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-background shadow-lg" dir="rtl">
          <div className="p-6 border-b border-slate-200/60 dark:border-slate-800 bg-muted/30 text-right">
            <DialogTitle className="text-lg font-bold text-foreground">
              {editingBranch ? 'دەستکاریکرنا لقی' : 'تۆمارکرنا لقی'}
            </DialogTitle>
          </div>
          
          <div className="p-6 space-y-4 text-right">
            <div className="grid grid-cols-1 gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 text-right">
                  <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">کۆدێ لقی</Label>
                  <Input 
                    value={newBranch.code}
                    onChange={(e) => setNewBranch({...newBranch, code: e.target.value})}
                    className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none font-mono text-primary" 
                    placeholder="BR-000"
                  />
                </div>
                <div className="space-y-1.5 text-right">
                  <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">ناڤێ لقی</Label>
                  <Input 
                    autoFocus
                    value={newBranch.name}
                    onChange={(e) => setNewBranch({...newBranch, name: e.target.value})}
                    className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                    placeholder="ناڤێ لقی بنڤیسە..."
                  />
                </div>
              </div>

              <div className="space-y-1.5 text-right">
                <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">ناڤنیشان</Label>
                <Input 
                  value={newBranch.location}
                  onChange={(e) => setNewBranch({...newBranch, location: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                  placeholder="جهێ لقی بنڤیسە..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 text-right">
                  <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">رێڤەبەری</Label>
                  <Input 
                    value={newBranch.manager}
                    onChange={(e) => setNewBranch({...newBranch, manager: e.target.value})}
                    className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                    placeholder="ناڤێ رێڤەبەری..."
                  />
                </div>
                <div className="space-y-1.5 text-right">
                  <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">ژمارا تەلەفۆنا</Label>
                  <Input 
                    value={newBranch.phone}
                    onChange={(e) => setNewBranch({...newBranch, phone: e.target.value})}
                    className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none font-mono" 
                    placeholder="0750XXXXXXX"
                  />
                </div>
              </div>

              <div className="space-y-1.5 text-right">
                <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">بارودۆخێ لقی</Label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800">
                  <Button 
                    type="button"
                    variant={newBranch.status === 'active' ? 'secondary' : 'ghost'}
                    className={cn(
                      "rounded-lg h-9 text-xs font-bold transition-all",
                      newBranch.status === 'active' ? "bg-white dark:bg-slate-800 shadow-xs text-emerald-600 dark:text-emerald-400" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    )}
                    onClick={() => setNewBranch({...newBranch, status: 'active'})}
                  >
                    چالاک
                  </Button>
                  <Button 
                    type="button"
                    variant={newBranch.status === 'inactive' ? 'secondary' : 'ghost'}
                    className={cn(
                      "rounded-lg h-9 text-xs font-bold transition-all",
                      newBranch.status === 'inactive' ? "bg-white dark:bg-slate-800 shadow-xs text-rose-600 dark:text-rose-400" : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    )}
                    onClick={() => setNewBranch({...newBranch, status: 'inactive'})}
                  >
                    نەچالاک
                  </Button>
                </div>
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
              onClick={handleAddBranch} 
              className="rounded-xl h-11 px-6 flex-1 font-bold text-sm bg-primary text-white hover:bg-primary/95 shadow-md shadow-primary/15 hover:scale-[1.01] active:scale-95 transition-all"
            >
              {editingBranch ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا لقی'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>


      {/* Main Table Area */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[100px]">کۆدێ لقی</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ناڤێ لقی</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ناڤنیشان</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">رێڤەبەری</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[120px]">بارودۆخ</TableHead>
                {(permissions.canEdit || permissions.canDelete) && <TableHead className="w-[80px] pl-[10px] h-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10 h-12">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <TableCell key={j} className="h-10 py-1">
                        <div className="h-3 w-16 bg-muted rounded-full"></div>
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filteredBranchesList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-slate-400 dark:text-slate-500 font-bold text-xs">
                    هیچ لقەک نەهاتیە دیتن
                  </TableCell>
                </TableRow>
              ) : currentBranches.map((b, index) => {
                const serialNumber = index + 1;
                return (
                  <TableRow 
                    key={b.id} 
                    className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer h-12"
                  >
                    <TableCell className="font-bold text-slate-400/40 dark:text-slate-500/30 text-[11px] pr-6 tabular-nums text-right">
                      {serialNumber}
                    </TableCell>

                    <TableCell className="h-12 py-1">
                      <span className="text-[12px] font-mono font-black text-primary">
                        {b.code || 'BR-00'}
                      </span>
                    </TableCell>

                    <TableCell className="h-12 py-1 text-right text-[13px] font-semibold text-foreground">
                      {b.name}
                    </TableCell>

                    <TableCell className="text-right text-xs text-slate-500 h-12 py-1">
                      {b.location}
                    </TableCell>

                    <TableCell className="text-right text-xs text-slate-500 font-semibold h-12 py-1">
                      <div className="flex flex-col leading-tight">
                        <span>{b.manager || 'دیار نەکریە'}</span>
                        {b.phone && <span className="text-[10px] text-slate-400 font-mono tracking-tight font-normal">{b.phone}</span>}
                      </div>
                    </TableCell>

                    <TableCell className="text-center h-12 py-1">
                      {b.status === 'active' ? (
                        <span className="text-[12px] font-black text-emerald-600 dark:text-emerald-450">چالاک</span>
                      ) : (
                        <span className="text-[12px] font-black text-rose-500">نەچالاک</span>
                      )}
                    </TableCell>

                    {(permissions.canEdit || permissions.canDelete) && (
                      <TableCell className="pl-6 text-left h-12 py-1" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-start gap-1">
                          {permissions.canEdit && (
                            <Button
                              onClick={() => openEditDialog(b)}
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
                              onClick={() => handleDeleteBranch(b.id)}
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
      </div>

      {/* Delete Confirmation */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-[380px] p-0 overflow-hidden rounded-2xl border border-slate-200/50 dark:border-slate-800/80 shadow-lg bg-background" dir="rtl">
          <div className="p-6 text-center space-y-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-rose-5/5 flex items-center justify-center relative">
              <div className="absolute inset-0 rounded-full bg-rose-500/10 rotate-6" />
              <div className="absolute inset-0 rounded-full bg-rose-500/10 -rotate-3" />
              <div className="relative w-12 h-12 rounded-full bg-rose-500/20 flex items-center justify-center">
                <Trash2 className="h-6 w-6 text-rose-500" />
              </div>
            </div>
            
            <div className="space-y-2">
              <DialogTitle className="text-lg font-bold text-foreground tracking-tight">پشتڕاستکرنا ژێبرنێ</DialogTitle>
              <p className="text-[13px] text-muted-foreground font-medium leading-relaxed px-2 opacity-75">
                ئەو لقێ تە هەلبژارتی دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی. هەمی داتایێن گرێدای ب ڤی لقی ڤە دێ هێنە ژێبرن. ئەڤ کارە ناهێتە پاشگەزکرن.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="ghost" 
                onClick={() => setIsDeleteDialogOpen(false)}
                className="h-11 rounded-xl font-bold text-[13px] text-muted-foreground hover:bg-muted transition-all active:scale-95"
              >
                نەخێر
              </Button>
              <Button 
                onClick={confirmDelete}
                className="h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-[13px] transition-all shadow-md shadow-rose-500/15 active:scale-95"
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
