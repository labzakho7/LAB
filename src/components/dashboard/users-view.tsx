import { format } from 'date-fns';
import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, registerWithUsername, handleFirestoreError, OperationType, auth } from '../../lib/firebase';
import { collection, onSnapshot, query, orderBy, updateDoc, doc, deleteDoc, setDoc, serverTimestamp, where, getDocs } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../../components/ui/dialog";
import { 
  Users, 
  Search, 
  Shield, 
  User, 
  MoreVertical,
  Pencil,
  Trash2,
  UserPlus,
  ShieldCheck,
  AtSign,
  Lock,
  Plus,
  Eye,
  ChevronRight,
  ChevronLeft,
  Fingerprint,
  Activity,
  Upload,
  Camera,
  Mail,
  Building2,
  LayoutGrid,
  List
} from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { Checkbox } from "../../../components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "../../../components/ui/avatar";
import { getPermissions, getDefaultSectionPermissions } from '../../lib/permissions';
import { PaginationControl } from '../../../components/ui/pagination-control';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  username?: string;
  photoURL: string;
  role: 'admin' | 'supervisor' | 'editor' | 'viewer' | 'user' | 'manager' | 'company';
  permissions?: {
    [key: string]: { view: boolean; create: boolean; edit: boolean; delete: boolean };
  };
  allowedBranches?: string[];
  companyId?: string;
  companyName?: string;
  companyStatus?: 'active' | 'inactive';
  createdAt: any;
}

interface Company { id: string; name: string; code: string; }
interface Branch { id: string; name: string; code: string; }

const STATIC_SECTIONS = [
  { id: 'dashboard', label: 'سەرەکی' },
  { id: 'samples', label: 'وەرگرتنا نمونا' },
  { id: 'reports', label: 'راپۆرت' },
  { id: 'archive', label: 'ئەرشیف کرنا راپۆرتە' },
  { id: 'chat', label: 'نامە و چەت' },
  { id: 'accounting', label: 'ژمێریاری' },
  { id: 'companies', label: 'کۆمپانی' },
  { id: 'branches', label: 'لق (فرع)' },
  { id: 'projects', label: 'پڕۆژە' },
  { id: 'supervisors', label: 'سەرپەرشتیار' },
  { id: 'departments', label: 'بەشێن تاقیگەهێ' },
  { id: 'tests', label: 'تێست' },
  { id: 'workers', label: 'مێکسەر (خەلاتە)' },
  { id: 'results', label: 'ئەنجام' },
  { id: 'users', label: 'بکارهێنەر' },
  { id: 'activity', label: 'چالاکی' },
  { id: 'system_settings', label: 'ڕێکخستنێن سیستەمى' },
];

