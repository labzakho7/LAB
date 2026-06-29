import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType, addNotification } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, where, getDocs, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../../components/ui/dialog";
import { cn, isZakhoBranch } from "@/lib/utils";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { 
  Plus, 
  Search, 
  DollarSign, 
  Calendar, 
  Hash, 
  Building2,
  Pencil,
  Trash2,
  AlertCircle,
  MoreVertical,
  Wallet2,
  CheckCircle2,
  XCircle,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  Minimize2,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from "motion/react";
import { getPermissions } from '../../lib/permissions';
import { PaginationControl } from '../../../components/ui/pagination-control';
import { toast } from 'sonner';

interface Payment {
  id: string;
  labCode: string;
  receiptNumber?: string;
  amount: number;
  currency: 'IQD' | 'USD';
  paymentDate: string;
  status: 'paid' | 'unpaid';
  notes?: string;
  branchId?: string;
  createdAt: any;
}

interface Sample {
  id: string;
  labCode: string;
  receivedDate: string;
  companyName: string;
  projectName?: string;
  testName: string;
  branchCode?: string;
  branchId?: string;
  price?: string;
  status?: string;
  resultName?: string;
}

interface Result {
  id: string;
  labCode: string;
  resultValue?: string;
  resultName?: string;
  createdAt?: any;
}

export function AccountingView({ 
  currentUserProfile,
  sidebarOpen,
  setSidebarOpen
}: { 
  currentUserProfile: any,
  sidebarOpen?: boolean,
  setSidebarOpen?: (open: boolean) => void
}) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [searchCode, setSearchCode] = useState('');
  const [foundSample, setFoundSample] = useState<Sample | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('unpaid');
  const [globalSearch, setGlobalSearch] = useState('');
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<string | null>(null);
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [newPayment, setNewPayment] = useState({
    labCode: '',
    receiptNumber: '',
    amount: '',
    currency: 'IQD' as 'IQD' | 'USD',
    paymentDate: new Date().toISOString().split('T')[0],
    status: 'paid' as 'paid' | 'unpaid',
    branchId: '',
    notes: ''
  });

  const permissions = getPermissions(currentUserProfile?.role, 'accounting', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);
  const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const branches = currentUserProfile?.allowedBranches || [];

    let qPayments = query(collection(db, 'payments'));
    let qSamples = query(collection(db, 'samples'));
    let qResults = query(collection(db, 'results'));

    if (!isAdmin && branches.length > 0) {
      qPayments = query(collection(db, 'payments'), where('branchId', 'in', branches));
      qSamples = query(collection(db, 'samples'), where('branchId', 'in', branches));
      qResults = query(collection(db, 'results'), where('branchId', 'in', branches));
    }

    const unsubPayments = onSnapshot(qPayments, (snapshot) => {
      const paymentsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Payment[];
      setPayments(paymentsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments');
    });

    const unsubSamples = onSnapshot(qSamples, (snapshot) => {
      const samplesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Sample[];
      setSamples(samplesData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'samples');
    });

    const unsubResults = onSnapshot(qResults, (snapshot) => {
      const resultsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Result[];
      setResults(resultsData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'results');
      setLoading(false);
    });

    return () => {
      unsubPayments();
      unsubSamples();
      unsubResults();
    };
  }, [currentUserProfile?.uid, currentUserProfile?.role, JSON.stringify(currentUserProfile?.allowedBranches)]);

  const handleSearchSample = async (codeOverride?: string) => {
    const code = codeOverride || searchCode;
    if (!code) return;
    
    // Better to search state to avoid permission errors and keep it simple
    const found = samples.find(s => s.labCode === code.trim());
    if (found) {
      setFoundSample(found);
      
      setNewPayment(prev => ({ ...prev, amount: '' }));
      
      let price = found.price || '';
      
      if (!price) {
        const resultQ = query(collection(db, 'results'), where('labCode', '==', found.labCode));
        // Note: resultQ might still need branch filter for non-admins if results are branch-restricted
        // but if canView results is granted, searching by labCode is usually okay if we filter by branch.
        let filteredResultQ = resultQ;
        if (currentUserProfile?.role !== 'admin' && currentUserProfile?.allowedBranches && currentUserProfile.allowedBranches.length > 0) {
          filteredResultQ = query(resultQ, where('branchId', 'in', currentUserProfile.allowedBranches));
        }
        
        const resultSnapshot = await getDocs(filteredResultQ).catch(err => {
          handleFirestoreError(err, OperationType.GET, 'results');
          throw err;
        });
        if (!resultSnapshot.empty) {
          price = resultSnapshot.docs[0].data().resultValue || '';
        }
      }
      
      if (price) {
        price = String(price).replace(/[^0-9.]/g, '');
      }
      
      setNewPayment(prev => ({ 
        ...prev, 
        labCode: found.labCode,
        branchId: found.branchId || '',
        amount: price
      }));
    } else {
      setFoundSample(null);
      if (!codeOverride) toast.error("ئەڤ کۆدە نەهاتە دیتن یان تە دەستهەلات نینە!");
    }
  };

  const handleAddPayment = async () => {
    if (!newPayment.labCode || !newPayment.amount || !newPayment.branchId) return;

    try {
      const q = query(
        collection(db, 'payments'), 
        where('branchId', '==', newPayment.branchId),
        where('labCode', '==', newPayment.labCode)
      );
      
      const snapshot = await getDocs(q).catch(err => {
        handleFirestoreError(err, OperationType.GET, 'payments');
        throw err;
      });
      const isDuplicate = snapshot.docs.some(doc => doc.id !== editingPayment?.id);

      if (isDuplicate) {
        setDuplicateError("ئەڤ پارەدانە یا تۆمارکرییە بۆ ڤی کۆدی!");
        return;
      }

      setDuplicateError(null);

      if (editingPayment) {
        const paymentRef = doc(db, 'payments', editingPayment.id);
        await updateDoc(paymentRef, {
          ...newPayment,
          amount: parseFloat(newPayment.amount)
        }).catch(err => handleFirestoreError(err, OperationType.UPDATE, `payments/${editingPayment.id}`));
        await addNotification(
          'دەستکاریکرنا پارەدانێ',
          `پێزانینێن پارەدانا کۆدێ ${newPayment.labCode} ب کوژمێ ${newPayment.amount} ${newPayment.currency} هاتنە نووکرن`,
          'info',
          newPayment.branchId
        );
      } else {
        await addDoc(collection(db, 'payments'), {
          ...newPayment,
          amount: parseFloat(newPayment.amount),
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.uid
        }).catch(err => handleFirestoreError(err, OperationType.CREATE, 'payments'));
        await addNotification(
          'تۆمارکرنا پارەدانێ',
          `پارەدانەکا نوو بۆ کۆدێ ${newPayment.labCode} ب کوژمێ ${newPayment.amount} ${newPayment.currency} هاتە تۆمارکرن`,
          'success',
          newPayment.branchId
        );
      }
      setNewPayment({ labCode: '', receiptNumber: '', amount: '', currency: 'IQD', paymentDate: new Date().toISOString().split('T')[0], status: 'paid', branchId: '', notes: '' });
      setFoundSample(null);
      setSearchCode('');
      setEditingPayment(null);
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving payment:", error);
    }
  };

  const handleDeletePayment = async (id: string) => {
    setPaymentToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!paymentToDelete) return;
    try {
      const paymentSnap = payments.find(p => p.id === paymentToDelete);
      await deleteDoc(doc(db, 'payments', paymentToDelete));
      if (paymentSnap) {
        await addNotification(
          'ژێبرنا پارەدانێ',
          `پارەدانا کۆدێ ${paymentSnap.labCode} ب کوژمێ ${paymentSnap.amount} ${paymentSnap.currency} هاتە ژێبرن`,
          'warning',
          paymentSnap.branchId
        );
      }
      setIsDeleteDialogOpen(false);
      setPaymentToDelete(null);
    } catch (error) {
      console.error("Error deleting payment:", error);
    }
  };

  const openEditDialog = (payment: Payment) => {
    setEditingPayment(payment);
    setNewPayment({
      labCode: payment.labCode,
      receiptNumber: payment.receiptNumber || '',
      amount: payment.amount.toString(),
      currency: payment.currency || 'IQD',
      paymentDate: payment.paymentDate,
      status: payment.status || 'paid',
      notes: payment.notes || '',
      branchId: payment.branchId || ''
    });
    setSearchCode(payment.labCode);
    handleSearchSample(payment.labCode);
    setIsDialogOpen(true);
  };

  const allLabCodes = Array.from(new Set([
    ...samples.map(s => s.labCode),
    ...results.map(r => r.labCode),
    ...payments.map(p => p.labCode)
  ]));

  const allCombinedData = allLabCodes.map(code => {
    const sample = samples.find(s => s.labCode === code);
    const payment = payments.find(p => p.labCode === code);
    const result = results.find(r => r.labCode === code);
    
    const isPaid = payment ? payment.status === 'paid' : false;
    
    const priceStr = String(sample?.price || result?.resultValue || '0');
    const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
    const paidAmount = payment ? payment.amount : 0;
    const remaining = numericPrice - paidAmount;
    
    return {
      id: (sample?.id || result?.id || `virtual-${code}`) as string,
      labCode: code as string,
      companyName: (sample?.companyName || '---') as string,
      projectName: (sample?.projectName || '---') as string,
      testName: (sample?.testName || '---') as string,
      branchCode: (sample?.branchCode || '---') as string,
      branchId: (sample?.branchId || payment?.branchId || '') as string,
      receivedDate: (sample?.receivedDate || '') as string,
      payment,
      result,
      testPrice: priceStr as string,
      remainingAmount: remaining > 0 ? remaining : 0,
      isPaid,
      status: (sample?.status || '') as string,
      resultName: (result?.resultName || sample?.resultName || '') as string,
      createdAt: (payment?.createdAt || result?.createdAt || sample?.createdAt)
    };
  }).filter((item): item is NonNullable<typeof item> => {
    if (item === null) return false;
    // Don't show in accounting if a sample exists but is not completed yet and lacks any payment record
    if (item.status && item.status !== 'completed' && !item.payment) {
      return false;
    }
    return true;
  })
  .sort((a, b) => {
    const timestampA = a.createdAt?.seconds || 0;
    const timestampB = b.createdAt?.seconds || 0;
    return timestampB - timestampA;
  });

  const combinedData = allCombinedData.filter(item => {
    const matchesStatus = statusFilter === 'all' || 
                         (statusFilter === 'paid' && item.isPaid) || 
                         (statusFilter === 'unpaid' && !item.isPaid);
    
    if (!matchesStatus) return false;
    
    const searchLower = globalSearch.toLowerCase();
    const matchesSearch = !globalSearch || 
                         item.labCode.toLowerCase().includes(searchLower) ||
                         (item.payment?.receiptNumber && item.payment.receiptNumber.toLowerCase().includes(searchLower)) ||
                         item.companyName.toLowerCase().includes(searchLower) ||
                         item.testName.toLowerCase().includes(searchLower);

    return matchesSearch;
  });

  const totalPages = Math.ceil(combinedData.length / itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, statusFilter, combinedData.length]);

  const currentData = combinedData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const totalPaid = allCombinedData.filter(i => i.isPaid).reduce((acc, curr) => acc + (curr.payment?.amount || 0), 0);
  const totalRemaining = allCombinedData.reduce((acc, curr) => acc + curr.remainingAmount, 0);
  const totalUnpaidCount = allCombinedData.filter(i => !i.isPaid).length;
  const totalPaidCount = allCombinedData.filter(i => i.isPaid).length;

  const handleExportCSV = () => {
    if (!combinedData || combinedData.length === 0) {
      toast.error('هیچ داتایەک بۆ هەناردەکرن نییە');
      return;
    }

    const headers = ['ژمارەی زنجیرە', 'کۆدی تاقیگە', 'ژمارەی پسوولە', 'کۆمپانیا', 'پڕۆژە', 'ناوی تێست', 'نرخی تێست', 'پاره ی هاتیەدان', 'دۆخی پارەدان', 'بەرواری پارەدان', 'بەرواری وەرگرتن'];

    const rows = combinedData.map((item, index) => {
      const priceStr = String(item.testPrice || '0');
      const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
      const paidAmount = item.payment?.amount || 0;
      const statusStr = item.isPaid ? 'هاتیەدان (Paid)' : 'نەهاتیەدان (Unpaid)';

      const escape = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;

      return [
        index + 1,
        escape(item.labCode),
        escape(item.payment?.receiptNumber || '---'),
        escape(item.companyName),
        escape(item.projectName),
        escape(item.testName),
        numericPrice,
        paidAmount,
        escape(statusStr),
        escape(item.payment?.paymentDate || '---'),
        escape(item.receivedDate || '---')
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Accounting_Payments_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('فایلی CSV بە سەرکەوتوویی دابەزی');
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Kurdish Header breadcrumbs & Controls matching the OverviewView */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100/50 dark:border-slate-900 pb-2 mb-2.5 shrink-0">
        <div className="space-y-1.5 text-right flex-1">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <DollarSign className="h-6.5 w-6.5 text-primary shrink-0" />
            <span>ژمێریاری و پارەدان</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
            <span>سەرەکی</span>
            <span className="opacity-40">/</span>
            <span>بڕێ پارەی</span>
            <span className="opacity-40">/</span>
            <span className="text-primary font-black">ژمێریاری و تومارکرن</span>
          </div>
        </div>

        {/* Dynamic Controls Side: Search and Tabs side-by-side */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Custom Search Box */}
          <div className="relative group w-[240px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-primary transition-all pointer-events-none" />
            <Input
              placeholder="لێگەڕیان لای دارایی..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-11 pr-10 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <Button 
                variant={statusFilter === 'all' ? 'secondary' : 'ghost'} 
                size="sm" 
                onClick={() => setStatusFilter('all')}
                className={cn(
                  "h-9 px-4 text-[11px] font-black rounded-lg transition-all cursor-pointer", 
                  statusFilter === 'all' 
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-extrabold" 
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                )}
            >هەمی</Button>
            <Button 
                variant={statusFilter === 'paid' ? 'secondary' : 'ghost'} 
                size="sm" 
                onClick={() => setStatusFilter('paid')}
                className={cn(
                  "h-9 px-4 text-[11px] font-black rounded-lg transition-all cursor-pointer", 
                  statusFilter === 'paid' 
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-450 font-extrabold" 
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                )}
            >پاره هاتیەدان</Button>
            <Button 
                variant={statusFilter === 'unpaid' ? 'secondary' : 'ghost'} 
                size="sm" 
                onClick={() => setStatusFilter('unpaid')}
                className={cn(
                  "h-9 px-4 text-[11px] font-black rounded-lg transition-all cursor-pointer", 
                  statusFilter === 'unpaid' 
                    ? "bg-rose-500/10 text-rose-600 dark:text-rose-450 font-extrabold" 
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                )}
            >پاره نەهاتیەدان</Button>
          </div>

          <Button
            variant="outline"
            onClick={handleExportCSV}
            className="h-11 rounded-xl px-4 font-bold text-[12px] gap-2 bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all cursor-pointer shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
          >
            <Download className="h-4 w-4 text-primary shrink-0" />
            هەناردەکرن بۆ CSV
          </Button>

          {permissions.canCreate && (
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) {
                setEditingPayment(null);
                setDuplicateError(null);
                setNewPayment({ labCode: '', receiptNumber: '', amount: '', paymentDate: new Date().toISOString().split('T')[0], status: 'paid', notes: '', branchId: '', currency: 'IQD' });
                setFoundSample(null);
                setSearchCode('');
              }
            }}>
              <DialogTrigger asChild>
                <Button className="h-11 rounded-xl px-5.5 font-black text-[12px] gap-2 bg-primary hover:bg-primary/95 text-white shadow-md shadow-primary/15 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer">
                  <Plus className="h-4.5 w-4.5 stroke-[2.5px]" />
                  تۆمارکرنا پارەدانەکا نووی
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-xl p-0 overflow-hidden border border-slate-100 dark:border-slate-800 shadow-premium rounded-2xl bg-card" dir="rtl">
                <div className="p-8 border-b border-border bg-slate-50/50 dark:bg-slate-900/40">
                  <DialogTitle className="text-xl font-bold text-foreground">
                    {editingPayment ? 'دەستکاریکرنا دارایی' : 'وەرگرتنا پارەی'}
                  </DialogTitle>
                </div>

                <div className="p-8 space-y-6 text-right overflow-y-auto max-h-[80vh] no-scrollbar">
                  {duplicateError && (
                    <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3 text-rose-600 text-xs font-bold shadow-sm">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      {duplicateError}
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide mr-1">کۆدێ تاقیگەهێ</Label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Input 
                          placeholder="کۆدێ تێستێ..." 
                          value={searchCode}
                          onChange={(e) => setSearchCode(e.target.value)}
                          disabled={!!foundSample || !!editingPayment}
                          className="h-10 rounded-xl text-right font-mono font-medium border-border"
                        />
                      </div>
                      {foundSample && !editingPayment ? (
                        <Button 
                          variant="outline" 
                          type="button"
                          className="px-4 rounded-xl border-rose-200 text-rose-600 bg-rose-50 hover:bg-rose-100 font-bold h-10 text-sm" 
                          onClick={() => {
                            setFoundSample(null);
                            setSearchCode('');
                            setNewPayment(prev => ({ ...prev, labCode: '', amount: '' }));
                          }}
                        >
                          گوهۆڕین
                        </Button>
                      ) : (
                        <Button 
                          variant="outline" 
                          type="button"
                          className="rounded-xl border-border bg-card hover:bg-muted font-bold h-10 w-12 flex items-center justify-center p-0" 
                          onClick={() => handleSearchSample()}
                          disabled={!!editingPayment}
                        >
                          <Search className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {foundSample && (
                    <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-4">
                      <div className="h-10 w-10 rounded-lg bg-card border border-primary/10 flex items-center justify-center text-primary">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div className="space-y-0.5 text-right flex-1">
                        <p className="text-sm font-bold text-foreground">{foundSample.companyName}</p>
                        <p className="text-xs text-muted-foreground font-medium">{foundSample.testName}</p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="amount" className="text-xs font-bold text-muted-foreground uppercase tracking-wide mr-1">بڕێ پارەی</Label>
                      <div className="flex gap-2">
                        <Input 
                          id="amount" type="number" value={newPayment.amount}
                          onChange={(e) => setNewPayment({...newPayment, amount: e.target.value})}
                          className="h-10 rounded-xl text-right font-bold flex-1 border-border" 
                          disabled={!foundSample}
                        />
                        <select
                          value={newPayment.currency}
                          onChange={(e) => setNewPayment({...newPayment, currency: e.target.value as any})}
                          className="h-10 w-24 rounded-xl bg-background border border-border px-3 text-xs font-bold"
                          disabled={!foundSample}
                        >
                          <option value="IQD">IQD</option>
                          <option value="USD">USD</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                       <Label htmlFor="receiptNumber" className="text-xs font-bold text-muted-foreground uppercase tracking-wide mr-1">وەسلا ( ٣٧ ئە )</Label>
                       <Input 
                        id="receiptNumber" value={newPayment.receiptNumber}
                        onChange={(e) => setNewPayment({...newPayment, receiptNumber: e.target.value})}
                        className="h-10 rounded-xl text-right font-bold border-border" 
                        disabled={!foundSample}
                        placeholder="ژمارە..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date" className="text-xs font-bold text-muted-foreground uppercase tracking-wide mr-1">مێژوو</Label>
                      <Input 
                        id="date" type="date" value={newPayment.paymentDate}
                        onChange={(e) => setNewPayment({...newPayment, paymentDate: e.target.value})}
                        className="h-10 rounded-xl text-right font-bold border-border" 
                        disabled={!foundSample}
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide mr-1">بارودۆخێ پارەدانێ</Label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-muted/40 rounded-xl border border-border/40">
                      <Button 
                        type="button"
                        variant={newPayment.status === 'paid' ? 'default' : 'ghost'}
                        onClick={() => setNewPayment({...newPayment, status: 'paid'})}
                        className={cn(
                          "h-9 rounded-lg text-xs font-bold transition-all",
                          newPayment.status === 'paid' ? "bg-emerald-600 text-white shadow-sm" : "text-muted-foreground hover:bg-card"
                        )}
                        disabled={!foundSample}
                      >پاره هاتیەدان (Paid)</Button>
                      <Button 
                        type="button"
                        variant={newPayment.status === 'unpaid' ? 'default' : 'ghost'}
                        onClick={() => setNewPayment({...newPayment, status: 'unpaid'})}
                        className={cn(
                          "h-9 rounded-lg text-xs font-bold transition-all",
                          newPayment.status === 'unpaid' ? "bg-rose-600 text-white shadow-sm" : "text-muted-foreground hover:bg-card"
                        )}
                        disabled={!foundSample}
                      >پاره نەهاتیەدان (Unpaid)</Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes" className="text-xs font-bold text-muted-foreground uppercase tracking-wide mr-1">تێبینی یان وردەکاری</Label>
                    <Input 
                      id="notes" value={newPayment.notes}
                      onChange={(e) => setNewPayment({...newPayment, notes: e.target.value})}
                      className="h-10 rounded-xl text-right font-medium italic border-border" 
                      disabled={!foundSample}
                      placeholder="..."
                    />
                  </div>
                </div>

                <div className="p-6 border-t border-border bg-muted/20 flex justify-between gap-4">
                  <div className="flex gap-2">
                    <Button variant="ghost" type="button" onClick={() => setIsDialogOpen(false)} className="rounded-xl px-6 font-bold text-sm text-muted-foreground h-10">پەشیمانبون</Button>
                    {editingPayment && permissions.canDelete && (
                      <Button 
                        variant="outline" 
                        type="button"
                        onClick={() => {
                          setIsDialogOpen(false);
                          handleDeletePayment(editingPayment.id);
                        }} 
                        className="rounded-xl px-4 font-bold text-sm text-rose-600 border-rose-200 hover:bg-rose-50 h-10"
                      >
                        <Trash2 className="h-4 w-4 ml-2" />
                        رەشکردنەوە
                      </Button>
                    )}
                  </div>
                  <Button onClick={handleAddPayment} className="rounded-xl px-8 font-bold text-sm h-10">
                    {editingPayment ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا پێزانینان'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* SECTION 2: Beautiful Metric Cards Area matching Overview cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4.5 mb-4 shrink-0">
        {[
          { label: 'کوما پارەیێن وەرگرتی', value: totalPaid.toLocaleString(), sub: 'IQD', icon: Wallet2, color: 'emerald', bg: 'bg-emerald-550/10 dark:bg-emerald-500/10', border: 'border-emerald-100 dark:border-emerald-950/30', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5' },
          { label: 'کوما پارەیێن نەدراو', value: totalRemaining.toLocaleString(), sub: 'IQD', icon: AlertCircle, color: 'rose', bg: 'bg-rose-550/10 dark:bg-rose-500/10', border: 'border-rose-100 dark:border-rose-900/30', text: 'text-rose-600 dark:text-rose-400', glow: 'shadow-rose-500/5' },
          { label: 'مامەڵەیێن پارهدان', value: totalPaidCount, sub: 'مامەڵە', icon: Hash, color: 'sky', bg: 'bg-sky-550/10 dark:bg-sky-500/10', border: 'border-sky-100 dark:border-sky-900/30', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5' },
          { label: 'مامەڵەیێن نەدان', value: totalUnpaidCount, sub: 'مامەڵە', icon: Hash, color: 'amber', bg: 'bg-amber-550/10 dark:bg-amber-500/10', border: 'border-amber-100 dark:border-amber-900/30', text: 'text-amber-600 dark:text-amber-400', glow: 'shadow-amber-500/5' },
        ].map((item, idx) => (
          <div
            key={idx}
            className={cn(
              "relative bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl p-4.5 lg:p-5 flex items-center gap-4 transition-all duration-300 overflow-hidden min-h-[92px] h-auto hover:-translate-y-1 hover:shadow-[0_12px_36px_rgba(0,0,0,0.06)]",
              item.glow
            )}
          >
            {/* Visual bottom status line indicator */}
            <div className={cn("absolute bottom-0 left-0 right-0 h-1.5", 
              item.color === 'emerald' ? "bg-emerald-500" :
              item.color === 'rose' ? "bg-rose-500" :
              item.color === 'sky' ? "bg-sky-500" : "bg-amber-500"
            )} />

            <div className={cn(
              "h-12 w-12 rounded-2xl flex items-center justify-center transition-all duration-300 shrink-0 shadow-sm",
              item.bg,
              item.text
            )}>
              <item.icon className="h-5.5 w-5.5 stroke-[2.2]" />
            </div>
            
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] lg:text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none truncate">{item.label}</p>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-base lg:text-lg font-black tracking-tight text-slate-900 dark:text-slate-50 tabular-nums leading-none">{item.value}</span>
                <span className="text-[10px] lg:text-xs font-black text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Data Table Area - Perfectly matching samples-view */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
        <div className="flex-1 overflow-auto no-scrollbar">
          <Table>
            <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
              <TableRow className="border-none hover:bg-transparent">
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">کۆدێ تاقیگەهێ</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">وەسلا ( ٣٧ ئە )</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">کۆمپانیا & پڕۆژە</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">تێست</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">بڕێ پارەی (Required)</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">پارێ وەرگرتی</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">بارودۆخ</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/40">ڕێکەفت</TableHead>
                {(permissions.canEdit || permissions.canDelete || permissions.canCreate) && <TableHead className="text-center text-[10px] font-black h-12 pl-6 w-12"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10">
                    {Array.from({ length: 10 }).map((_, j) => (
                      <TableCell key={j} className="h-12"><div className="h-2 w-16 bg-muted rounded-full"></div></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (!isAdmin && (currentUserProfile?.allowedBranches || []).length === 0) ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 italic">
                      <AlertCircle className="h-10 w-10 text-amber-500 opacity-40" />
                      <p className="text-[10px] font-bold text-amber-600/60 uppercase tracking-wider">هیچ لقەک (فرع) بۆ تە نەهاتیە دیارکرن</p>
                      <p className="text-[9px] text-muted-foreground/40">تکایە داخواز بکە ژ رێڤەبەری لقەکی بۆ تە دیار بکەت داکو داتا دیار بن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : combinedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-64 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20 italic">
                      <DollarSign className="h-10 w-10 text-muted-foreground" />
                      <p className="text-[10px] font-bold uppercase tracking-wider">نەهاتە دیتن</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                currentData.map((item, index) => {
                  const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                  const priceStr = String(item.testPrice || '0');
                  const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
                  const paidAmount = item.payment?.amount || 0;
                  
                  return (
                    <TableRow key={item.id} className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer h-10">
                      <TableCell className="font-bold text-slate-400/40 dark:text-slate-500/30 text-[11px] pr-6 tabular-nums text-right">
                        {serialNumber}
                      </TableCell>
                      
                      <TableCell className="h-10 py-1">
                        <span className="font-semibold text-foreground text-[13px] tracking-tight">
                          {isZakhoBranch(item.branchCode) ? (
                            <>
                              {item.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> ZA <span className="mx-1 opacity-20 text-[10px]">-</span> {item.receivedDate?.split('-')[0] || '---'}
                            </>
                          ) : (
                            <>
                              {item.labCode} <span className="mx-1 opacity-20 text-[10px]">-</span> {item.branchCode || '---'} <span className="mx-1 opacity-20 text-[10px]">-</span> {item.receivedDate?.split('-')[0] || '---'}
                            </>
                          )}
                        </span>
                      </TableCell>
 
                      <TableCell>
                        <span className="text-[10px] font-bold text-foreground italic">
                          {item.payment?.receiptNumber || '---'}
                        </span>
                      </TableCell>
 
                      <TableCell>
                        <div className="flex flex-col gap-0.5 leading-tight text-right">
                          <span className="text-[12px] font-bold text-foreground/90 truncate max-w-[150px]">{item.companyName}</span>
                          <span className="text-[9px] text-muted-foreground font-medium truncate max-w-[150px] uppercase tracking-tighter opacity-50">{item.projectName !== '---' ? item.projectName : ''}</span>
                        </div>
                      </TableCell>

                      <TableCell>
                         <span className="text-[11px] font-bold text-foreground/70">{item.testName}</span>
                      </TableCell>
 
                      <TableCell className="text-center">
                        <div className="inline-flex flex-col items-center bg-muted/20 px-3 py-1 rounded-lg border border-border/40 min-w-[100px]">
                          <span className="text-[12px] font-bold text-foreground tabular-nums">{numericPrice.toLocaleString()}</span>
                          <span className="text-[8px] font-bold opacity-30">د.ع</span>
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        <div className={cn(
                          "inline-flex flex-col items-center px-3 py-1 rounded-lg border min-w-[100px]",
                          paidAmount > 0 ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-600" : "bg-muted/10 border-border/20 text-muted-foreground/40"
                        )}>
                          <span className="text-[12px] font-bold tabular-nums">{paidAmount.toLocaleString()}</span>
                          <span className="text-[8px] font-bold opacity-50">د.ع</span>
                        </div>
                      </TableCell>

                       <TableCell className="text-center">
                        <div className="flex justify-center">
                          {item.isPaid ? (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 dark:border-emerald-500/10 h-6">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                              </span>
                              <span>هاتیەدان</span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 dark:border-rose-500/10 h-6">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500"></span>
                              </span>
                              <span>نەهاتیەدان</span>
                            </div>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-right">
                        <span className="text-muted-foreground/60 font-bold tabular-nums text-[10px]">
                          {item.payment?.paymentDate || '---'}
                        </span>
                      </TableCell>
 
                      <TableCell className="pl-6 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-row-reverse">
                          {item.payment ? (
                            <>
                              {permissions.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditDialog(item.payment!)}
                                  className="h-8 w-8 rounded-lg border border-primary/25 bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-xs active:scale-95 text-xs"
                                  title="دەستکاریکرن"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              )}
                              {permissions.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeletePayment(item.payment!.id)}
                                  className="h-8 w-8 rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-500 hover:bg-rose-50 hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-xs active:scale-95 text-xs"
                                  title="رەشکردنەوە"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          ) : (
                            permissions.canCreate && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchCode(item.labCode);
                                  handleSearchSample(item.labCode);
                                  setIsDialogOpen(true);
                                }}
                                className={item.isPaid ? "h-8 px-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-all duration-150 flex items-center gap-1 cursor-pointer shadow-xs text-[10px] font-black active:scale-95 leading-none uppercase tracking-wider" : "h-8 w-8 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-600 hover:text-white transition-all duration-150 flex items-center justify-center cursor-pointer shadow-xs active:scale-95 text-xs"}
                                 title={item.isPaid ? "پاره هاتیەدان" : "وەرگرتنا پارەی"}
                              >
                                {item.isPaid ? (
                                  <span>پاره هاتیەدان</span>
                                ) : (
                                  <>
                                    <Plus className="h-4 w-4" />

                                  </>
                                )}
                              </button>
                            )
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        
        {/* Simplified Pagination matching samples-view */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-border/10 flex items-center justify-between">
            <div className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest leading-none">
              <span className="text-foreground/60">{combinedData.length}</span> مامەڵە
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
              
              <div className="text-[10px] font-bold bg-muted/40 px-3 py-1.5 rounded-lg border border-border/40 text-muted-foreground">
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

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-2xl border-border bg-card shadow-lg p-0 overflow-hidden" dir="rtl">
          <div className="p-6 border-b border-border bg-muted/30">
            <DialogTitle className="text-center text-lg font-bold text-foreground">رەشکردنەوەی پارەدانێ</DialogTitle>
          </div>
          <div className="p-6 text-right text-sm font-medium text-muted-foreground leading-relaxed">
            ئەرێ تو یێ پشت راستی ژ رەشکردنا ڤێ پارەدانێ؟
          </div>
          <div className="p-4 border-t border-border bg-muted/10 flex flex-row-reverse gap-3">
            <Button variant="ghost" onClick={() => setIsDeleteDialogOpen(false)} className="rounded-xl h-10 px-6 font-bold text-xs">نەخێر</Button>
            <Button variant="destructive" onClick={confirmDelete} size="sm" className="rounded-xl h-10 px-8 font-bold text-xs shadow-md">بەڵێ، رەش بکه</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
