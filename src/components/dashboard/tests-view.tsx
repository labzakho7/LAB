import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc, getDocs, where } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { PaginationControl } from '../../../components/ui/pagination-control';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../../components/ui/dialog";
import { cn } from "@/lib/utils";
import { motion } from 'motion/react';
import { 
  FlaskConical, 
  Plus, 
  Search, 
  Layers, 
  Pencil, 
  Trash2, 
  MoreVertical, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight, 
  Activity,
  ShieldCheck,
  Hash,
  Beaker
} from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { getPermissions } from '../../lib/permissions';
import { toast } from 'sonner';

interface Department {
  id: string;
  name: string;
}

interface Test {
  id: string;
  testName: string;
  departmentId: string;
  departmentName: string;
  price?: number;
  notes?: string;
  createdAt: any;
}

export function TestsView({ currentUserProfile }: { currentUserProfile: any }) {
  const [tests, setTests] = useState<Test[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [filterDeptId, setFilterDeptId] = useState<string>('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<Test | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [testToDelete, setTestToDelete] = useState<string | null>(null);
  const [newTest, setNewTest] = useState({
    testName: '',
    departmentId: '',
    departmentName: '',
    price: '',
    notes: ''
  });

  const permissions = getPermissions(currentUserProfile?.role, 'tests', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    // Fetch Tests
    const testsQuery = query(collection(db, 'tests'), orderBy('createdAt', 'desc'));
    const unsubscribeTests = onSnapshot(testsQuery, (snapshot) => {
      const testsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Test[];
      setTests(testsData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tests');
    });

    // Fetch Laboratory Sections for selection from departments collection
    const sectionsQuery = query(collection(db, 'departments'), orderBy('name', 'asc'));
    const unsubscribeSections = onSnapshot(sectionsQuery, (snapshot) => {
      const sectionsData = snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name
      })) as Department[];
      setDepartments(sectionsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'departments');
    });

    return () => {
      unsubscribeTests();
      unsubscribeSections();
    };
  }, [currentUserProfile?.uid]);

  const handleAddTest = async () => {
    if (!newTest.testName || !newTest.departmentId) return;

    try {
      // Check for duplicate test name in the same department
      const q = query(
        collection(db, 'tests'), 
        where('departmentId', '==', newTest.departmentId),
        where('testName', '==', newTest.testName)
      );
      const snapshot = await getDocs(q);
      const isDuplicate = snapshot.docs.some(doc => doc.id !== editingTest?.id);

      if (isDuplicate) {
        toast.error("ئەڤ تێستە یێ تۆمارکرییە بۆ ڤێ هۆبەیێ! هیڤییە ناڤەکێ دی هەلبژێرە.");
        return;
      }

      if (editingTest) {
        const testRef = doc(db, 'tests', editingTest.id);
        await updateDoc(testRef, {
          ...newTest,
          price: newTest.price ? parseFloat(newTest.price) : 0
        });
      } else {
        await addDoc(collection(db, 'tests'), {
          ...newTest,
          price: newTest.price ? parseFloat(newTest.price) : 0,
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.uid
        });
      }
      setNewTest({ testName: '', departmentId: '', departmentName: '', price: '', notes: '' });
      setEditingTest(null);
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving test:", error);
    }
  };

  const handleDeleteTest = async (id: string) => {
    setTestToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!testToDelete) return;
    try {
      await deleteDoc(doc(db, 'tests', testToDelete));
      setIsDeleteDialogOpen(false);
      setTestToDelete(null);
    } catch (error) {
      console.error("Error deleting test:", error);
    }
  };

  const openEditDialog = (test: Test) => {
    setEditingTest(test);
    setNewTest({
      testName: test.testName,
      departmentId: test.departmentId,
      departmentName: test.departmentName,
      price: test.price?.toString() || '',
      notes: test.notes || ''
    });
    setIsDialogOpen(true);
  };

  const filteredTests = tests.filter(test => {
    const matchesSearch = test.testName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         test.departmentName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = filterDeptId === 'all' || test.departmentId === filterDeptId;
    return matchesSearch && matchesDept;
  });

  const totalPages = Math.ceil(filteredTests.length / itemsPerPage);
  const currentTests = filteredTests.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterDeptId]);

  const totalTestsCount = tests.length;
  const validPrices = tests.map(t => t.price || 0).filter(p => p > 0);
  const avgPrice = validPrices.length > 0 ? Math.round(validPrices.reduce((a, b) => a + b, 0) / validPrices.length) : 0;
  const expensiveTest = tests.reduce((max, t) => (t.price || 0) > (max.price || 0) ? t : max, { testName: '--', price: 0 } as any);
  const deptsCount = departments.length;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Futuristic page header card banner */}
      <div className="bg-white/80 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/50 dark:border-slate-800/85 rounded-3xl p-5 md:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex flex-col xl:flex-row xl:items-center justify-between gap-5 mb-5 shrink-0 relative overflow-hidden" dir="rtl">
        {/* Subtle decorative background glow blobs */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-primary/8 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-indigo-500/8 rounded-full blur-2xl pointer-events-none" />
        
        <div className="space-y-1.5 text-right flex-1 relative z-10">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2.5">
            <FlaskConical className="h-6.5 w-6.5 text-primary shrink-0 animate-pulse" />
            <span>بەرێوبەریا تێستێن تاقیگەهێ</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
            <span>سەرەکی</span>
            <span className="opacity-40 font-normal">/</span>
            <span>رێکخستن</span>
            <span className="opacity-40 font-normal">/</span>
            <span className="text-indigo-600 dark:text-indigo-400">تێستێن تاقیگەهێ</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3 md:gap-4 flex-wrap relative z-10">
          {/* Custom Search Box */}
          <div className="relative group w-full sm:w-[220px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 group-focus-within:scale-110 transition-all duration-250 pointer-events-none" />
            <Input
              placeholder="گەڕیان ب ناڤ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11.5 pr-10 pl-4 w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-[13px] font-black text-right shadow-[0_2px_8px_rgba(0,0,0,0.015)] focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-200 outline-none"
              dir="rtl"
            />
          </div>

          {/* Department Filter Selector */}
          <div className="relative group w-full sm:w-[180px]">
            <select
              value={filterDeptId}
              onChange={(e) => setFilterDeptId(e.target.value)}
              className="h-11.5 px-4 pl-10 w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-[13px] font-black text-right shadow-[0_2px_8px_rgba(0,0,0,0.015)] focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-200 outline-none appearance-none cursor-pointer"
              dir="rtl"
            >
              <option value="all">هەمی هۆبە</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                setEditingTest(null);
                setNewTest({ testName: '', departmentId: '', departmentName: '', price: '', notes: '' });
                setIsDialogOpen(true);
              }}
              className="relative h-12 overflow-hidden rounded-2xl px-6.5 font-black text-[13.5px] gap-2.5 bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 hover:brightness-105 text-white shadow-[0_4px_20px_rgba(99,102,241,0.22)] dark:shadow-[0_4px_24px_rgba(99,102,241,0.15)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 cursor-pointer border-none group"
            >
              <div className="absolute inset-0 w-1/4 h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12 -translate-x-full group-hover:translate-x-[350%] transition-transform duration-1000 ease-out" />
              <span className="absolute -top-4 -right-4 w-12 h-12 bg-white/10 rounded-full blur-xl group-hover:scale-150 transition-transform duration-500" />
              <div className="h-6 w-6 rounded-lg bg-white/15 dark:bg-slate-900/40 flex items-center justify-center text-white border border-white/10 shrink-0 group-hover:rotate-90 transition-transform duration-300">
                <Plus className="h-4 w-4 stroke-[2.5]" />
              </div>
              <span className="relative z-10 leading-none">زێدەکرنا تێستەکێ نوو</span>
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: Tests Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-2.5 shrink-0">
        {[
          { label: 'کۆما تێستێن تاقیگەهێ', value: totalTestsCount.toLocaleString(), sub: 'تێست', icon: FlaskConical, color: 'sky', bg: 'bg-sky-500/10 dark:bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5' },
          { label: 'تێکڕای بهایی', value: avgPrice.toLocaleString(), sub: 'دینار', icon: Activity, color: 'emerald', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5' },
          { label: 'گرانترین تێست', value: expensiveTest.testName, sub: `${expensiveTest.price?.toLocaleString() || 0} د.ع`, icon: Beaker, color: 'rose', bg: 'bg-rose-500/10 dark:bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', glow: 'shadow-rose-500/5', isStringValue: true },
          { label: 'کۆما هۆبەیان', value: deptsCount.toLocaleString(), sub: 'هۆبە', icon: Layers, color: 'indigo', bg: 'bg-indigo-500/10 dark:bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', glow: 'shadow-indigo-500/5' },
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
                  item.isStringValue ? "text-xs" : "text-base"
                )}>{item.value}</span>
                {item.isStringValue ? (
                  <span className="text-[9px] font-bold text-rose-500 leading-none truncate block max-w-[80px]">{item.sub}</span>
                ) : (
                  <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-xl p-0 overflow-hidden rounded-3xl border border-slate-200/60 dark:border-slate-800/80 bg-background shadow-3xl" dir="rtl">
          {/* Title Header with Gradient */}
          <div className="p-6 md:p-7 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-l from-indigo-550/10 via-background to-background relative overflow-hidden flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-2xl bg-indigo-550/10 dark:bg-indigo-500/20 text-indigo-650 dark:text-indigo-400 flex items-center justify-center shadow-inner">
                <FlaskConical className="h-6 w-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <DialogTitle className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight leading-none">
                  {editingTest ? 'دەستکاریکرنا پێزانینێن تێستێ' : 'تۆمارکرنا تێستەکێ نووی'}
                </DialogTitle>
                <p className="text-[12px] font-bold text-slate-400 dark:text-slate-500 mt-1.5">
                  ناڤ و هۆبە و بهایێ تێستێ تاقیگەهێ ل دویڤ پێوەران داخڵ بکە
                </p>
              </div>
            </div>
            <div className="absolute top-0 right-0 h-40 w-40 bg-indigo-500/8 rounded-full blur-3xl pointer-events-none" />
          </div>
                
          <div className="p-6 space-y-4 text-right">
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1.5 text-right">
                <Label htmlFor="testName" className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wide mr-1">ناڤێ تێستی</Label>
                <Input 
                  id="testName" 
                  autoFocus
                  placeholder="ناڤێ تێستی بنڤیسە..."
                  value={newTest.testName}
                  onChange={(e) => setNewTest({...newTest, testName: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none" 
                />
              </div>

              <div className="space-y-1.5 text-right">
                <Label className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wide mr-1">هەلبژارتنا هۆبەیێ</Label>
                <div className="relative">
                  <select
                    value={newTest.departmentId}
                    onChange={(e) => {
                      const selectedDept = departments.find(d => d.id === e.target.value);
                      setNewTest({
                        ...newTest,
                        departmentId: e.target.value,
                        departmentName: selectedDept ? selectedDept.name : ''
                      });
                    }}
                    className="h-11 px-4 pl-10 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[13px] font-semibold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none appearance-none cursor-pointer"
                    dir="rtl"
                  >
                    <option value="" disabled>هۆبەیەکێ هەلبژێرە</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                </div>
              </div>
              
              <div className="space-y-1.5 text-right">
                <Label htmlFor="price" className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wide mr-1">بهایێ تێستی (IQD)</Label>
                <Input 
                  id="price" 
                  type="number"
                  placeholder="0"
                  value={newTest.price}
                  onChange={(e) => setNewTest({...newTest, price: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none font-mono" 
                />
              </div>

              <div className="space-y-1.5 text-right">
                <Label htmlFor="notes" className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wide mr-1">تێبینی یێن تەکنیكی</Label>
                <Input 
                  id="notes" 
                  placeholder="تێبینیێن وەسفی بنڤیسە..."
                  value={newTest.notes}
                  onChange={(e) => setNewTest({...newTest, notes: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none" 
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
              onClick={handleAddTest} 
              className="rounded-2xl h-12 px-8 flex-1 font-black text-sm bg-gradient-to-r from-indigo-600 to-violet-600 hover:brightness-105 text-white shadow-lg active:scale-95 transition-all cursor-pointer"
            >
              {editingTest ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا تێستێ'}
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
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">ناڤێ تێستی</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[240px]">هۆبە / بەش</TableHead>
                <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40">تێبینی یێن تەکنیكی</TableHead>
                <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[160px]">بهایێ تێستی</TableHead>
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
              ) : filteredTests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-slate-400 dark:text-slate-500 font-bold text-xs">
                    هیچ تێستەک نەهاتیە دیتن
                  </TableCell>
                </TableRow>
              ) : currentTests.map((test, index) => {
                const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                return (
                  <TableRow 
                    key={test.id} 
                    className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer h-12"
                  >
                    <TableCell className="font-bold text-slate-400/40 dark:text-slate-500/30 text-[11px] pr-6 tabular-nums text-right">
                      {serialNumber}
                    </TableCell>

                    <TableCell className="h-12 py-1 text-right text-[13px] font-semibold text-foreground">
                      {test.testName}
                    </TableCell>

                    <TableCell className="text-center h-12 py-1">
                      <div className="flex justify-center">
                        <span className="inline-block px-3 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[11px] font-bold text-primary">
                          {test.departmentName || 'دیار نەکریە'}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="text-right text-xs text-slate-500 h-12 py-1">
                      {test.notes || 'تێبینی نەهاتینە تۆمارکرن'}
                    </TableCell>

                    <TableCell className="text-center h-12 py-1 select-none font-semibold text-slate-700 dark:text-slate-300 text-xs tabular-nums">
                      {(test.price || 0).toLocaleString()} د.ع
                    </TableCell>

                    {(permissions.canEdit || permissions.canDelete) && (
                      <TableCell className="pl-6 text-left h-12 py-1">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 flex items-center justify-center transition-colors">
                              <MoreVertical className="h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="rounded-xl p-1 min-w-[160px] shadow-lg border border-slate-100 dark:border-slate-800 bg-background" dir="rtl">
                            {permissions.canEdit && (
                              <DropdownMenuItem 
                                onClick={() => openEditDialog(test)} 
                                className="text-right justify-end gap-2.5 p-2 rounded-lg text-[12px] font-bold transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900"
                              >
                                <span>دەستکاریکرن</span>
                                <Pencil className="h-4 w-4 opacity-70 shrink-0 text-slate-400" />
                              </DropdownMenuItem>
                            )}
                            {permissions.canDelete && (
                              <DropdownMenuItem 
                                onClick={() => handleDeleteTest(test.id)} 
                                className="text-right justify-end gap-2.5 p-2 rounded-lg text-[12px] font-bold text-rose-500 transition-colors cursor-pointer hover:bg-rose-50/50 dark:hover:bg-rose-950/20"
                              >
                                <span>ژێبرن</span>
                                <Trash2 className="h-4 w-4 opacity-70 shrink-0 text-rose-500" />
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
          <div className="p-3 shrink-0 border-t border-slate-100 dark:border-slate-900 bg-slate-50/50 dark:bg-slate-950/50 flex items-center justify-center">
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
        <DialogContent showCloseButton={false} className="sm:max-w-[380px] p-0 overflow-hidden rounded-2xl border border-slate-200/50 dark:border-slate-800/80 shadow-lg bg-background" dir="rtl">
          <div className="p-6 text-center space-y-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-rose-50/5 flex items-center justify-center relative">
              <div className="absolute inset-0 rounded-full bg-rose-500/10 rotate-6" />
              <div className="absolute inset-0 rounded-full bg-rose-500/10 -rotate-3" />
              <div className="relative w-12 h-12 rounded-full bg-rose-500/20 flex items-center justify-center">
                <Trash2 className="h-6 w-6 text-rose-500" />
              </div>
            </div>
            
            <div className="space-y-2">
              <DialogTitle className="text-lg font-bold text-foreground tracking-tight">پشتڕاستکرنا ژێبرنێ</DialogTitle>
              <p className="text-[13px] text-muted-foreground font-medium leading-relaxed px-2 opacity-75">
                ئەو تێستا تە هەلبژارتی دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی و هەمی داتایێن گرێدای دێ ژناڤ چن. ئەڤ کارە ناهێتە پاشگەزکرن.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="ghost" 
                onClick={() => setIsDeleteDialogOpen(false)}
                className="h-11 rounded-xl font-bold text-[13px] text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-all active:scale-95"
              >
                نەخێر
              </Button>
              <Button 
                onClick={confirmDelete}
                className="h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-[13px] transition-colors shadow-md shadow-rose-500/15 active:scale-95"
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