export function UsersView({ currentUserProfile }: { currentUserProfile: UserProfile | null }) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [sections, setSections] = useState(STATIC_SECTIONS);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  
  const [userForm, setUserForm] = useState<{
    displayName: string;
    username: string;
    email: string;
    password: string;
    role: 'admin' | 'supervisor' | 'editor' | 'viewer' | 'user' | 'manager' | 'company';
    photoURL: string;
    permissions: any;
    allowedBranches: string[];
    companyId?: string;
    companyName?: string;
    companyStatus?: 'active' | 'inactive';
  }>({
    displayName: '',
    username: '',
    email: '',
    password: '',
    role: 'user',
    photoURL: '',
    permissions: {},
    allowedBranches: [],
    companyId: '',
    companyName: '',
    companyStatus: 'inactive'
  });

  const getUserPermissionValue = (sectionId: string, type: 'view' | 'create' | 'edit' | 'delete'): boolean => {
    if (userForm.role === 'admin') return true;
    if (userForm.permissions && userForm.permissions[sectionId] !== undefined) {
      return !!userForm.permissions[sectionId][type];
    }
    if (sectionId.startsWith('section-') && userForm.permissions && userForm.permissions['samples'] !== undefined) {
      return !!userForm.permissions['samples'][type];
    }
    const defaults = getDefaultSectionPermissions(userForm.role);
    let resolvedId = sectionId;
    if (sectionId.startsWith('section-')) {
      resolvedId = 'samples';
    }
    return !!defaults[resolvedId]?.[type];
  };
  
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeFormTab, setActiveFormTab] = useState<'general' | 'sections' | 'branches'>('general');
  const [activeTab, setActiveTab] = useState<'system' | 'company'>('system');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const itemsPerPage = 10;

  const permissions = getPermissions(currentUserProfile?.role, 'users', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);
  const isAdmin = permissions.canManageUsers || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

  useEffect(() => {
    const unsubUsers = onSnapshot(query(collection(db, 'users'), orderBy('createdAt', 'desc')), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as UserProfile[]);
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'users'));

    const unsubBranches = onSnapshot(collection(db, 'branches'), (snapshot) => {
      setBranches(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Branch[]);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'branches'));

    const unsubCompanies = onSnapshot(collection(db, 'companies'), (snapshot) => {
      setCompanies(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Company[]);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'companies'));

    const unsubDepts = onSnapshot(collection(db, 'departments'), (snapshot) => {
      const depts = snapshot.docs.map(doc => ({
        id: `section-${doc.id}`,
        label: `بەشێ ${doc.data().name}`
      }));
      // Sort by label
      depts.sort((a, b) => (a.label || '').localeCompare(b.label || ''));
      setSections([...STATIC_SECTIONS, ...depts]);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'departments'));

    return () => { unsubUsers(); unsubBranches(); unsubCompanies(); unsubDepts(); };
  }, []);

  const handleOpenAdd = () => {
    setSelectedUser(null);
    setActiveFormTab('general');
    const initialRole = activeTab === 'company' ? 'company' : 'user';
    const defaultPerms = getDefaultSectionPermissions(initialRole);
    sections.forEach(s => {
      if (!defaultPerms[s.id]) {
        defaultPerms[s.id] = { view: false, create: false, edit: false, delete: false };
      }
    });

    setUserForm({
      displayName: '',
      username: '',
      email: '',
      password: '',
      role: initialRole,
      photoURL: '',
      permissions: defaultPerms,
      allowedBranches: [],
      companyId: '',
      companyName: '',
      companyStatus: 'inactive'
    });
    setError('');
    setIsAddDialogOpen(true);
  };

  const handleOpenEdit = (user: UserProfile) => {
    setSelectedUser(user);
    setActiveFormTab('general');
    const existingPerms = { ...(user.permissions || getDefaultSectionPermissions(user.role)) };
    sections.forEach(s => {
      if (!existingPerms[s.id]) {
        existingPerms[s.id] = { view: false, create: false, edit: false, delete: false };
      }
    });

    setUserForm({
      displayName: user.displayName,
      username: user.username || '',
      email: user.email || '',
      password: '---', 
      role: user.role,
      photoURL: user.photoURL || '',
      permissions: existingPerms,
      allowedBranches: user.allowedBranches || [],
      companyId: user.companyId || '',
      companyName: user.companyName || '',
      companyStatus: user.companyStatus || 'inactive'
    });
    setError('');
    setIsEditDialogOpen(true);
  };

  const saveUser = async () => {
    if (!userForm.displayName) {
      setError("تکایە ناڤێ تەواو بنڤێسە");
      return;
    }
    if (!userForm.username) {
      setError("تکایە ناڤێ بکارهێنەری بنڤێسە");
      return;
    }
    if (userForm.role === 'company' && !userForm.companyId) {
      setError("تکایە کۆمپانیا پەیوەندیدار دەستنیشان بکە");
      return;
    }
    if (!selectedUser && !userForm.password) {
      setError("تکایە پەیڤا نهێنی بنڤێسە");
      return;
    }
    if (!selectedUser && userForm.password.length < 6) {
      setError("پەیڤا نهێنی پێدڤییە کێمتر نەبیت ژ 6 پیتان");
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      if (selectedUser) {
        await updateDoc(doc(db, 'users', selectedUser.id), {
          displayName: userForm.displayName,
          email: userForm.email.trim().toLowerCase() || selectedUser.email,
          role: userForm.role,
          photoURL: userForm.photoURL || selectedUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userForm.username}`,
          permissions: userForm.permissions,
          allowedBranches: userForm.allowedBranches,
          companyId: userForm.role === 'company' ? userForm.companyId : '',
          companyName: userForm.role === 'company' ? userForm.companyName : '',
          companyStatus: userForm.role === 'company' ? (userForm.companyStatus || 'inactive') : ''
        });
        toast.success("گۆڕانکاریێن بکارهێنەری هاتنە پاشکەفتکرن");
        setIsEditDialogOpen(false);
      } else {
        // Validate username (no spaces, special chars)
        const usernameRegex = /^[a-zA-Z0-9._-]+$/;
        if (!usernameRegex.test(userForm.username)) {
          setError("ناڤێ بکارهێنەری بتنێ دشێت پیت و ژمارە و (. - _) تێدا بن و بێ بۆشایی (space)");
          setIsSaving(false);
          return;
        }

        // Proactive check in Firestore for absolute certainty (check both username and email)
        const usernameLower = userForm.username.toLowerCase();
        const customEmailLower = userForm.email ? userForm.email.toLowerCase().trim() : '';
        const userEmail = customEmailLower || `${usernameLower}@lab.local`;
        
        const qUsername = query(collection(db, 'users'), where('username', '==', usernameLower));
        const qEmail = query(collection(db, 'users'), where('email', '==', userEmail));
        
        const [snapUsername, snapEmail] = await Promise.all([
          getDocs(qUsername),
          getDocs(qEmail)
        ]);

        if (!snapUsername.empty) {
          setError("ئەڤ ناڤێ بکارهێنەری یێ هاتییە بکارئینان، تکایە ئێکێ دی هەلبژێرە");
          setIsSaving(false);
          return;
        }

        if (customEmailLower && !snapEmail.empty) {
          setError("ئەڤ ئیمێلە یێ هاتییە بکارئینان، تکایە ئێکێ دی هەلبژێرە");
          setIsSaving(false);
          return;
        }

        const userCred = await registerWithUsername(userForm.username, userForm.password, userEmail);
        const actualEmail = userCred.user.email || userEmail;
        await setDoc(doc(db, 'users', userCred.user.uid), {
          uid: userCred.user.uid,
          displayName: userForm.displayName,
          email: actualEmail,
          username: usernameLower,
          photoURL: userForm.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userForm.username}`,
          role: userForm.role,
          permissions: userForm.permissions,
          allowedBranches: userForm.allowedBranches,
          companyId: userForm.role === 'company' ? userForm.companyId : '',
          companyName: userForm.role === 'company' ? userForm.companyName : '',
          companyStatus: userForm.role === 'company' ? (userForm.companyStatus || 'inactive') : '',
          createdAt: serverTimestamp()
        });
        toast.success("بکارهێنەر ب سەرکەفتی هاتە تۆمارکرن");
        setIsAddDialogOpen(false);
      }
    } catch (err: any) {
      console.error("User save error:", err);
      
      // Robust error detection
      const errorCode = (err.code || "").toString();
      const errorMessage = (err.message || "").toString();
      const errorString = String(err).toLowerCase();
      
      let msg = "کێشەیەک رویدا د دەمێ پاشکەفتکرنێ دا";

      if (
        errorCode.includes('email-already-in-use') || 
        errorMessage.includes('email-already-in-use') ||
        errorString.includes('email-already-in-use')
      ) {
        msg = "ئەڤ ناڤێ بکارهێنەری یێ هاتییە بکارئینان، تکایە ئێکێ دی هەلبژێرە";
      } else if (
        errorCode.includes('weak-password') || 
        errorMessage.includes('weak-password') ||
        errorString.includes('weak-password')
      ) {
        msg = "پەیڤا نهێنی پێدڤییە کێمتر نەبیت ژ 6 پیتان";
      } else if (
        errorCode.includes('invalid-credential') || 
        errorMessage.includes('invalid-credential') ||
        errorString.includes('invalid-credential')
      ) {
        msg = "ناڤێ بکارهێنەری یان پاسۆرد یێ شاشی یە.";
      } else if (errorMessage) {
        // Clean up common Firebase noise from the message
        msg = errorMessage
          .replace(/^Firebase:\s+/i, '')
          .replace(/^Error\s+/i, '')
          .replace(/\(auth\/.*\)\.?/, '')
          .trim();
        
        if (!msg) msg = "کێشەیەک رویدا د دەمێ پاشکەفتکرنێ دا";
      }
      
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!selectedUser) return;
    try {
      await deleteDoc(doc(db, 'users', selectedUser.id));
      setIsDeleteDialogOpen(false);
    } catch (error) {
      console.error("Error deleting user:", error);
    }
  };

  const filteredUsers = users.filter(u => {
    const matchSearch = u.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchSearch) return false;
    return activeTab === 'system' ? u.role !== 'company' : u.role === 'company';
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 500000) { // 0.5MB limit for Firestore base64
        setError("قەبارێ وێنەی زۆرە، تکایە وێنەیەکی بچوکتر هەلبژێرە (کێمتر ژ 500KB)");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setUserForm({ ...userForm, photoURL: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const totalUsersCount = users.length;
  const adminCount = users.filter(u => u.role === 'admin').length;
  const supervisorCount = users.filter(u => u.role === 'supervisor').length;
  const companyUserCount = users.filter(u => u.role === 'company').length;
  const standardCount = users.filter(u => u.role !== 'admin' && u.role !== 'supervisor' && u.role !== 'company').length;

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-3.5 lg:p-6 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300 animate-in fade-in duration-300" dir="rtl">
      
      {/* SECTION 1: Clean page header card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-5 mb-5 shrink-0" dir="rtl">
        <div className="space-y-1 text-right flex-1">
          <h2 className="text-xl font-black text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2">
            <Users className="h-5 w-5 text-primary shrink-0" />
            <span>رێڤەبەرییا بکارهێنەران</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            <span>سەرەکی</span>
            <span className="opacity-40 font-normal">/</span>
            <span>ڕێکخستن</span>
            <span className="opacity-40 font-normal">/</span>
            <span className="text-primary font-black">بکارهێنەر</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Custom Search Box */}
          <div className="relative group w-full sm:w-[240px]">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
            <Input
              placeholder="گەڕیان..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 pr-9 pl-4 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-[13px] font-bold text-right shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none"
              dir="rtl"
            />
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/40 dark:border-slate-800/40 shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                "p-1.5 rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center h-8 w-8",
                viewMode === 'grid'
                  ? "bg-white dark:bg-slate-900 text-primary shadow-xs border border-slate-200/10"
                  : "text-slate-400 hover:text-slate-600 dark:text-slate-500"
              )}
              title="تەماشاکرنا ب شێوازێ کارت"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={cn(
                "p-1.5 rounded-lg transition-all duration-200 cursor-pointer flex items-center justify-center h-8 w-8",
                viewMode === 'table'
                  ? "bg-white dark:bg-slate-900 text-primary shadow-xs border border-slate-200/10"
                  : "text-slate-400 hover:text-slate-600 dark:text-slate-500"
              )}
              title="تەماشاکرنا ب شێوازێ خشتە"
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {isAdmin && (
            <Button 
              onClick={handleOpenAdd}
              className="h-10 w-full sm:w-auto rounded-xl px-4 font-black text-[11px] gap-1.5 bg-primary hover:bg-primary/95 text-white shadow-xs hover:scale-[1.01] active:scale-95 transition-all cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              زێدەکرنا بکارهێنەری
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: Clean and Simple Metric Cards Area */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5 shrink-0">
        {[
          { label: 'کۆما بکارهێنەران', value: totalUsersCount, sub: 'بکارهێنەر', icon: Users, bg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' },
          { label: 'رێڤەبەرێن سیستەمی', value: adminCount, sub: 'رێڤەبەر', icon: Shield, bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
          { label: 'سەرپەرشتیاران', value: supervisorCount, sub: 'سەرپەرشتیار', icon: ShieldCheck, bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
          { label: 'بکارهێنەرێن کۆمپانیا', value: companyUserCount, sub: 'کۆمپانیا', icon: Building2, bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
        ].map((item, idx) => (
          <div
            key={idx}
            className="bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl p-4 flex items-center justify-between transition-all duration-200 shadow-xs hover:shadow-sm"
          >
            <div className="space-y-1.5 text-right">
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 block leading-none">{item.label}</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-none font-sans">{item.value}</span>
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
              </div>
            </div>
            <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs", item.bg)}>
              <item.icon className="h-4.5 w-4.5" />
            </div>
          </div>
        ))}
      </div>

      {/* Main Data Area - Updated for beautiful space utilization and modern list view */}
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-xs overflow-hidden transition-colors duration-300">
        
        {/* Custom Tab Switcher */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-850 p-1 rounded-xl border border-slate-200/50 dark:border-slate-800/40">
            <button
              onClick={() => { setActiveTab('system'); setCurrentPage(1); }}
              className={cn(
                "px-5 py-2.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-2 cursor-pointer select-none",
                activeTab === 'system'
                  ? "bg-white dark:bg-slate-900 text-primary shadow-xs border border-slate-200/20"
                  : "text-muted-foreground/75 hover:text-foreground hover:bg-slate-200/30"
              )}
            >
              <Users className="h-3.5 w-3.5" />
              <span>بkارهێنەرێن سیستەمی</span>
            </button>
            <button
              onClick={() => { setActiveTab('company'); setCurrentPage(1); }}
              className={cn(
                "px-5 py-2.5 rounded-lg text-[11px] font-black transition-all flex items-center gap-2 cursor-pointer select-none",
                activeTab === 'company'
                  ? "bg-white dark:bg-slate-900 text-primary shadow-xs border border-slate-200/20"
                  : "text-muted-foreground/75 hover:text-foreground hover:bg-slate-200/30"
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>تۆمارێن کۆمپانیان</span>
            </button>
          </div>
          
          <div className="text-right">
            <h3 className="text-sm font-black text-slate-850 dark:text-slate-100">
              {activeTab === 'system' ? 'لیستا بکارهێنەرێن تاقیگەهێ' : 'لیستا کۆمپانیێن مێوان'}
            </h3>
            <p className="text-[10px] text-muted-foreground/80 font-bold mt-0.5">
              {activeTab === 'system' ? 'رێڤەبەر، سەرپەرشتیار و کارمەندێن تاقیگەهێ' : 'کۆمپانیا و بریکارێن هاتییە تۆمارکرن ل سەر سیستەمی'}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-auto no-scrollbar">
          {viewMode === 'grid' ? (
            /* ==================== MODERN GRID VIEW ==================== */
            loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={`grid-skeleton-${i}`} className="bg-slate-50/50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/40 rounded-2xl p-5 space-y-4 animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-xl bg-muted shrink-0" />
                      <div className="space-y-2 flex-1">
                        <div className="h-3 w-1/2 bg-muted rounded" />
                        <div className="h-2 w-1/3 bg-muted rounded" />
                      </div>
                    </div>
                    <div className="space-y-2 pt-2">
                      <div className="h-2.5 w-full bg-muted rounded" />
                      <div className="h-2.5 w-5/6 bg-muted rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="h-72 flex flex-col items-center justify-center text-center p-6">
                <div className="h-14 w-14 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-100 dark:border-slate-800/80 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-3.5 shadow-sm">
                  <Users className="h-6 w-6" />
                </div>
                <h4 className="text-sm font-black text-slate-700 dark:text-slate-300">چ داتا نەهاتنە دیتن</h4>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mt-1 max-w-xs leading-relaxed">گەڕیانەکا دی بکە یان بکارهێنەرەکێ نوی تۆمار بکە.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-6">
                {paginatedUsers.map((u, idx) => {
                  const isUserAdmin = u.role === 'admin';
                  const isUserSupervisor = u.role === 'supervisor';
                  const isUserCompany = u.role === 'company';
                  
                  return (
                    <div
                      key={u.id}
                      className="group relative bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl p-5 hover:shadow-sm transition-all duration-200 flex flex-col justify-between"
                    >
                      
                      {/* Dropdown controls (if Admin) */}
                      {/* Direct Edit/Delete Buttons (if Admin) */}
                      {isAdmin && (
                        <div className="absolute left-3 top-3.5 z-10 flex items-center gap-1.5 opacity-40 group-hover:opacity-100 transition-opacity">
                          <Button
                            onClick={() => handleOpenEdit(u)}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 dark:text-indigo-400 transition-all cursor-pointer border border-indigo-500/10 bg-slate-50/50 dark:bg-slate-900/50"
                            title="دەستکاریکرن"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            onClick={() => { setSelectedUser(u); setIsDeleteDialogOpen(true); }}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 dark:text-rose-400 transition-all cursor-pointer border border-rose-500/10 bg-slate-50/50 dark:bg-slate-900/50"
                            title="ژێبرن"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}

                      {/* Main Card Header with Avatar & Title */}
                      <div className="space-y-4">
                        <div className="flex items-start gap-3.5">
                          {/* Beautiful Avatar */}
                          <Avatar className="h-12 w-12 rounded-xl border border-slate-100 dark:border-slate-800 shrink-0 shadow-sm">
                            <AvatarImage src={u.photoURL} alt={u.displayName} className="object-cover" />
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-black uppercase rounded-xl">
                              {u.displayName?.substring(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          
                          <div className="flex flex-col text-right min-w-0 pr-1">
                            <span className="font-black text-slate-850 dark:text-slate-100 text-[14px] leading-tight truncate tracking-tight">{u.displayName}</span>
                            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-1 truncate">@{u.username || u.email?.split('@')[0]}</span>
                          </div>
                        </div>

                        {/* Badges / Status */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {/* Role Badge */}
                          <span className={cn(
                            "px-2.5 py-1 rounded-lg text-[9.5px] font-black border inline-flex items-center gap-1.5",
                            isUserAdmin ? "bg-rose-50 dark:bg-rose-950/10 text-rose-600 border-rose-100 dark:border-rose-950/20" : 
                            isUserSupervisor ? "bg-amber-50 dark:bg-amber-950/10 text-amber-600 border-amber-100 dark:border-amber-950/20" :
                            u.role === 'editor' ? "bg-emerald-50 dark:bg-emerald-950/10 text-emerald-600 border-emerald-100 dark:border-emerald-950/20" : 
                            u.role === 'manager' ? "bg-sky-50 dark:bg-sky-950/10 text-sky-600 border-sky-100 dark:border-sky-950/20" :
                            isUserCompany ? "bg-indigo-50 dark:bg-indigo-950/10 text-indigo-600 border-indigo-100 dark:border-indigo-950/20" :
                            "bg-slate-50 dark:bg-slate-900 text-slate-600 border-slate-100 dark:border-slate-800"
                          )}>
                            <div className={cn("h-1.5 w-1.5 rounded-full", 
                              isUserAdmin ? "bg-rose-500" :
                              isUserSupervisor ? "bg-amber-500" :
                              isUserCompany ? "bg-indigo-500" : "bg-primary"
                            )} />
                            {u.role === 'admin' ? 'رێڤەبەرێ سیستەمی' : 
                            u.role === 'supervisor' ? 'سەرپەرشتیار' : 
                            u.role === 'editor' ? 'دەستکاریکەر' : 
                            u.role === 'manager' ? 'رێڤەبەر ناڤباری' :
                            u.role === 'company' ? 'کۆمپانیا' :
                            u.role === 'viewer' ? 'تەماشاکەر' : 'بکارهێنەر'}
                          </span>

                          {/* Company status badge */}
                          {isUserCompany && (
                            <span className={cn(
                              "text-[9.5px] font-black px-2 py-1 rounded-lg border flex items-center gap-1.5",
                              u.companyStatus === 'active' 
                                ? "bg-emerald-50 dark:bg-emerald-950/10 text-emerald-600 border-emerald-100 dark:border-emerald-950/20" 
                                : "bg-rose-50 dark:bg-rose-950/10 text-rose-600 border-rose-100 dark:border-rose-950/20"
                            )}>
                              <span className={cn("h-1.5 w-1.5 rounded-full", u.companyStatus === 'active' ? "bg-emerald-500 animate-pulse" : "bg-rose-500")} />
                              {u.companyStatus === 'active' ? 'چالاك' : 'نەچالاك'}
                            </span>
                          )}
                        </div>

                        {/* Divider */}
                        <div className="border-t border-slate-100 dark:border-slate-850/60 pt-3.5 space-y-2.5">
                          {/* Email Address */}
                          {u.email && !u.email.endsWith('@lab.local') && (
                            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                              <Mail className="h-3.5 w-3.5 opacity-60" />
                              <span className="text-[11px] font-bold truncate ltr">{u.email}</span>
                            </div>
                          )}

                          {/* Allowed Branches Summary */}
                          {!isUserAdmin && u.allowedBranches && u.allowedBranches.length > 0 && (
                            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                              <AtSign className="h-3.5 w-3.5 opacity-60" />
                              <span className="text-[10px] font-bold truncate">
                                رێگەپێدری د {u.allowedBranches.length} لقی دا
                              </span>
                            </div>
                          )}

                          {/* Allowed Sections / Permissions Summary */}
                          <div className="flex items-start gap-2 text-slate-500 dark:text-slate-400">
                            <ShieldCheck className="h-3.5 w-3.5 opacity-60 mt-0.5" />
                            <div className="flex-1">
                              {isUserAdmin ? (
                                <span className="text-[10px] font-black text-rose-500 bg-rose-500/5 border border-rose-500/10 px-2 py-0.5 rounded-md">دەستهەلاتا تەواو (Full Clearance)</span>
                              ) : (
                                <div className="flex gap-1 flex-wrap">
                                  {Object.entries(u.permissions || {}).filter(([_, p]: any) => p.view).slice(0, 3).map(([id, _]) => {
                                    const section = sections.find(s => s.id === id);
                                    return (
                                      <span key={id} className="text-[9.5px] font-bold bg-slate-50 dark:bg-slate-850 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-md border border-slate-100 dark:border-slate-800/80 truncate max-w-[85px]">
                                        {section?.label || id}
                                      </span>
                                    );
                                  })}
                                  {Object.keys(u.permissions || {}).filter(id => u.permissions?.[id]?.view).length > 3 && (
                                    <span className="text-[9.5px] font-black bg-primary/5 text-primary px-2 py-0.5 rounded-md border border-primary/10">
                                      +{Object.keys(u.permissions || {}).filter(id => u.permissions?.[id]?.view).length - 3} دی
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* If guest company, show company name */}
                          {isUserCompany && u.companyName && (
                            <div className="flex items-center gap-2 text-primary">
                              <Building2 className="h-3.5 w-3.5 opacity-65" />
                              <span className="text-[11px] font-black">{u.companyName}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Card Footer with registration date */}
                      <div className="border-t border-slate-50 dark:border-slate-850/40 mt-4 pt-3 flex items-center justify-between text-slate-400 dark:text-slate-500">
                        <span className="text-[9.5px] font-bold">ناسنامە: {u.uid.substring(0, 8).toUpperCase()}</span>
                        <span className="text-[9.5px] font-bold flex items-center gap-1 tabular-nums">
                          <span>هاتییە تۆمارکرن:</span>
                          <span>{u.createdAt?.toDate ? format(u.createdAt.toDate(), 'yyyy/MM/dd') : '---'}</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* ==================== PREMIUM TABLE VIEW ==================== */
            <Table dir="rtl">
              <TableHeader className="bg-slate-50/50 dark:bg-slate-900/50 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/80">
                <TableRow className="border-none hover:bg-transparent">
                  <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 pr-6 w-12 text-muted-foreground/50">#</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/50">بکارهێنەر</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/50">ناسنامە</TableHead>
                  <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/50">پلە</TableHead>
                  {activeTab === 'system' ? (
                    <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/50">
                      دەستهەلاتێن بەشان
                    </TableHead>
                  ) : (
                    <>
                      <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/50">
                        ناڤێ کۆمپانیێ
                      </TableHead>
                      <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/50">
                        ڕەوشا ئەکاونتی
                      </TableHead>
                    </>
                  )}
                  <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-12 text-muted-foreground/50">مێژوو</TableHead>
                  {isAdmin && <TableHead className="text-center text-[10px] font-black h-12 pl-6 w-12"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10">
                      {Array.from({ length: activeTab === 'system' ? (isAdmin ? 7 : 6) : (isAdmin ? 8 : 7) }).map((_, j) => (
                        <TableCell key={j} className="h-14"><div className="h-2 w-16 bg-muted rounded-full"></div></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={activeTab === 'system' ? (isAdmin ? 7 : 6) : (isAdmin ? 8 : 7)} className="h-64 text-center">
                      <div className="flex flex-col items-center gap-3 opacity-20 italic">
                        <Users className="h-10 w-10 text-muted-foreground" />
                        <p className="text-[10px] font-bold uppercase tracking-wider">داتا نەهاتە دیتن</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedUsers.map((u, index) => {
                    const serialNumber = (currentPage - 1) * itemsPerPage + index + 1;
                    return (
                      <TableRow 
                        key={u.id} 
                        className="hover:bg-primary/[0.02] transition-colors border-border/10 group cursor-pointer duration-250 hover:shadow-inner"
                      >
                        <TableCell className="font-bold text-muted-foreground/20 text-[10px] pr-6 tabular-nums">
                          {serialNumber.toString().padStart(4, '0')}
                        </TableCell>
                        
                        <TableCell className="h-12">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8 rounded-lg border border-border/20 shadow-sm shrink-0">
                              <AvatarImage src={u.photoURL} alt={u.displayName} className="object-cover" />
                              <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-black uppercase">
                                {u.displayName?.substring(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col text-right">
                              <span className="font-bold text-foreground text-[13px] tracking-tight">{u.displayName}</span>
                              <span className="text-[10px] font-medium text-primary/60 flex items-center gap-1.5 justify-end">
                                <span>@{u.username || u.email?.split('@')[0]}</span>
                                {u.email && !u.email.endsWith('@lab.local') && (
                                  <span className="text-[9.5px] opacity-75 font-normal ltr">({u.email})</span>
                                )}
                              </span>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <span className="text-[10px] font-bold font-mono text-muted-foreground/60 bg-muted/40 px-2.5 py-1 rounded-lg border border-border/10 tracking-wider">
                            {u.uid.substring(0, 8).toUpperCase()}
                          </span>
                        </TableCell>

                        <TableCell className="text-center">
                          <span className={cn(
                            "px-2.5 py-0.5 rounded-full text-[9px] font-bold border inline-flex items-center justify-center h-5 min-w-[75px]",
                            u.role === 'admin' ? "bg-rose-500/10 text-rose-600 border-rose-500/20" : 
                            u.role === 'supervisor' ? "bg-indigo-500/10 text-indigo-600 border-indigo-500/20" :
                            u.role === 'editor' ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : 
                            u.role === 'manager' ? "bg-sky-500/10 text-sky-600 border-sky-500/20" :
                            u.role === 'company' ? "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 dark:bg-indigo-400/5 dark:text-indigo-350" :
                            "bg-amber-500/10 text-amber-600 border-amber-500/20"
                          )}>
                            {u.role === 'admin' ? 'رێڤەبەرێ سیستەمی' : 
                            u.role === 'supervisor' ? 'سەرپەرشتیار' : 
                            u.role === 'editor' ? 'دەستکاریکەر' : 
                            u.role === 'manager' ? 'رێڤەبەر ناڤباری' :
                            u.role === 'company' ? 'کۆمپانیا' :
                            u.role === 'viewer' ? 'تەماشاکەر' : 'بکارهێنەر'}
                          </span>
                        </TableCell>

                        {activeTab === 'system' ? (
                          <TableCell>
                            <div className="flex gap-1.5 flex-wrap max-w-[280px]">
                              {u.role === 'admin' ? (
                                <span className="text-[9px] font-bold text-indigo-500/60 uppercase">Full Clearance</span>
                              ) : (
                                Object.entries(u.permissions || {}).filter(([_, p]: any) => p.view).slice(0, 10).map(([id, _]) => {
                                  const section = sections.find(s => s.id === id);
                                  return (
                                    <span key={id} className="text-[9px] font-bold bg-muted/40 text-muted-foreground/65 px-2.5 py-0.5 rounded-md border border-border/10 truncate max-w-[125px]">
                                      {section?.label || id}
                                    </span>
                                  );
                                })
                              )}
                              {u.role !== 'admin' && Object.keys(u.permissions || {}).filter(id => u.permissions?.[id]?.view).length > 10 && (
                                <span className="text-[9px] font-bold text-muted-foreground/30 self-center">+{Object.keys(u.permissions || {}).filter(id => u.permissions?.[id]?.view).length - 10}</span>
                              )}
                            </div>
                          </TableCell>
                        ) : (
                          <>
                            <TableCell className="text-right">
                              <span className="text-[12px] font-black text-primary bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/25 font-sans">
                                {u.companyName || 'دیار نەکری'}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <span className={cn(
                                "text-[10px] font-black px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 border",
                                u.companyStatus === 'active' 
                                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20" 
                                  : "bg-rose-500/10 text-rose-600 border border-rose-500/20"
                              )}>
                                <span className={cn("h-1.5 w-1.5 rounded-full", u.companyStatus === 'active' ? "bg-emerald-500 animate-pulse" : "bg-rose-500")} />
                                {u.companyStatus === 'active' ? 'چالاك' : 'نەچالاك'}
                              </span>
                            </TableCell>
                          </>
                        )}

                        <TableCell className="text-center text-[10px] font-bold text-muted-foreground/40 tabular-nums">
                           {u.createdAt?.toDate ? format(u.createdAt.toDate(), 'yyyy/MM/dd') : '---'}
                        </TableCell>

                        {isAdmin && (
                          <TableCell className="pl-6 text-center" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                onClick={() => handleOpenEdit(u)}
                                variant="ghost"
                                size="icon"
                                className="h-7.5 w-7.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 dark:text-indigo-400 transition-colors cursor-pointer border border-indigo-500/10"
                                title="دەستکاریکرن"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                onClick={() => { setSelectedUser(u); setIsDeleteDialogOpen(true); }}
                                variant="ghost"
                                size="icon"
                                className="h-7.5 w-7.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 dark:text-rose-400 transition-colors cursor-pointer border border-rose-500/10"
                                title="ژێبرن"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </div>
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-150 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-center shrink-0">
             <PaginationControl 
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
          </div>
        )}
      </div>

      <Dialog open={isAddDialogOpen || isEditDialogOpen} onOpenChange={(open) => { if(!open) { setIsAddDialogOpen(false); setIsEditDialogOpen(false); } }}>
        <DialogContent showCloseButton={false} className="sm:max-w-[640px] p-0 overflow-hidden rounded-[2rem] border border-border/30 shadow-2xl flex flex-col bg-background animate-in fade-in-50 zoom-in-95" dir="rtl">
          <div className="px-8 py-6 bg-muted/20 border-b border-border/30 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-sm border border-primary/5">
                <UserPlus className="h-5.5 w-5.5" />
              </div>
              <div className="text-right">
                <DialogTitle className="text-lg font-black tracking-tight text-foreground">
                  {isAddDialogOpen 
                    ? (userForm.role === 'manager' ? 'زێدەکرنا رێڤەبەر ناڤباری' : 'زێدەکرنا بکارهێنەری دی') 
                    : (userForm.role === 'manager' ? 'دەستکاریکرنا دەستهەلاتێ (رێڤەبەر ناڤباری)' : 'دەستکاریکرنا دەستهەلاتێ')
                  }
                </DialogTitle>
                <p className="text-muted-foreground/60 text-[10px] font-bold uppercase tracking-wider mt-0.5">سیستەمێ رێڤەبرنا گشتی و لقان</p>
              </div>
            </div>
            <button 
              onClick={() => { setIsAddDialogOpen(false); setIsEditDialogOpen(false); }}
              className="text-muted-foreground/50 hover:text-foreground text-xs font-bold px-3 py-2 rounded-xl hover:bg-muted/80 active:scale-95 transition-all duration-150 cursor-pointer"
            >
              داخستن
            </button>
          </div>

          {/* Navigation Tab Bar */}
          <div className="px-8 pt-5 pb-1">
            <div className="flex bg-muted/40 p-1.5 rounded-2xl border border-border/10">
              {[
                { id: 'general', label: 'زانیاریێن گشتی', icon: User },
                { id: 'sections', label: 'دەستهەلاتێن بەشان', icon: ShieldCheck },
                { id: 'branches', label: 'دەستهەلاتێن لقان', icon: AtSign },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeFormTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFormTab(tab.id as any)}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[12px] font-bold transition-all duration-300 relative cursor-pointer select-none",
                      isActive 
                        ? "bg-card text-primary shadow-md shadow-primary/5 border border-border/15 scale-[1.01]" 
                        : "text-muted-foreground/60 hover:text-foreground hover:bg-muted/30"
                    )}
                  >
                    <Icon className={cn("h-4 w-4 transition-transform duration-300", isActive ? "text-primary scale-110" : "opacity-40")} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 p-8 space-y-6 text-right overflow-y-auto max-h-[58vh] no-scrollbar">
            {error && (
              <div className="bg-rose-500/5 border border-rose-500/10 text-rose-500 p-4 rounded-xl text-[11px] font-bold text-center leading-relaxed">
                {error}
              </div>
            )}

            {activeFormTab === 'general' && (
              <div className="space-y-6">
                {/* Avatar Upload Section inside active tab */}
                <div className="flex items-center gap-5 bg-muted/15 p-5 rounded-2xl border border-border/30 shadow-inner">
                   <div className="relative group shrink-0">
                     <div className="h-20 w-20 rounded-2xl overflow-hidden border-2 border-border/40 bg-muted/50 shadow-sm transition-all duration-300 group-hover:scale-[1.03] group-hover:border-primary/50">
                        {userForm.photoURL ? (
                          <img src={userForm.photoURL} alt="Preview" className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-primary/[0.03] text-primary">
                            <User className="h-7 w-7 opacity-20" />
                          </div>
                        )}
                     </div>
                     <label 
                      htmlFor="user-image"
                      className="absolute -bottom-1 -right-1 h-7.5 w-7.5 rounded-lg bg-primary text-white flex items-center justify-center shadow-md cursor-pointer hover:bg-primary-dark transition-all hover:scale-105 active:scale-95"
                     >
                        <Camera className="h-3.5 w-3.5" />
                        <input 
                          id="user-image" 
                          type="file" 
                          accept="image/*" 
                          className="hidden" 
                          onChange={handleImageChange}
                        />
                     </label>
                   </div>
                   <div className="text-right flex-1">
                      <h4 className="text-[12px] font-black text-foreground">وێنێ پروفایلی</h4>
                      <p className="text-[9.5px] text-muted-foreground/60 mt-1 leading-relaxed">تکایە وێنەیەکی فەرمی یان گونجاو هەلبژێرە د قالبێ چوارگۆشەدا<br />قەبارە دڤێت کێمتر بیت ژ 500KB</p>
                   </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5 text-right">
                    <Label className="text-[11px] font-bold text-muted-foreground/60 mr-1">ناڤێ تەواو</Label>
                    <div className="relative">
                      <User className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/45 pointer-events-none" />
                      <Input 
                        value={userForm.displayName} 
                        onChange={(e) => setUserForm({...userForm, displayName: e.target.value})} 
                        className="h-11 pr-10 rounded-xl bg-card border border-border/35 text-xs font-bold focus:bg-background transition-all text-right focus:border-primary/50 focus:ring-4 focus:ring-primary/5" 
                        placeholder="Hemin Ali"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-1.5 text-right">
                    <Label className="text-[11px] font-bold text-muted-foreground/60 mr-1">ناڤێ بکارهێنەری</Label>
                    <div className="relative">
                      <Fingerprint className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/45 pointer-events-none" />
                      <Input 
                        value={userForm.username} 
                        disabled={isEditDialogOpen} 
                        onChange={(e) => setUserForm({...userForm, username: e.target.value.trim()})} 
                        className="h-11 pr-10 rounded-xl bg-card border border-border/35 text-xs font-bold font-mono focus:bg-background transition-all disabled:opacity-50 text-right focus:border-primary/50 focus:ring-4 focus:ring-primary/5" 
                        placeholder="user.23"
                      />
                    </div>
                  </div>

                  {isAddDialogOpen && (
                    <div className="space-y-1.5 text-right">
                      <Label className="text-[11px] font-bold text-muted-foreground/60 mr-1">پەیڤا نهێنی (Password)</Label>
                      <div className="relative">
                        <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/45 pointer-events-none" />
                        <Input 
                          type="password" 
                          value={userForm.password} 
                          onChange={(e) => setUserForm({...userForm, password: e.target.value})} 
                          className="h-11 pr-10 rounded-xl bg-card border border-border/35 text-xs font-bold focus:bg-background transition-all text-right focus:border-primary/50 focus:ring-4 focus:ring-primary/5" 
                          placeholder="••••••••"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 text-right">
                    <Label className="text-[11px] font-bold text-muted-foreground/60 mr-1">دەستهەلات (Role)</Label>
                    <div className="relative">
                      <ShieldCheck className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/45 z-10 pointer-events-none" />
                      <Select value={userForm.role} onValueChange={(v: any) => {
                        const defaultPerms = getDefaultSectionPermissions(v);
                        sections.forEach(s => {
                          if (!defaultPerms[s.id]) {
                            defaultPerms[s.id] = { view: false, create: false, edit: false, delete: false };
                          }
                        });
                        setUserForm({
                          ...userForm,
                          role: v,
                          permissions: defaultPerms,
                          companyId: v === 'company' ? userForm.companyId : '',
                          companyName: v === 'company' ? userForm.companyName : '',
                          companyStatus: v === 'company' ? (userForm.companyStatus || 'inactive') : 'inactive'
                        });
                      }}>
                        <SelectTrigger className="h-11 pr-10 rounded-xl bg-card border border-border/35 text-xs font-bold focus:bg-background transition-all text-right focus:border-primary/50 focus:ring-4 focus:ring-primary/5">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border border-border/40 shadow-xl" dir="rtl">
                          <SelectItem value="admin" className="rounded-lg text-xs font-bold cursor-pointer">Administrator (رێڤەبەرێ سیستەمی)</SelectItem>
                          <SelectItem value="supervisor" className="rounded-lg text-xs font-bold cursor-pointer">Supervisor (سەرپەرشتیار)</SelectItem>
                          <SelectItem value="editor" className="rounded-lg text-xs font-bold cursor-pointer">Editor (دەستکاریکەر)</SelectItem>
                          <SelectItem value="manager" className="rounded-lg text-xs font-bold cursor-pointer">Director (رێڤەبەر ناڤباری)</SelectItem>
                          <SelectItem value="viewer" className="rounded-lg text-xs font-bold cursor-pointer">Viewer (تەماشاکەر)</SelectItem>
                          <SelectItem value="user" className="rounded-lg text-xs font-bold cursor-pointer">Standard User (بکارهێنەر)</SelectItem>
                          <SelectItem value="company" className="rounded-lg text-xs font-bold cursor-pointer">Company (کۆمپانیا)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {userForm.role === 'company' && (
                    <>
                      <div className="space-y-1.5 text-right sm:col-span-2">
                        <Label className="text-[11px] font-bold text-muted-foreground/60 mr-1">دەسنیشانکرنا کۆمپانیێ (Select Company)</Label>
                        <div className="relative">
                          <Building2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/45 z-10 pointer-events-none" />
                          <Select 
                            value={userForm.companyId} 
                            onValueChange={(companyId) => {
                              const comp = companies.find(c => c.id === companyId);
                              setUserForm({
                                ...userForm,
                                companyId: companyId,
                                companyName: comp ? comp.name : ''
                              });
                            }}
                          >
                            <SelectTrigger className="h-11 pr-10 rounded-xl bg-card border border-border/35 text-xs font-bold focus:bg-background transition-all text-right focus:border-primary/50 focus:ring-4 focus:ring-primary/5 flex items-center justify-between">
                              <span className="truncate">
                                {userForm.companyId ? (companies.find(c => c.id === userForm.companyId)?.name || userForm.companyName || "کۆمپانیەکێ هەلبژێرە") : "کۆمپانیەکێ هەلبژێرە"}
                              </span>
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border border-border/40 shadow-xl" dir="rtl">
                              {companies.map(company => (
                                <SelectItem key={company.id} value={company.id} className="rounded-lg text-xs font-bold cursor-pointer">
                                  {company.name} ({company.code})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Active / Inactive Buttons */}
                      <div className="space-y-2 text-right sm:col-span-2 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-border/40">
                        <Label className="text-[11px] font-bold text-muted-foreground/60 block">رەوشا پورتالا کۆمپانیێ (Company Portal Status)</Label>
                        <div className="flex gap-3 mt-1.5">
                          <button
                            type="button"
                            onClick={() => setUserForm({ ...userForm, companyStatus: 'active' })}
                            className={cn(
                              "flex-1 flex items-center justify-center gap-2 h-11 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                              userForm.companyStatus === 'active'
                                ? "bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-500/10"
                                : "bg-card border-border text-muted-foreground hover:bg-muted/40"
                            )}
                          >
                            <div className={cn("h-2 w-2 rounded-full", userForm.companyStatus === 'active' ? "bg-white animate-pulse" : "bg-muted-foreground/45")} />
                            <span>چالاك (Active)</span>
                          </button>
                          
                          <button
                            type="button"
                            onClick={() => setUserForm({ ...userForm, companyStatus: 'inactive' })}
                            className={cn(
                              "flex-1 flex items-center justify-center gap-2 h-11 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                              (userForm.companyStatus === 'inactive' || !userForm.companyStatus)
                                ? "bg-rose-600 border-rose-600 text-white shadow-md shadow-rose-500/10"
                                : "bg-card border-border text-muted-foreground hover:bg-muted/40"
                            )}
                          >
                            <div className={cn("h-2 w-2 rounded-full", (userForm.companyStatus === 'inactive' || !userForm.companyStatus) ? "bg-white animate-pulse" : "bg-muted-foreground/45")} />
                            <span>نەچالاك (Inactive)</span>
                          </button>
                        </div>
                        <p className="text-[10px] text-muted-foreground/60 mt-1 mr-1">
                          {userForm.companyStatus === 'active' 
                            ? "کۆمپانیا دشێت هەمی نمونە و پشکنینێن ژێر کار و تمامبووی ببیند" 
                            : "کۆمپانیا دشێت بتنێ ئەو پشکنین و راپۆرتان ببینیت یێن هاتینە ئەرشیفکرن (تەواوبووی و پارەداین)"}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {activeFormTab === 'sections' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-muted-foreground/60">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="text-[11px] font-bold uppercase tracking-wider">دیارکرنا دەستهەلاتێن بەشێن سیستمێ</span>
                  </div>
                  {userForm.role !== 'admin' && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        const allPerms: any = {};
                        sections.forEach(s => {
                          allPerms[s.id] = { view: true, create: true, edit: true, delete: true };
                        });
                        setUserForm({ ...userForm, permissions: allPerms });
                      }}
                      className="h-8 px-3 rounded-lg text-[10px] font-bold border border-border/30 hover:text-primary hover:bg-muted/30 hover:border-primary/30 transition-all cursor-pointer"
                    >
                      دانا هەمی دەستهەلاتان
                    </Button>
                  )}
                </div>

                {userForm.role === 'admin' ? (
                  <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 text-center space-y-2">
                    <Shield className="h-8 w-8 text-primary mx-auto opacity-80" />
                    <h5 className="text-xs font-black text-primary">ئەڤ بکارهێنەرە رێڤەبەرێ سیستەمی یە (Admin)</h5>
                    <p className="text-[10px] text-muted-foreground/75 max-w-sm mx-auto leading-relaxed">
                      هەمی دەستهەلاتێن پێدڤی بۆ هاتینە دان ب ئۆتۆماتیکی و پێدڤی ناکەت مۆد جیاواز دیار بکی.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                    {sections.map(s => (
                      <div key={s.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-2xl border border-border/35 bg-card hover:border-primary/20 hover:shadow-sm transition-all gap-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-lg bg-muted/60 flex items-center justify-center text-[10px] font-bold text-muted-foreground/75 border border-border/15">
                            {s.label.substring(0, 1)}
                          </div>
                          <span className="text-xs font-black text-foreground">{s.label}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto">
                           {/* View */}
                           <button
                             type="button"
                             onClick={() => {
                               const isChecked = !getUserPermissionValue(s.id, 'view');
                               setUserForm({
                                 ...userForm,
                                 permissions: {
                                   ...userForm.permissions,
                                   [s.id]: { 
                                     view: isChecked, 
                                     create: isChecked ? getUserPermissionValue(s.id, 'create') : false, 
                                     edit: isChecked ? getUserPermissionValue(s.id, 'edit') : false, 
                                     delete: isChecked ? getUserPermissionValue(s.id, 'delete') : false 
                                   }
                                 }
                               });
                             }}
                             className={cn(
                               "flex-1 sm:flex-initial flex items-center justify-center h-8 px-3 rounded-xl text-[10px] font-bold border transition-all duration-255 cursor-pointer select-none",
                               getUserPermissionValue(s.id, 'view')
                                 ? "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 shadow-sm shadow-indigo-500/5 font-black"
                                 : "bg-muted/30 text-muted-foreground/60 border-transparent hover:bg-muted/50"
                             )}
                           >
                             بینین
                           </button>

                           {/* Create */}
                           <button
                             type="button"
                             onClick={() => {
                               const isChecked = !getUserPermissionValue(s.id, 'create');
                               setUserForm({
                                 ...userForm,
                                 permissions: {
                                   ...userForm.permissions,
                                   [s.id]: { 
                                     view: isChecked || getUserPermissionValue(s.id, 'view'), 
                                     create: isChecked, 
                                     edit: getUserPermissionValue(s.id, 'edit'),
                                     delete: getUserPermissionValue(s.id, 'delete')
                                   }
                                 }
                               });
                             }}
                             className={cn(
                               "flex-1 sm:flex-initial flex items-center justify-center h-8 px-3 rounded-xl text-[10px] font-bold border transition-all duration-255 cursor-pointer select-none",
                               getUserPermissionValue(s.id, 'create')
                                 ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 shadow-sm shadow-emerald-500/5 font-black"
                                 : "bg-muted/30 text-muted-foreground/60 border-transparent hover:bg-muted/50"
                             )}
                           >
                             زێدەکرن
                           </button>

                           {/* Edit */}
                           <button
                             type="button"
                             onClick={() => {
                               const isChecked = !getUserPermissionValue(s.id, 'edit');
                               setUserForm({
                                 ...userForm,
                                 permissions: {
                                   ...userForm.permissions,
                                   [s.id]: { 
                                     view: isChecked || getUserPermissionValue(s.id, 'view'), 
                                     create: getUserPermissionValue(s.id, 'create'),
                                     edit: isChecked, 
                                     delete: getUserPermissionValue(s.id, 'delete')
                                   }
                                 }
                               });
                             }}
                             className={cn(
                               "flex-1 sm:flex-initial flex items-center justify-center h-8 px-3 rounded-xl text-[10px] font-bold border transition-all duration-255 cursor-pointer select-none",
                               getUserPermissionValue(s.id, 'edit')
                                 ? "bg-amber-500/10 text-amber-600 border-amber-500/30 shadow-sm shadow-amber-500/5 font-black"
                                 : "bg-muted/30 text-muted-foreground/60 border-transparent hover:bg-muted/50"
                             )}
                           >
                             دەستکاریکرن
                           </button>

                           {/* Delete */}
                           <button
                             type="button"
                             onClick={() => {
                               const isChecked = !getUserPermissionValue(s.id, 'delete');
                               setUserForm({
                                 ...userForm,
                                 permissions: {
                                   ...userForm.permissions,
                                   [s.id]: { 
                                     view: isChecked || getUserPermissionValue(s.id, 'view'), 
                                     create: getUserPermissionValue(s.id, 'create'),
                                     edit: getUserPermissionValue(s.id, 'edit'),
                                     delete: isChecked 
                                   }
                                 }
                               });
                             }}
                             className={cn(
                               "flex-1 sm:flex-initial flex items-center justify-center h-8 px-3 rounded-xl text-[10px] font-bold border transition-all duration-255 cursor-pointer select-none",
                               getUserPermissionValue(s.id, 'delete')
                                 ? "bg-rose-500/10 text-rose-600 border-rose-500/20 shadow-sm shadow-rose-500/5 font-black"
                                 : "bg-muted/30 text-muted-foreground/60 border-transparent hover:bg-muted/50"
                             )}
                           >
                             ژێبرن
                           </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeFormTab === 'branches' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2 text-muted-foreground/60">
                    <AtSign className="h-4 w-4" />
                    <span className="text-[11px] font-bold uppercase tracking-wider">سەربەستیا لقی (موقع کار)</span>
                  </div>
                  {userForm.role !== 'admin' && userForm.allowedBranches.length === 0 && (
                    <span className="text-[9px] font-bold text-amber-500 animate-pulse bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20">
                      پێویستە لایەنگیریەک د لقەکێ دا هەبیت!
                    </span>
                  )}
                </div>

                {userForm.role === 'admin' ? (
                  <div className="bg-primary/5 border border-primary/10 rounded-2xl p-6 text-center space-y-2">
                    <Shield className="h-8 w-8 text-primary mx-auto opacity-80" />
                    <h5 className="text-xs font-black text-primary">رێڤەبەرێ سیستەمی ب ئۆتۆماتیکی دەستهەلاتا هەمی لقان هەیە</h5>
                    <p className="text-[10px] text-muted-foreground/75 max-w-sm mx-auto leading-relaxed">
                      هەلبژاردنا لقان پێویست نینە بۆ رێڤەبەرێ سیستەمی.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[350px] overflow-y-auto pr-1">
                    {branches.map(b => {
                      const isChecked = userForm.allowedBranches.includes(b.id);
                      return (
                        <div 
                          key={b.id} 
                          onClick={() => {
                            const cur = [...userForm.allowedBranches];
                            setUserForm({
                              ...userForm,
                              allowedBranches: isChecked ? cur.filter(id => id !== b.id) : [...cur, b.id]
                            });
                          }}
                          className={cn(
                            "flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer select-none duration-250 active:scale-[0.99]",
                            isChecked
                              ? "border-primary/80 bg-primary/[0.03] text-primary shadow-sm shadow-primary/5"
                              : "border-border/30 bg-muted/5 hover:shadow-inner hover:bg-muted/15"
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "h-5 w-5 rounded-lg border flex items-center justify-center transition-all duration-300",
                              isChecked ? "bg-primary border-primary text-white scale-110" : "border-border/30 bg-card"
                            )}>
                              {isChecked && <Plus className="h-3 w-3 rotate-45 stroke-[4px]" />}
                            </div>
                            <div className="flex flex-col text-right">
                              <span className="text-xs font-bold leading-none">{b.name}</span>
                              <span className="text-[9px] font-bold text-muted-foreground/50 mt-1 uppercase tracking-wider">کۆد: {b.code}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="px-8 py-5 bg-muted/20 border-t border-border/30 flex items-center justify-between">
            <Button 
              variant="ghost" 
              onClick={() => { setIsAddDialogOpen(false); setIsEditDialogOpen(false); }} 
              className="rounded-xl h-11 px-5 font-bold text-xs opacity-60 hover:opacity-100 hover:bg-muted/50 transition-all cursor-pointer"
            >
              پەشیمانبون
            </Button>
            <Button 
              onClick={saveUser} 
              disabled={isSaving} 
              className="rounded-xl h-11 px-8 font-black text-xs bg-primary text-white shadow-lg shadow-primary/15 hover:shadow-primary/30 hover:translate-y-[-1px] active:translate-y-[1px] transition-all gap-2 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Activity className="h-3.5 w-3.5 animate-spin" />
                  <span>پاشکەفتکرن...</span>
                </>
              ) : (
                <>
                  <span>{isAddDialogOpen ? 'تۆمارکرنا بکارهێنەری' : 'پاشکەفتکرنا گۆڕانکاریان'}</span>
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[380px] p-0 overflow-hidden rounded-[2.5rem] border-none shadow-premium bg-card/95 backdrop-blur-3xl" dir="rtl">
          <div className="p-10 text-center space-y-6">
            <div className="mx-auto w-24 h-24 rounded-[2rem] bg-rose-500/5 flex items-center justify-center relative">
              <div className="absolute inset-0 rounded-[2rem] bg-rose-500/10 rotate-6" />
              <div className="absolute inset-0 rounded-[2rem] bg-rose-500/10 -rotate-3" />
              <div className="relative w-16 h-16 rounded-2xl bg-rose-500/20 flex items-center justify-center">
                <Trash2 className="h-8 w-8 text-rose-500" />
              </div>
            </div>
            
            <div className="space-y-2">
              <DialogTitle className="text-xl font-bold text-foreground tracking-tight">پشتڕاستکرنا ژێبرنێ</DialogTitle>
              <p className="text-[13px] text-muted-foreground font-medium leading-relaxed px-4 opacity-70">
                ئەڤ بکارهێنەرە دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی و هەمی دەستهەلاتێن وی دێ ژناڤ چن. ئەڤ کارە ناهێتە پاشگەزکرن.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button 
                variant="ghost" 
                onClick={() => setIsDeleteDialogOpen(false)}
                className="h-12 rounded-2xl font-bold text-[13px] text-muted-foreground hover:bg-muted transition-all active:scale-95"
              >
                نەخێر
              </Button>
              <Button 
                onClick={confirmDelete}
                className="h-12 rounded-2xl bg-rose-500 text-white font-bold text-[13px] hover:bg-rose-600 transition-all shadow-lg shadow-rose-500/20 active:scale-95"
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
