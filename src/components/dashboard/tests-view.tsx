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
      
      {/* SECTION 1: Clean page header card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-5 mb-5 shrink-0" dir="rtl">
        <div className="space-y-1 text-right flex-1">
          <h2 className="text-xl font-black text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary shrink-0" />
            <span>بەرێوبەریا تێستێن تاقیگەهێ</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            <span>سەرەکی</span>
            <span className="opacity-40 font-normal">/</span>
            <span>رێکخستن</span>
            <span className="opacity-40 font-normal">/</span>
            <span className="text-indigo-600 dark:text-indigo-400">تێستێن تاقیگەهێ</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Custom Search Box */}
          <div className="relative group w-full sm:w-[220px]">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
            <Input
              placeholder="گەڕیان ب ناڤ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11 pr-9 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          {/* Department Filter Selector */}
          <div className="relative w-full sm:w-[180px]">
            <select
              value={filterDeptId}
              onChange={(e) => setFilterDeptId(e.target.value)}
              className="h-11 px-4 pl-9 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none appearance-none cursor-pointer"
              dir="rtl"
            >
              <option value="all">هەمی هۆبە</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                setEditingTest(null);
                setNewTest({ testName: '', departmentId: '', departmentName: '', price: '', notes: '' });
                setIsDialogOpen(true);
              }}
              className="h-11 rounded-xl px-5 font-black text-xs gap-1.5 bg-primary hover:bg-primary/95 text-white shadow-sm active:scale-95 transition-all cursor-pointer border-none"
            >
              <Plus className="h-4 w-4" />
              زێدەکرنا تێستەکی
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: Clean and Simple Metric Cards Area */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 shrink-0">
        {[
          { label: 'کۆما تێستێن تاقیگەهێ', value: totalTestsCount.toLocaleString(), sub: 'تێست', icon: FlaskConical, bg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
          { label: 'تێکڕای بهایی', value: avgPrice.toLocaleString(), sub: 'دینار', icon: Activity, bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-450' },
          { label: 'گرانترین تێست', value: expensiveTest.testName, sub: `${expensiveTest.price?.toLocaleString() || 0} د.ع`, icon: Beaker, bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-450', isStringValue: true },
          { label: 'کۆما هۆبەیان', value: deptsCount.toLocaleString(), sub: 'هۆبە', icon: Layers, bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' },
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
                {item.isStringValue ? (
                  <span className="text-[10px] font-bold text-rose-500 leading-none truncate block max-w-[80px]">{item.sub}</span>
                ) : (
                  <span className="text-[10px] font-bold text-slate-400">{item.sub}</span>
                )}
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
                      <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                        {test.departmentName || 'دیار نەکریە'}
                      </span>
                    </TableCell>

                    <TableCell className="text-right text-xs text-slate-500 h-12 py-1">
                      {test.notes || 'تێبینی نەهاتینە تۆمارکرن'}
                    </TableCell>

                    <TableCell className="text-center h-12 py-1 select-none font-bold text-slate-700 dark:text-slate-300 text-[12px] tabular-nums">
                      {(test.price || 0).toLocaleString()} <span className="text-[10px] font-normal text-muted-foreground">د.ع</span>
                    </TableCell>

                    {(permissions.canEdit || permissions.canDelete) && (
                      <TableCell className="pl-6 text-left h-12 py-1" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-start gap-1">
                          {permissions.canEdit && (
                            <Button
                              onClick={() => openEditDialog(test)}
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
                              onClick={() => handleDeleteTest(test.id)}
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
