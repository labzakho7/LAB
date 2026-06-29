import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType, addNotification } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc, getDocs, where } from 'firebase/firestore';
import { Card } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../../../components/ui/dialog";
import { cn } from "@/lib/utils";
import { Building2, Plus, Pencil, Trash2, MoreVertical, Search, Activity, Hash, ShieldCheck, CheckCircle2, ChevronRight, ChevronLeft, FileText, Clock, Wallet2, AlertCircle, Receipt, X, Camera, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { getPermissions } from '../../lib/permissions';
import { PaginationControl } from '../../../components/ui/pagination-control';
import { motion, AnimatePresence } from 'motion/react';

interface Company {
  id: string;
  name: string;
  code: string;
  notes?: string;
  logoUrl?: string;
  createdAt: any;
}

interface Sample {
  labCode: string;
  companyName: string;
  testCount: number;
  companyId?: string;
  price?: string;
  status?: string;
}

interface Payment {
  labCode: string;
  amount: number;
  status: 'paid' | 'unpaid';
}

export function CompaniesView({ 
  currentUserProfile, 
  onNavigate, 
  onEnterPortal 
}: { 
  currentUserProfile: any, 
  onNavigate?: (tab: string) => void,
  onEnterPortal?: (company: any) => void 
}) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [companyToDelete, setCompanyToDelete] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [filterUnpaidOnly, setFilterUnpaidOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const [newCompany, setNewCompany] = useState({
    name: '',
    code: '',
    notes: '',
    logoUrl: ''
  });
  const [errors, setErrors] = useState<{name?: string, code?: string}>({});

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500000) { // 500KB limit
        alert("قەبارێ وێنەی زۆرە، تکایە وێنەیەکی بچوکتر هەلبژێرە (کێمتر ژ 500KB)");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewCompany(prev => ({ ...prev, logoUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const permissions = getPermissions(currentUserProfile?.role, 'companies', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);

  // Auto-generate code when starting a new company
  useEffect(() => {
    if (isDialogOpen && !editingCompany && !newCompany.code) {
      const lastCode = companies.length > 0 
        ? Math.max(...companies.map(c => parseInt(c.code?.split('-')[1]) || 0))
        : 0;
      const nextId = (lastCode + 1).toString().padStart(3, '0');
      setNewCompany(prev => ({ ...prev, code: `COMP-${nextId}` }));
    }
    if (!isDialogOpen) {
      setErrors({});
    }
  }, [isDialogOpen, editingCompany, companies.length]);

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const q = query(collection(db, 'companies'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const companiesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Company[];
      setCompanies(companiesData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'companies');
    });

    return () => unsubscribe();
  }, [currentUserProfile?.uid]);

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const branches = currentUserProfile?.allowedBranches || [];
    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

    if (!isAdmin && branches.length === 0) {
      setSamples([]);
      setPayments([]);
      return;
    }

    // Fetch samples to calculate report and test counts
    const qSamples = isAdmin 
      ? query(collection(db, 'samples'))
      : query(collection(db, 'samples'), where('branchId', 'in', branches));

    const unsubSamples = onSnapshot(qSamples, (snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as Sample);
      setSamples(data);
    }, (error) => {
      console.error("Error fetching samples in companies view:", error);
      handleFirestoreError(error, OperationType.LIST, 'samples');
    });

    // Fetch payments to calculate active financial state
    const qPayments = isAdmin
      ? query(collection(db, 'payments'))
      : query(collection(db, 'payments'), where('branchId', 'in', branches));

    const unsubPayments = onSnapshot(qPayments, (snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as Payment);
      setPayments(data);
    }, (error) => {
      console.error("Error fetching payments in companies view:", error);
      handleFirestoreError(error, OperationType.LIST, 'payments');
    });

    return () => {
      unsubSamples();
      unsubPayments();
    };
  }, [currentUserProfile]);

  const companyStats = React.useMemo(() => {
    const stats: Record<string, { reports: number, tests: number, paid: number, unpaid: number }> = {};
    
    samples.forEach(s => {
      const company = companies.find(c => 
        (s.companyId && (c.id === s.companyId || c.name === s.companyId)) || 
        (s.companyName && (c.name === s.companyName || c.id === s.companyName || c.code === s.companyName))
      );

      const name = company ? company.name : s.companyName;
      if (!name) return;
      if (!stats[name]) stats[name] = { reports: 0, tests: 0, paid: 0, unpaid: 0 };
      
      stats[name].reports += 1;
      stats[name].tests += Number(s.testCount || 0);

      // Determine the price of the sample
      const priceStr = String((s as any).price || '0');
      const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;

      const payment = payments.find(p => p.labCode === s.labCode);
      const isPaid = payment?.status === 'paid';
      const paidAmount = payment ? (Number(payment.amount) || 0) : 0;

      if (isPaid) {
        stats[name].paid += paidAmount || numericPrice;
      } else {
        stats[name].paid += paidAmount;
        const remaining = numericPrice - paidAmount;
        stats[name].unpaid += remaining > 0 ? remaining : 0;
      }
    });
    
    return stats;
  }, [samples, payments, companies]);

  const handleAddCompany = async () => {
    const newErrors: {name?: string, code?: string} = {};
    if (!newCompany.name.trim()) newErrors.name = "ناڤێ کۆمپانیێ یێ پێتڤییە!";
    if (!newCompany.code.trim()) newErrors.code = "کۆدێ کۆمپانیێ یێ پێتڤییە!";
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      const nameQuery = query(collection(db, 'companies'), where('name', '==', newCompany.name.trim()));
      const codeQuery = query(collection(db, 'companies'), where('code', '==', newCompany.code.trim()));
      
      const [nameSnapshot, codeSnapshot] = await Promise.all([
        getDocs(nameQuery),
        getDocs(codeQuery)
      ]);

      const isDuplicateName = nameSnapshot.docs.some(doc => doc.id !== editingCompany?.id);
      const isDuplicateCode = codeSnapshot.docs.some(doc => doc.id !== editingCompany?.id);

      if (isDuplicateName) {
        setErrors(prev => ({ ...prev, name: "ئەڤ ناڤە یێ تۆمارکرییە!" }));
        return;
      }

      if (isDuplicateCode) {
        setErrors(prev => ({ ...prev, code: "ئەڤ کۆدە یێ تۆمارکرییە!" }));
        return;
      }

      if (editingCompany) {
        const companyRef = doc(db, 'companies', editingCompany.id);
        await updateDoc(companyRef, {
          ...newCompany,
          name: newCompany.name.trim(),
          code: newCompany.code.trim()
        });
        await addNotification(
          'دەستکاریکرنا کۆمپانیێ',
          `کۆمپانیا ${newCompany.name.trim()} هاتە دەستکاریکرن د سیستەمی دا`,
          'info'
        );
      } else {
        await addDoc(collection(db, 'companies'), {
          ...newCompany,
          name: newCompany.name.trim(),
          code: newCompany.code.trim(),
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.uid
        });
        await addNotification(
          'تۆمارکرنا کۆمپانیێ',
          `کۆمپانیا نوو ${newCompany.name.trim()} هاتە تۆمارکرن د سیستەمی دا`,
          'success'
        );
      }
      setNewCompany({ name: '', code: '', notes: '', logoUrl: '' });
      setErrors({});
      setEditingCompany(null);
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving company:", error);
    }
  };

  const handleDeleteCompany = async (id: string) => {
    setCompanyToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!companyToDelete) return;
    try {
      const companySnap = companies.find(c => c.id === companyToDelete);
      await deleteDoc(doc(db, 'companies', companyToDelete));
      if (companySnap) {
        await addNotification(
          'ژێبرنا کۆمپانیێ',
          `کۆمپانیا ${companySnap.name} هاتە ژێبرن ژ سیستەمی`,
          'warning'
        );
      }
      setIsDeleteDialogOpen(false);
      setCompanyToDelete(null);
    } catch (error) {
      console.error("Error deleting company:", error);
    }
  };

  const openEditDialog = (company: Company) => {
    setEditingCompany(company);
    setNewCompany({
      name: company.name,
      code: company.code,
      notes: company.notes || '',
      logoUrl: company.logoUrl || ''
    });
    setIsDialogOpen(true);
  };

  const filteredCompanies = companies.filter(c => {
    const searchLower = globalSearch.toLowerCase();
    const stats = companyStats[c.name] || { reports: 0, tests: 0, paid: 0, unpaid: 0 };
    const matchesSearch = !globalSearch || 
           c.name.toLowerCase().includes(searchLower) ||
           c.code.toLowerCase().includes(searchLower);
    const matchesUnpaid = !filterUnpaidOnly || stats.unpaid > 0;
    return matchesSearch && matchesUnpaid;
  });

  const currentCompanies = filteredCompanies;

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, filterUnpaidOnly, filteredCompanies.length]);

  const totalCompaniesCount = companies.length;
  const { totalReports, totalTests, totalPaid, totalUnpaid } = React.useMemo(() => {
    let reports = 0;
    let tests = 0;
    let paid = 0;
    let unpaid = 0;
    Object.values(companyStats).forEach((s: any) => {
      reports += s.reports || 0;
      tests += s.tests || 0;
      paid += s.paid || 0;
      unpaid += s.unpaid || 0;
    });
    return {
      totalReports: reports,
      totalTests: tests,
      totalPaid: paid,
      totalUnpaid: unpaid
    };
  }, [companyStats]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Futuristic page header card banner */}
      <div className="bg-white/80 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/50 dark:border-slate-800/85 rounded-3xl p-5 md:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex flex-col xl:flex-row xl:items-center justify-between gap-5 mb-5 shrink-0 relative overflow-hidden" dir="rtl">
        {/* Subtle decorative background glow blobs */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-primary/8 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-indigo-500/8 rounded-full blur-2xl pointer-events-none" />
        
        <div className="space-y-1.5 text-right flex-1 relative z-10">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2.5">
            <img 
              src="/images/logo26.png" 
              className="h-[28px] w-auto object-contain dark:brightness-110" 
              alt="Logo" 
              referrerPolicy="no-referrer" 
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/images/logo-1.png';
              }}
            />
            <span>تۆمارا کۆمپانیان</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
            <span>سەرەکی</span>
            <span className="opacity-40 font-normal">/</span>
            <span>رێکخستن</span>
            <span className="opacity-40 font-normal">/</span>
            <span className="text-indigo-600 dark:text-indigo-400">کۆمپانیا</span>
          </div>
        </div>

        {/* Dynamic Controls Side: Search and Register Button side-by-side */}
        <div className="flex items-center gap-3 md:gap-4 flex-wrap relative z-10">
          {/* Custom Search Box */}
          <div className="relative group w-full sm:w-[280px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 group-focus-within:scale-110 transition-all duration-250 pointer-events-none" />
            <Input
              placeholder="گەڕیان ب ناڤ، کۆد..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-11.5 pr-10 pl-4 w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-[13px] font-black text-right shadow-[0_2px_8px_rgba(0,0,0,0.015)] focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-200 outline-none"
              dir="rtl"
            />
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                setEditingCompany(null);
                setNewCompany({ name: '', code: '', notes: '', logoUrl: '' });
                setIsDialogOpen(true);
              }}
              className="h-11.5 rounded-2xl px-5.5 font-black text-xs gap-2 bg-gradient-to-l from-indigo-650 via-primary to-blue-600 hover:brightness-105 text-white shadow-[0_4px_16px_rgba(37,99,235,0.2)] dark:shadow-[0_4px_20px_rgba(99,102,241,0.15)] active:scale-[0.97] transition-all duration-200 cursor-pointer border-none"
            >
              <Plus className="h-4.5 w-4.5 stroke-[2.5px]" />
              زێدەکرنا کۆمپانیێ
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: 4 Beautiful Metric Cards for Companies overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-2.5 shrink-0">
        {[
          { label: 'کۆمپانیێن تۆمارکری', value: totalCompaniesCount.toLocaleString(), sub: 'کۆمپانیا', icon: Building2, color: 'sky', bg: 'bg-sky-500/10 dark:bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5' },
          { label: 'کۆى گشتی نمونان', value: totalReports.toLocaleString(), sub: 'نمونە', icon: FileText, color: 'indigo', bg: 'bg-indigo-500/10 dark:bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', glow: 'shadow-indigo-500/5' },
          { label: 'پارەیێ وەرگرتی', value: totalPaid.toLocaleString(), sub: 'IQD', icon: Receipt, color: 'emerald', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5' },
          { label: 'کۆى گشتی یێ پارێ نەهاتیەدان (قەرز)', value: totalUnpaid.toLocaleString(), sub: 'IQD', icon: AlertCircle, color: 'rose', bg: 'bg-rose-500/10 dark:bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', glow: 'shadow-rose-500/5' },
        ].map((item, idx) => {
          const isRoseCard = item.color === 'rose';
          const isSelected = isRoseCard && filterUnpaidOnly;

          return (
            <div
              key={idx}
              onClick={() => {
                if (isRoseCard) {
                  setFilterUnpaidOnly(!filterUnpaidOnly);
                }
              }}
              className={cn(
                "relative bg-white dark:bg-slate-900 border rounded-2xl p-2.5 py-2 flex items-center gap-3 transition-all duration-300 overflow-hidden min-h-[64px] h-auto select-none",
                isRoseCard ? "cursor-pointer hover:-translate-y-1 hover:shadow-md" : "hover:-translate-y-0.5",
                isSelected 
                  ? "ring-2 ring-rose-500 border-rose-500/40 bg-rose-500/[0.03] dark:bg-rose-500/[0.08]" 
                  : "border-slate-200/50 dark:border-slate-800/80",
                item.glow
              )}
            >
              <div className={cn("absolute bottom-0 left-0 right-0 h-1", 
                item.color === 'emerald' ? "bg-emerald-500" :
                item.color === 'sky' ? "bg-sky-500" :
                item.color === 'rose' ? (isSelected ? "bg-rose-600" : "bg-rose-500") : "bg-indigo-500"
              )} />

              <div className={cn(
                "h-9 w-9 rounded-xl flex items-center justify-center transition-all duration-300 shrink-0",
                isSelected ? "bg-rose-500 text-white" : (item.bg + " " + item.text)
              )}>
                <item.icon className="h-4.5 w-4.5" />
              </div>
              
              <div className="space-y-1 min-w-0 text-right flex-1">
                <div className="flex items-center justify-between gap-1 w-full leading-none">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block">{item.label}</span>
                  {isRoseCard && (
                    <span className={cn(
                      "text-[8px] font-black px-1.5 py-0.5 rounded-full transition-all border shrink-0",
                      isSelected 
                        ? "bg-rose-500 text-white border-rose-400" 
                        : "bg-rose-500/10 text-rose-500 border-rose-500/10 hover:bg-rose-500/20"
                    )}>
                      {isSelected ? 'چالاکە - لادان' : 'پاڵاوتن'}
                    </span>
                  )}
                </div>
                <div className="flex items-baseline justify-start gap-1">
                  <span className="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none tabular-nums">{item.value}</span>
                  <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-md p-0 overflow-hidden rounded-2xl border border-border bg-background shadow-lg" dir="rtl">
          <div className="p-6 border-b border-border bg-muted/30 text-right">
            <DialogTitle className="text-lg font-bold text-foreground">
              {editingCompany ? 'دەستکاریکرنا کۆمپانیێ' : 'تۆمارکرنا کۆمپانیێ'}
            </DialogTitle>
          </div>
          
          <div className="p-6 space-y-4 text-right">
            <div className="grid grid-cols-1 gap-4">
              {/* Logo Upload Section */}
              <div className="flex items-center gap-5 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-150 dark:border-slate-800/60 text-right">
                <div className="relative group shrink-0">
                  <div className="h-16 w-16 rounded-xl overflow-hidden border-2 border-slate-200/60 dark:border-slate-800/80 bg-white dark:bg-slate-900 flex items-center justify-center shadow-sm transition-all duration-300 group-hover:scale-[1.03] group-hover:border-primary/50">
                    {newCompany.logoUrl ? (
                      <img src={newCompany.logoUrl} alt="Preview" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-slate-400 dark:text-slate-500">
                        <Building2 className="h-6 w-6 opacity-30" />
                      </div>
                    )}
                  </div>
                  <label 
                    htmlFor="company-logo"
                    className="absolute -bottom-1 -right-1 h-6 w-6 rounded-md bg-primary text-white flex items-center justify-center shadow-md cursor-pointer hover:bg-primary/90 transition-all hover:scale-105 active:scale-95"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <input 
                      id="company-logo" 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      onChange={handleLogoChange}
                    />
                  </label>
                </div>
                <div className="text-right flex-1 select-none">
                  <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-100">لۆگۆیێ کۆمپانیێ</h4>
                  <p className="text-[9px] text-muted-foreground/60 mt-1 leading-relaxed">قەبارە دڤێت کێمتر بیت ژ 500KB</p>
                </div>
              </div>

              <div className="space-y-1.5 text-right">
                <Label className={cn("text-[12px] font-bold text-slate-400 dark:text-slate-500", errors.code && "text-rose-500")}>کۆدێ کۆمپانیێ</Label>
                <div className={cn("h-11 flex items-center justify-center rounded-xl border text-lg font-black font-mono tracking-wider transition-colors bg-slate-50 dark:bg-slate-900 border-slate-200/60 dark:border-slate-800 text-primary shadow-sm")}>
                  {newCompany.code}
                </div>
                {errors.code && <p className="text-[11px] font-medium text-rose-500">{errors.code}</p>}
              </div>

              <div className="space-y-1.5 text-right">
                <Label className={cn("text-[12px] font-bold text-slate-400 dark:text-slate-500", errors.name && "text-rose-500")}>ناڤێ کۆمپانیێ</Label>
                <Input 
                  autoFocus
                  value={newCompany.name}
                  onChange={(e) => {
                    setNewCompany({...newCompany, name: e.target.value});
                    if (errors.name) setErrors(prev => ({ ...prev, name: undefined }));
                  }}
                  className={cn("h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none", errors.name && "border-rose-500 ring-rose-500/10")} 
                  placeholder="ناڤێ کۆمپانیێ ل ڤێرێ بنڤیسە..."
                />
                {errors.name && <p className="text-[11px] font-medium text-rose-500">{errors.name}</p>}
              </div>

              <div className="space-y-1.5 text-right">
                <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">تێبینی یێن زێدە</Label>
                <Input 
                  value={newCompany.notes}
                  onChange={(e) => setNewCompany({...newCompany, notes: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                  placeholder="تێبینیێن خۆ یێن زێدە ل ڤێرێ بنڤیسە (ئەگەر هەبن)..."
                />
              </div>
            </div>
          </div>

          <div className="p-5 bg-muted/30 border-t border-border flex items-center justify-between gap-3">
            <Button 
              variant="ghost" 
              onClick={() => setIsDialogOpen(false)} 
              className="rounded-xl h-11 px-5 font-bold text-[12px] text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
            >
              پەشیمانبون
            </Button>
            <Button 
              onClick={handleAddCompany} 
              className="rounded-xl h-11 px-6 flex-1 font-bold text-sm bg-primary text-white hover:bg-primary/95 shadow-md shadow-primary/15 hover:scale-[1.01] active:scale-95 transition-all"
            >
              {editingCompany ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا کۆمپانیێ'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {filterUnpaidOnly && (
        <div className="flex items-center justify-between gap-3 bg-rose-500/[0.04] dark:bg-rose-500/[0.08] border border-rose-500/20 px-4 py-2.5 rounded-xl shrink-0 mb-3 animate-fade-in text-right">
          <div className="flex items-center gap-2">
            <div className="h-5.5 w-5.5 bg-rose-500/10 rounded-lg flex items-center justify-center">
              <AlertCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            </div>
            <span className="text-rose-600 dark:text-rose-400 text-xs font-black">
              پاڵاوتن ب کارە: تەنها ئەو کۆمپانیان نیشان بدە یێن قەرز ل سەر (پارێ نەهاتیەدان)
            </span>
          </div>
          <Button 
            variant="ghost" 
            onClick={() => setFilterUnpaidOnly(false)} 
            className="h-7 rounded-lg px-2.5 text-[10px] font-black gap-1 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-rose-500/10 cursor-pointer transition-all"
          >
            <X className="h-3.5 w-3.5 shrink-0" />
            لادانا پاڵاوتنێ (Clear)
          </Button>
        </div>
      )}

      {/* Main Data Table Area aligned with SamplesView */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ناڤێ کۆمپانیێ</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[200px]">چالاکی و ڕاپۆرت</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">بارودۆخێ دارایی</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[140px]">کۆدێ کۆمپانیێ</TableHead>
                {(permissions.canEdit || permissions.canDelete) && <TableHead className="w-[80px] pl-6 h-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10 h-12">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j} className="h-10 py-1">
                        <div className="h-3 w-16 bg-muted rounded-full"></div>
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filteredCompanies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-slate-400 dark:text-slate-500 font-bold text-xs">
                    هیچ کۆمپانیەک نەهاتیە تۆمارکرن
                  </TableCell>
                </TableRow>
              ) : currentCompanies.map((company, index) => {
                const stats = companyStats[company.name] || { reports: 0, tests: 0, paid: 0, unpaid: 0 };
                const absoluteIndex = companies.findIndex(c => c.id === company.id);
                const serialNumber = companies.length - absoluteIndex;
                
                return (
                  <TableRow 
                    key={company.id} 
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors border-border/10 group h-12"
                  >
                    <TableCell className="font-bold text-slate-400/40 dark:text-slate-500/30 text-[11px] pr-6 tabular-nums text-right">
                      {serialNumber}
                    </TableCell>
                    
                    <TableCell className="h-12 py-1">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0 text-slate-400 dark:text-slate-500 group-hover:border-primary/20 group-hover:text-primary transition-all">
                          {company.logoUrl ? (
                            <img src={company.logoUrl} alt={company.name} className="h-full w-full object-cover" />
                          ) : (
                            <Building2 className="h-4 w-4" />
                          )}
                        </div>
                        <div className="flex flex-col leading-tight text-right">
                          <span className="font-semibold text-foreground text-[13px] tracking-tight">{company.name}</span>
                          <span className="text-[10px] text-muted-foreground/60">
                            هاتە زێدەکرن: {company.createdAt ? company.createdAt.toDate().toLocaleDateString('ku-IQ') : '---'}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-center h-12 py-1">
                      <div className="inline-flex items-center gap-3 bg-slate-50 dark:bg-slate-900 px-3 py-1 rounded-lg border border-slate-200/40 dark:border-slate-800/60 shadow-sm">
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] font-black text-foreground tabular-nums tracking-tight leading-none">{stats.reports}</span>
                          <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider leading-none mt-1">نمونە</span>
                        </div>
                        <div className="w-px h-5 bg-slate-200 dark:bg-slate-800" />
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] font-black text-foreground tabular-nums tracking-tight leading-none">{stats.tests}</span>
                          <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider leading-none mt-1">پشکنین</span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-right px-6 h-12 py-1">
                      <div className="flex flex-col items-end leading-tight tabular-nums font-semibold text-[12px]">
                        <span className="text-emerald-600">+{stats.paid.toLocaleString()} IQD</span>
                        <span className="text-rose-500/80">-{stats.unpaid.toLocaleString()} IQD</span>
                      </div>
                    </TableCell>

                    <TableCell className="text-center h-12 py-1">
                      <div className="inline-block px-3 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[11px] font-mono font-bold text-primary">
                        {company.code}
                      </div>
                    </TableCell>
                    
                    {(permissions.canEdit || permissions.canDelete) && (
                      <TableCell className="pl-6 text-left h-12 py-1">
                        <div className="flex items-center justify-end gap-1.5">
                          {onEnterPortal && (
                            <Button 
                              onClick={() => onEnterPortal(company)}
                              variant="ghost" 
                              size="sm" 
                              className="h-8 px-2.5 rounded-lg text-primary hover:bg-primary/5 hover:text-primary transition-all flex items-center gap-1.5 text-[11px] font-bold cursor-pointer border border-primary/10 hover:border-primary/20 bg-primary/5"
                              title="چوونا ژوورا کۆمپانیایێ"
                            >
                              <span>چوونە ژوور</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 flex items-center justify-center transition-colors">
                                <MoreVertical className="h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="rounded-xl p-1 min-w-[160px] shadow-lg border border-slate-100 dark:border-slate-800 bg-background" dir="rtl">
                              {onEnterPortal && (
                                <DropdownMenuItem 
                                  onClick={() => onEnterPortal(company)} 
                                  className="text-right justify-end gap-2.5 p-2 rounded-lg text-[12px] font-bold text-primary transition-colors cursor-pointer hover:bg-primary/5"
                                >
                                  <span>چوونا ژوورا کۆمپانیایێ</span>
                                  <ExternalLink className="h-4 w-4 opacity-70 shrink-0 text-primary" />
                                </DropdownMenuItem>
                              )}
                              {permissions.canEdit && (
                                <DropdownMenuItem 
                                  onClick={() => openEditDialog(company)} 
                                  className="text-right justify-end gap-2.5 p-2 rounded-lg text-[12px] font-bold transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900"
                                >
                                  <span>دەستکاریکرن</span>
                                  <Pencil className="h-4 w-4 opacity-70 shrink-0 text-slate-400" />
                                </DropdownMenuItem>
                              )}
                            {permissions.canDelete && (
                              <DropdownMenuItem 
                                onClick={() => handleDeleteCompany(company.id)} 
                                className="text-right justify-end gap-2.5 p-2 rounded-lg text-[12px] font-bold text-rose-500 transition-colors cursor-pointer hover:bg-rose-50/50 dark:hover:bg-rose-950/20"
                              >
                                <span>ژێبرن</span>
                                <Trash2 className="h-4 w-4 opacity-70 shrink-0 text-rose-500" />
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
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
        <DialogContent className="sm:max-w-[380px] p-0 overflow-hidden rounded-2xl border border-slate-200/50 dark:border-slate-800/80 shadow-lg bg-background" dir="rtl">
          <div className="p-6 text-center space-y-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center">
              <Trash2 className="h-7 w-7 text-rose-500" />
            </div>
            
            <div className="space-y-2">
              <DialogTitle className="text-lg font-bold text-foreground tracking-tight">پشتڕاستکرنا ژێبرنێ</DialogTitle>
              <p className="text-[13px] text-muted-foreground font-medium leading-relaxed px-2 opacity-75">
                ئەو کۆمپانیا تە هەلبژارتی دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی دگەڵ هەمی داتایێن گرێدای. ئەڤ کارە ناهێتە پاشگەزکرن.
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

