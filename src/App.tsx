import * as React from 'react';
import { useEffect, useState } from 'react';
import { auth, signInWithGoogle, logout, db, loginWithUsername, registerNewUser, handleFirestoreError, OperationType } from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp, updateDoc, collection, query, orderBy, onSnapshot, getDocFromServer, limit, where, getDocs, addDoc } from 'firebase/firestore';
import { 
  LayoutGrid, 
  Users, 
  Settings, 
  LogOut, 
  Search, 
  Filter,
  Bell, 
  Menu,
  X,
  TrendingUp,
  UserCheck,
  DollarSign,
  CreditCard,
  Activity,
  Microscope,
  Building,
  Briefcase,
  Network,
  TestTubes,
  UserCog,
  Calculator,
  FileCheck,
  ClipboardCheck,
  BarChart3,
  FileText,
  Map,
  Lock,
  History,
  Sliders,
  ShieldCheck,
  FolderKanban,
  ChevronDown,
  Wallet,
  Timer,
  Layers,
  Clock,
  ArrowUpDown,
  Beaker,
  Building2,
  MapPin,
  Construction,
  Settings2,
  ClipboardList,
  FlaskConical,
  Layout,
  Database,
  Shield,
  User as UserIcon,
  Container,
  HardHat,
  Archive,
  MessageSquare,
  Mail,
  Fingerprint
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { KPICard } from './components/dashboard/kpi-card';
import { RecentTransactions } from './components/dashboard/recent-transactions';
import { SamplesView } from './components/dashboard/samples-view';
import { CompaniesView } from './components/dashboard/companies-view';
import { ProjectsView } from './components/dashboard/projects-view';
import { TestsView } from './components/dashboard/tests-view';
import { WorkersView } from './components/dashboard/workers-view';
import { SupervisorsView } from './components/dashboard/supervisors-view';
import { DepartmentsView } from './components/dashboard/departments-view';
import { SectionSamplesView } from './components/dashboard/section-samples-view';
import { AccountingView } from './components/dashboard/accounting-view';
import { BranchesView } from './components/dashboard/branches-view';
import { UsersView } from './components/dashboard/users-view';
import { ActivityView } from './components/dashboard/activity-view';
import { ReportsView } from './components/dashboard/reports-view';
import { ArchiveView } from './components/dashboard/archive-view';
import { OverviewView } from './components/dashboard/overview-view';
import { PermissionsView } from './components/dashboard/permissions-view';
import { SystemSettingsView } from './components/dashboard/system-settings-view';
import { CompanyPortalView } from './components/dashboard/company-portal-view';
import { ChatView } from './components/dashboard/chat-view';
import { ThemeToggle } from './components/theme-toggle';
import { NotificationsList } from './components/notifications-list';
import { motion, AnimatePresence } from 'motion/react';
import { getPermissions, getDefaultSectionPermissions } from './lib/permissions';
import { cn } from '@/lib/utils';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Toaster, toast } from 'sonner';

export default function App() {
  const [user, setUser] = useState<any | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [systemConfig, setSystemConfig] = useState<any>(null);
  const [isOutsideWorkingHours, setIsOutsideWorkingHours] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedCompanyForPortal, setSelectedCompanyForPortal] = useState<any>(null);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    'سەرەکی': true,
    'ڕاپۆرت و دارایى': false,
    'بەشێن تاقیگەهێ': false,
    'کۆمپانیا و پڕۆژە': false,
    'رێکخستن کارگێری': false,
    'بەڕێوەبردن': false
  });

  const toggleCategory = (title: string) => {
    setExpandedCategories(prev => {
      const isExpanding = !prev[title];
      const newState: Record<string, boolean> = {};
      Object.keys(prev).forEach(key => {
        newState[key] = false;
      });
      if (isExpanding) {
        newState[title] = true;
      }
      return newState;
    });
  };

  // System Config and Working Hours Lock Effect
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'system_settings', 'global'), (snapshot) => {
      if (snapshot.exists()) {
        setSystemConfig(snapshot.data());
      } else {
        setSystemConfig({
          workingHoursStart: '08:00',
          workingHoursEnd: '17:00'
        });
      }
    }, (error) => {
      console.error("Error subscribing to system settings in App:", error);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!systemConfig) return;
    
    const checkTime = () => {
      const start = systemConfig.workingHoursStart || '08:00';
      const end = systemConfig.workingHoursEnd || '17:00';
      
      const now = new Date();
      const currentMin = now.getHours() * 60 + now.getMinutes();
      
      const [sh, sm] = start.split(':').map(Number);
      const [eh, em] = end.split(':').map(Number);
      
      const startMin = sh * 60 + sm;
      const endMin = eh * 60 + em;
      
      let outside = false;
      if (startMin <= endMin) {
        outside = currentMin < startMin || currentMin > endMin;
      } else {
        // Overnight work hours
        outside = currentMin < startMin && currentMin > endMin;
      }
      setIsOutsideWorkingHours(outside);
    };

    checkTime();
    const interval = setInterval(checkTime, 15000); // Check every 15 seconds
    return () => clearInterval(interval);
  }, [systemConfig]);

  // Dynamic Theme Color Effect
  useEffect(() => {
    if (!systemConfig) return;
    const color = systemConfig.primaryColor || '#3b82f6';
    
    const hexToHsl = (hex: string): string => {
      try {
        if (!hex || typeof hex !== 'string') return '221.2 83.2% 53.3%';
        hex = hex.replace(/^#/, '').trim();
        if (hex.length === 3) {
          hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        }
        if (hex.length !== 6) {
          return '221.2 83.2% 53.3%';
        }
        const r = parseInt(hex.substring(0, 2), 16) / 255;
        const g = parseInt(hex.substring(2, 4), 16) / 255;
        const b = parseInt(hex.substring(4, 6), 16) / 255;

        if (isNaN(r) || isNaN(g) || isNaN(b)) {
          return '221.2 83.2% 53.3%';
        }

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h = 0, s = 0, l = (max + min) / 2;

        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
          }
          h /= 6;
        }

        h = Math.round(h * 360);
        s = Math.round(s * 100);
        l = Math.round(l * 100);

        return `${h} ${s}% ${l}%`;
      } catch (err) {
        console.error("hexToHsl error:", err);
        return '221.2 83.2% 53.3%';
      }
    };

    try {
      const hslVal = hexToHsl(color);
      document.documentElement.style.setProperty('--primary', hslVal);
      document.documentElement.style.setProperty('--ring', hslVal);
    } catch (e) {
      console.error("Error applying dynamic theme color:", e);
    }
  }, [systemConfig]);

  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalPaid: 0,
    totalUnpaid: 0,
    totalReports: 0,
    totalSamples: 0,
    totalUsers: 0
  });
  const [loginForm, setLoginForm] = useState({ username: '', password: '', displayName: '' });
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [allSamples, setAllSamples] = useState<any[]>([]);
  const [allPayments, setAllPayments] = useState<any[]>([]);
  const [muteLiveToasts, setMuteLiveToasts] = useState<boolean>(() => {
    return localStorage.getItem('muteLiveToasts') === 'true';
  });

  const muteLiveToastsRef = React.useRef(muteLiveToasts);
  React.useEffect(() => {
    muteLiveToastsRef.current = muteLiveToasts;
  }, [muteLiveToasts]);

  const handleToggleMuteLiveToasts = (value: boolean) => {
    setMuteLiveToasts(value);
    localStorage.setItem('muteLiveToasts', String(value));
  };
  const [labSections, setLabSections] = useState<{id: string, name: string}[]>([]);
  const [deptSortBy, setDeptSortBy] = useState<'name' | 'samples' | 'default'>('default');
  const [sectionCounts, setSectionCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!userProfile || userProfile.role === 'company') return;
    
    const isAdmin = userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const canViewSamples = isAdmin || userProfile.permissions?.samples?.view === true;
    if (!canViewSamples) return;

    // Listen to samples to aggregate counts for each department
    let q;
    if (isAdmin) {
      q = query(collection(db, 'samples'));
    } else {
      const branches = userProfile.allowedBranches || [];
      if (branches.length > 0) {
        q = query(collection(db, 'samples'), where('branchId', 'in', branches));
      } else {
        q = query(collection(db, 'samples'));
      }
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const counts: Record<string, number> = {};
      const samplesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAllSamples(samplesData);

      snapshot.docs.forEach(doc => {
        const data = doc.data();
        const deptId = data.departmentId || '';
        const dName = (data.departmentName || '').toLowerCase().trim();
        
        let resolvedId = '';
        
        const matchingSec = labSections.find(s => {
          const sId = s.id.toLowerCase().trim();
          const sName = s.name.toLowerCase().trim();
          const dIdLower = deptId.toLowerCase().trim();
          
          return sId === dIdLower || 
                 sName === dIdLower || 
                 sName === dName ||
                 (dName.includes('كونكریت') && sName.includes('کۆنکریت')) ||
                 (dName.includes('کۆنکریت') && sName.includes('كونكریت')) ||
                 (dName.includes('کونکریت') && sName.includes('کۆنکریت')) ||
                 (dName.includes('کونکریت') && sName.includes('كونكریت')) ||
                 (dIdLower.includes('كونكریت') && sName.includes('کۆنکریت')) ||
                 (dIdLower.includes('کۆنکریت') && sName.includes('كونكریت')) ||
                 (dIdLower.includes('کونکریت') && sName.includes('کۆنکریت')) ||
                 (dIdLower.includes('کونکریت') && sName.includes('كونكریت'));
        });

        if (matchingSec) {
          resolvedId = matchingSec.id;
        } else {
          const searchStr = `${deptId} ${data.departmentName || ''}`.toLowerCase();
          if (
            searchStr.includes('كونكریت') || 
            searchStr.includes('كۆنكریت') || 
            searchStr.includes('کۆنکریت') || 
            searchStr.includes('کونکریت') || 
            searchStr.includes('concrete')
          ) {
            resolvedId = 'dept_concrete';
          } else if (
            searchStr.includes('خاك') || 
            searchStr.includes('خاک') || 
            searchStr.includes('soil')
          ) {
            resolvedId = 'dept_soil';
          } else if (
            searchStr.includes('رێك و بان') || 
            searchStr.includes('ڕێك و بان') || 
            searchStr.includes('ئەسفەلت') || 
            searchStr.includes('اسفلت') || 
            searchStr.includes('asphalt') || 
            searchStr.includes('road')
          ) {
            resolvedId = 'dept_asphalt';
          } else if (
            searchStr.includes('كیمیا') || 
            searchStr.includes('کیمیا') || 
            searchStr.includes('chemical')
          ) {
            resolvedId = 'dept_chemical';
          } else {
            resolvedId = deptId || 'other';
          }
        }

        if (resolvedId) {
          counts[resolvedId] = (counts[resolvedId] || 0) + 1;
        }
      });
      setSectionCounts(counts);
      setStats(prev => ({ ...prev, totalSamples: snapshot.size }));
    }, (error) => {
      console.error("Error fetching samples for counts:", error);
    });
    return () => unsubscribe();
  }, [userProfile, labSections]);

  // Auto-seeding disabled of all data and departments on user request
  // This ensures no departments or records are automatically generated in the database.

  useEffect(() => {
    if (!userProfile) return;
    const q = query(collection(db, 'departments'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sections = snapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name }));
      // Sort by name in JS to handle missing createdAt or specific ordering without firestore index requirements
      sections.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      setLabSections(sections);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'departments');
    });
    return () => unsubscribe();
  }, [userProfile]);

  const handleMarkAllAsRead = async () => {
    if (!user || notifications.length === 0) return;
    
    const unreadNotifications = notifications.filter(n => !n.readBy?.includes(user.uid));
    
    for (const n of unreadNotifications) {
      try {
        const docRef = doc(db, 'notifications', n.id);
        await updateDoc(docRef, {
          readBy: [...(n.readBy || []), user.uid]
        });
      } catch (error) {
        console.error("Error marking notification as read:", error);
      }
    }
  };

  useEffect(() => {
    if (!user || !userProfile) return;

    let q = query(
      collection(db, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    // Filter by branch if not admin
    if (userProfile.role !== 'admin' && userProfile.allowedBranches?.length > 0) {
      q = query(
        collection(db, 'notifications'),
        where('branchId', 'in', [...userProfile.allowedBranches, null]),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
    }

    let isInitial = true;
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      if (!isInitial) {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data();
            // Show toast if notification was caused by another user or represents a systemic action, and toasts are not muted
            if (data.userId !== user?.uid && !muteLiveToastsRef.current) {
              const notifType = data.type || 'info';
              const text = `${data.title}: ${data.message}`;
              if (notifType === 'success') {
                toast.success(data.title, { description: data.message });
              } else if (notifType === 'warning') {
                toast.warning(data.title, { description: data.message });
              } else if (notifType === 'error') {
                toast.error(data.title, { description: data.message });
              } else {
                toast.info(data.title, { description: data.message });
              }
            }
          }
        });
      }
      isInitial = false;

      // Sync notifications to state
      setNotifications(docs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    });

    return () => unsubscribe();
  }, [user, userProfile]);

  useEffect(() => {
    if (!user || !userProfile || userProfile.role === 'company') return;

    const isAdmin = userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    const canViewAccounting = isAdmin || userProfile.permissions?.accounting?.view === true;
    const canViewReports = isAdmin || userProfile.permissions?.reports?.view === true;
    const canViewTests = isAdmin || userProfile.permissions?.tests?.view === true;

    let unsubPayments = () => {};
    let unsubReports = () => {};
    let unsubTests = () => {};

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Listen to payments for total revenue and uncollected payments
    if (canViewAccounting) {
      let q;
      let runAccountingListener = false;
      if (isAdmin) {
        q = query(collection(db, 'payments'));
      } else {
        const branches = userProfile.allowedBranches || [];
        if (branches.length > 0) {
          q = query(collection(db, 'payments'), where('branchId', 'in', branches));
        } else {
          q = query(collection(db, 'payments'));
        }
      }
      runAccountingListener = true;

      if (runAccountingListener && q) {
        unsubPayments = onSnapshot(q, (snapshot) => {
          const paymentsData = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          setAllPayments(paymentsData);
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, 'payments');
        });
      }
    }

    // Listen to reports
    if (canViewReports) {
      let q;
      let runReportsListener = false;
      const isAdminFlag = userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
      if (isAdminFlag) {
        q = query(collection(db, 'samples'));
      } else {
        const branches = userProfile.allowedBranches || [];
        if (branches.length > 0) {
          q = query(collection(db, 'samples'), where('branchId', 'in', branches));
        } else {
          q = query(collection(db, 'samples'));
        }
      }
      runReportsListener = true;

      if (runReportsListener && q) {
        unsubReports = onSnapshot(q, (snapshot) => {
          const count = snapshot.docs.filter(doc => doc.data().report?.pdfUrl).length;
          setStats(prev => ({ ...prev, totalReports: count }));
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, 'samples');
        });
      }
    }

    // Listen to tests
    if (canViewTests) {
      unsubTests = onSnapshot(collection(db, 'tests'), (snapshot) => {
        setStats(prev => ({ ...prev, totalTests: snapshot.size }));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'tests');
      });
    }

    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setStats(prev => ({ ...prev, totalUsers: snapshot.size }));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });

    return () => {
      unsubPayments();
      unsubReports();
      unsubTests();
      unsubUsers();
    };
  }, [user, userProfile]);

  useEffect(() => {
    if (!userProfile || userProfile.role === 'company') return;

    let paid = 0;
    let unpaid = 0;

    allPayments.forEach(p => {
      if (p.status === 'paid') {
        paid += (p.amount || 0);
      }
    });

    allSamples.forEach(sample => {
      const priceStr = String(sample.price || '0');
      const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
      
      const payment = allPayments.find(p => p.labCode === sample.labCode);
      if (payment) {
        if (payment.status === 'paid') {
          const remaining = numericPrice - (payment.amount || 0);
          if (remaining > 0) {
            unpaid += remaining;
          }
        } else {
          unpaid += numericPrice;
        }
      } else {
        unpaid += numericPrice;
      }
    });

    setStats(prev => ({
      ...prev,
      totalRevenue: paid + unpaid,
      totalPaid: paid,
      totalUnpaid: unpaid
    }));
  }, [allSamples, allPayments, userProfile]);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (currentUser) {
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          
          unsubProfile = onSnapshot(userRef, async (userSnap) => {
            let profileData;
            if (!userSnap.exists()) {
              const isVirtualEmail = currentUser.email?.endsWith('@lab.local');
              const role = currentUser.email?.toLowerCase() === 'labzakho7@gmail.com' ? 'admin' : 'user';
              
              // Default permissions for new users
              const defaultPermissions = getDefaultSectionPermissions(role);

              profileData = {
                uid: currentUser.uid,
                displayName: currentUser.displayName || (isVirtualEmail ? currentUser.email?.split('@')[0] : ''),
                email: currentUser.email,
                username: isVirtualEmail ? currentUser.email?.split('@')[0] : null,
                photoURL: currentUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser.email}`,
                role: role,
                permissions: defaultPermissions,
                createdAt: serverTimestamp()
              };
              await setDoc(userRef, profileData);
            } else {
              profileData = userSnap.data();
              // One-time check to ensure the primary user is admin
              if (currentUser.email?.toLowerCase() === 'labzakho7@gmail.com' && profileData.role !== 'admin') {
                profileData.role = 'admin';
                await updateDoc(userRef, { role: 'admin' });
              }
              
              // If permissions are missing or incomplete for an existing user, initialize/merge them
              const defaultPermissions = getDefaultSectionPermissions(profileData.role);
              if (!profileData.permissions) {
                profileData.permissions = defaultPermissions;
                await updateDoc(userRef, { permissions: defaultPermissions });
              } else {
                // Check if any sections are missing
                let needsUpdate = false;
                const mergedPermissions = { ...profileData.permissions };
                
                Object.keys(defaultPermissions).forEach(key => {
                  if (!mergedPermissions[key]) {
                    mergedPermissions[key] = defaultPermissions[key];
                    needsUpdate = true;
                  }
                });

                if (needsUpdate) {
                  profileData.permissions = mergedPermissions;
                  await updateDoc(userRef, { permissions: mergedPermissions });
                }
              }
            }
            setUser(currentUser);
            setUserProfile(profileData as any);
            setLoading(false);
          }, (error) => {
            handleFirestoreError(error, OperationType.WRITE, `users/${currentUser.uid}`);
            setUser(currentUser);
            setLoading(false);
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${currentUser.uid}`);
          setUser(currentUser);
          setLoading(false);
        }
      } else {
        setUser(null);
        setUserProfile(null);
        setActiveTab('dashboard');
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  useEffect(() => {
    if (!userProfile) return;
    
    if (userProfile?.role === 'company') {
      if (activeTab !== 'company_portal') {
        setActiveTab('company_portal');
      }
      return;
    }
    
    const isAdmin = userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
    
    // Permission validation and landing redirect
    const tabPermissions = getPermissions(userProfile?.role, activeTab, userProfile?.permissions, userProfile?.allowedBranches);
    const hasAccess = isAdmin || tabPermissions.canView;
    
    // Redirect to their first allowed functional section if they land on unauthorized tab
    if (!hasAccess) {
      const sectionTabs = labSections.map(s => `section-${s.id}`);
      const otherTabs = ['dashboard', 'samples', 'chat', 'reports', 'accounting', 'companies', 'branches', 'projects', 'departments', 'tests', 'supervisors', 'workers', 'users', 'system_settings'];
      
      const firstAllowed = [...sectionTabs, ...otherTabs].find(tid => {
        if (tid === 'dashboard' && isAdmin) return true;
        const tidPerms = getPermissions(userProfile?.role, tid, userProfile?.permissions, userProfile?.allowedBranches);
        return tidPerms.canView;
      });

      if (firstAllowed && firstAllowed !== activeTab) {
        setActiveTab(firstAllowed);
      }
    }

    // Auto-expand sidebar category containing the active tab
    const categoryMap: Record<string, string> = {
      'dashboard': 'سەرەکی', 'samples': 'سەرەکی', 'chat': 'سەرەکی',
      'reports': 'ڕاپۆرت و دارایى', 'accounting': 'ڕاپۆرت و دارایى',
      'companies': 'کۆمپانیا و پڕۆژە', 'branches': 'کۆمپانیا و پڕۆژە', 'projects': 'کۆمپانیا و پڕۆژە', 
      'departments': 'رێکخستن کارگێری', 'tests': 'رێکخستن کارگێری', 'supervisors': 'رێکخستن کارگێری', 
      'workers': 'رێکخستن کارگێری', 'users': 'بەڕێوەبردن', 'system_settings': 'بەڕێوەبردن'
    };
    
    let targetCat = categoryMap[activeTab];
    if (activeTab.startsWith('section-')) targetCat = 'بەشێن تاقیگەهێ';
    
    if (targetCat) {
      setExpandedCategories(prev => {
        if (prev[targetCat]) return prev;
        const newState: Record<string, boolean> = {};
        Object.keys(prev).forEach(k => {
          newState[k] = k === targetCat;
        });
        return newState;
      });
    }
  }, [userProfile, activeTab, labSections]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setLoginError('');
    try {
      await signInWithGoogle();
      setActiveTab('dashboard');
    } catch (error: any) {
      console.error("Google sign in error:", error);
      if (error.code === 'auth/popup-closed-by-user') {
        setLoginError('کۆنترۆڵا چوونا ژوورێ هاتە گرتن ژ لایێ بەکارهێنەری ڤە.');
      } else {
        setLoginError('شاشیەک رویدا د دەمێ چوونا ژوورێ برێکا Google.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginForm.username || !loginForm.password) return;
    
    setIsLoggingIn(true);
    setLoginError('');
    try {
      if (isRegistering) {
        if (!loginForm.displayName) {
          setLoginError('تکایە ناڤێ خۆ بنڤیسە.');
          setIsLoggingIn(false);
          return;
        }
        await registerNewUser(loginForm.username, loginForm.password);
        setActiveTab('dashboard');
      } else {
        await loginWithUsername(loginForm.username, loginForm.password);
        setActiveTab('dashboard');
      }
    } catch (error: any) {
      console.error("Auth error:", error);
      const errorCode = error.code || '';
      const errorMessage = (error.message || '').toLowerCase();
      
      if (errorCode.includes('email-already-in-use') || errorMessage.includes('email-already-in-use')) {
        setLoginError('ئەڤ ناڤە یێ هاتییە بکارئینان.');
      } else if (errorCode.includes('weak-password') || errorMessage.includes('weak-password')) {
        setLoginError('پاسۆرد پێدڤییە ژ ٦ پیتان کێمتر نەبیت.');
      } else if (errorCode.includes('invalid-credential') || errorMessage.includes('invalid-credential')) {
        setLoginError('ناڤێ بکارهێنەری یان پاسۆرد یێ شاشی یە.');
      } else {
        setLoginError(isRegistering ? 'کێشەیەک رویدا د دەمێ تۆمارکرنێ دا.' : 'ناڤێ بکارهێنەری یان پاسۆرد یێ شاشی یە.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          <div className="text-center space-y-1">
            <p className="text-sm font-bold text-foreground">ل هیڤیا بارکرنێ بە...</p>
            <p className="text-[10px] text-muted-foreground">سیستەم دهێتە ئامادەکرن</p>
          </div>
        </div>
      </div>
    );
  }

  if (!db) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background p-6 text-center">
        <Card className="p-8 max-w-sm border-rose-200 bg-rose-50 dark:bg-rose-950/20">
          <Activity className="h-10 w-10 text-rose-500 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-rose-700 dark:text-rose-400">کێشەیەک د گرێدانێ دا هەیه</h2>
          <p className="text-sm text-rose-600/80 dark:text-rose-300/80 mt-2">تکایە پشت راست ببە ژ هێلا ئینتەرنێتێ و جارەکا دی هەول بدە.</p>
          <Button onClick={() => window.location.reload()} className="mt-6 w-full bg-rose-600 hover:bg-rose-700 text-white">دووبارە هەول بدە</Button>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen w-full bg-background" dir="rtl">
        <Toaster position="top-right" richColors />
        
        {/* Left Side: Professional Modern Branding/Marketing */}
        <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 relative overflow-hidden items-center justify-center p-16">
          {/* Decorative Grid & Glow Background Elements */}
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:24px_24px] opacity-40 z-0" />
          <div className="absolute inset-0 z-0">
            <div className="absolute top-1/4 -left-32 w-[600px] h-[600px] bg-primary/20 rounded-full blur-[140px] opacity-60 animate-pulse duration-[6000ms]" />
            <div className="absolute bottom-1/4 -right-32 w-[600px] h-[600px] bg-indigo-500/15 rounded-full blur-[140px] opacity-60 animate-pulse duration-[4000ms]" />
          </div>
          
          <div className="relative z-10 max-w-lg w-full space-y-12 text-white text-center flex flex-col items-center justify-center">
            {/* Elegant laboratory logo display */}
            <div className="flex items-center justify-center">
              <img 
                src="/images/logo26.png" 
                className="h-[320px] w-auto object-contain transition-transform duration-500 hover:scale-[1.03] drop-shadow-[0_10px_30px_rgba(255,255,255,0.15)]" 
                alt="رێڤەبەریا تاقیگەهێن بیناسازی زاخۆ" 
                referrerPolicy="no-referrer" 
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.src.endsWith('/images/logo26.png')) {
                    img.src = '/images/logo-1.png';
                  } else {
                    img.onerror = null;
                  }
                }}
              />
            </div>

            <div className="space-y-5 text-center flex flex-col items-center">
              <motion.h1 
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="text-4xl sm:text-5xl font-black tracking-tight leading-tight text-center"
              >
                رێڤەبەریا تاقیگەها <br />
                <span className="bg-gradient-to-l from-primary via-blue-400 to-indigo-300 text-transparent bg-clip-text">بیناسازی زاخۆ</span>
              </motion.h1>
              <p className="text-slate-350 text-base leading-relaxed font-medium max-w-md text-center">
                سیستەمێ دیجیتالیێ رێڤەبرنا هویر، کۆنترۆڵا کوالیتیێ و بەرێوەبرنا راپۆرتێن پشکنینان بۆ پڕۆژێن بیناسازیێ ل ئیدارا سەربەخۆیا زاخۆ.
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Elegant Login/Register Card Panel */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12 md:p-16 relative bg-slate-50 dark:bg-slate-950 transition-colors duration-300">

          <div className="absolute inset-0 bg-[radial-gradient(rgba(0,10,50,0.015)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(255,255,255,0.015)_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

          <motion.div 
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[420px] bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-3xl p-8 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.03),0_20px_50px_-20px_rgba(8,112,184,0.04)] dark:shadow-none space-y-6 relative overflow-hidden"
          >
            {/* Subtle light leak at top-right */}
            <div className="absolute -top-10 -right-10 h-32 w-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />

            {/* Header Logo - Beautiful & Professional Biometric Fingerprint Emblem */}
            <div className="text-center mb-5 flex flex-col items-center justify-center select-none">
              <div className="relative h-28 w-28 flex items-center justify-center p-1 group">
                
                {/* Tech HUD corner brackets framing the scanner */}
                <div className="absolute -inset-1 pointer-events-none select-none transition-transform duration-300 group-hover:scale-105">
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-primary/40 dark:border-blue-500/50 rounded-tl-md" />
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-primary/40 dark:border-blue-500/50 rounded-tr-md" />
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-primary/40 dark:border-blue-500/50 rounded-bl-md" />
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-primary/40 dark:border-blue-500/50 rounded-br-md" />
                </div>

                {/* Outer rotating cyber-ring */}
                <div className="absolute inset-0 rounded-full border border-dashed border-primary/20 dark:border-blue-500/20 animate-spin-slow pointer-events-none" />

                {/* Ambient glowing background aura in primary blue colors */}
                <div className="absolute inset-2 bg-gradient-to-tr from-primary/5 via-blue-500/10 to-primary/5 rounded-full blur-md opacity-80 pointer-events-none group-hover:opacity-100 transition-opacity duration-300" />

                {/* Main Scanning Dome */}
                <div className="relative h-24 w-24 rounded-full bg-slate-50 dark:bg-slate-950/70 border-2 border-slate-200/80 dark:border-slate-800/90 flex items-center justify-center shadow-inner overflow-hidden">
                  
                  {/* Pulsing radar grid background */}
                  <div className="absolute inset-0 bg-[radial-gradient(rgba(37,99,235,0.08)_1px,transparent_1px)] [background-size:8px_8px] opacity-75 pointer-events-none" />
                  
                  {/* Concentric helper HUD lines */}
                  <div className="absolute inset-3 rounded-full border border-slate-200/40 dark:border-slate-800/40 pointer-events-none" />
                  <div className="absolute inset-6 rounded-full border border-dashed border-slate-200/30 dark:border-slate-800/20 pointer-events-none" />

                  {/* High Tech Glowing Laser Bar in modern blue */}
                  <div className="absolute left-2.5 right-2.5 h-0.5 bg-gradient-to-r from-transparent via-blue-500 to-transparent shadow-[0_0_10px_rgba(37,99,235,0.85),0_0_3px_rgba(37,99,235,0.6)] animate-biometric-scan z-10" />
                  
                  {/* Main glowing primary blue Fingerprint SVG inside */}
                  <Fingerprint className="h-14 w-14 text-primary dark:text-blue-400 drop-shadow-[0_0_8px_rgba(37,99,235,0.45)] transition-all duration-300 group-hover:scale-105 group-hover:text-blue-600" />
                </div>
              </div>
            </div>

            {/* Title Block */}
            <div className="space-y-1 text-right">
              <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">ب خێربێی</h2>
              <p className="text-slate-400 dark:text-slate-500 text-xs font-semibold">پێزانینێن خۆ بنڤیسە بۆ بەردەوامبوونی و سەرکەفتنێ</p>
            </div>

            {/* Styled Auth Form */}
            <form onSubmit={handleLogin} className="space-y-4 text-right">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block text-right mr-1">بکارهێنەر (Username)</Label>
                <div className="relative group/field">
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 group-focus-within/field:text-primary transition-colors duration-200">
                    <UserIcon className="h-4 w-4" />
                  </div>
                  <Input 
                    value={loginForm.username}
                    onChange={(e) => setLoginForm({...loginForm, username: e.target.value})}
                    placeholder="ali.123"
                    className="h-11 pr-11 pl-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 focus-visible:bg-white dark:focus-visible:bg-slate-950 focus-visible:ring-4 focus-visible:ring-primary/5 focus-visible:border-primary transition-all text-sm font-semibold font-mono text-slate-700 dark:text-slate-300"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block text-right mr-1">پەیڤا نهێنی (Password)</Label>
                <div className="relative group/field">
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 group-focus-within/field:text-primary transition-colors duration-200">
                    <Lock className="h-4 w-4" />
                  </div>
                  <Input 
                    type="password"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({...loginForm, password: e.target.value})}
                    placeholder="••••••••"
                    className="h-11 pr-11 pl-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 focus-visible:bg-white dark:focus-visible:bg-slate-950 focus-visible:ring-4 focus-visible:ring-primary/5 focus-visible:border-primary transition-all text-sm font-medium"
                  />
                </div>
              </div>

              {loginError && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }} 
                  animate={{ opacity: 1, scale: 1 }} 
                  className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 dark:bg-rose-950/20 dark:border-rose-900/40 dark:text-rose-400 text-xs text-center font-bold"
                >
                  {loginError}
                </motion.div>
              )}

              <Button 
                type="submit"
                disabled={isLoggingIn}
                className="w-full h-11 font-black bg-gradient-to-l from-primary via-primary to-blue-600 text-white rounded-xl shadow-md hover:shadow-primary/20 hover:shadow-lg transition-all text-xs select-none relative overflow-hidden group/btn cursor-pointer py-0 mt-3"
              >
                {isLoggingIn ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="h-4.5 w-4.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>ل هێڤیا بارکرنێ بە...</span>
                  </div>
                ) : (
                  <span>چوونا ژوورێ</span>
                )}
              </Button>
            </form>


          </motion.div>
        </div>
      </div>
    );
  }

  const isAdminUser = userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

  if (user && isOutsideWorkingHours && !isAdminUser) {
    return (
      <div className="flex min-h-screen w-full bg-slate-950 text-white font-sans items-center justify-center p-6 relative overflow-hidden" dir="rtl">
        {/* Abstract background blobs */}
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.015)_1px,transparent_1px)] [background-size:24px_24px] opacity-40 z-0" />
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-rose-500/5 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-md w-full bg-slate-900/80 border border-slate-800/80 backdrop-blur-md rounded-3xl p-8 text-center space-y-6 shadow-[0_24px_50px_rgba(0,0,0,0.4)] z-10"
        >
          {/* Animated Lock Emblem */}
          <div className="relative h-20 w-20 bg-rose-500/10 text-rose-500 flex items-center justify-center rounded-2xl mx-auto border border-rose-500/20 group">
            <div className="absolute inset-0 bg-rose-500/5 rounded-2xl animate-ping opacity-45" />
            <Lock className="h-10 w-10 animate-pulse" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-black text-rose-400">دەوام ب داوی هات ل سیستەمی</h2>
            <p className="text-sm text-slate-300 font-bold leading-relaxed">
              سیستەم ب شێوەیەکێ کاتی ڕاوەستیایە ژ دەرڤەی دەمژمێرێن فەرمی یێن کارکرنێ.
            </p>
          </div>

          {/* Time Card */}
          <div className="bg-slate-950/60 border border-slate-800 p-4.5 rounded-2xl space-y-3 text-right">
            <div className="flex justify-between items-center text-xs text-slate-400 border-b border-slate-800 pb-2">
              <span className="font-bold">دەمژمێرێن کارکرنێ</span>
              <div className="flex items-center gap-1.5 font-bold text-slate-200">
                <Clock className="h-3.5 w-3.5 text-primary" />
                <span>{systemConfig?.workingHoursStart || '08:00'} - {systemConfig?.workingHoursEnd || '14:30'}</span>
              </div>
            </div>
            
            <div className="flex justify-between items-center text-xs text-slate-400 pt-1">
              <span className="font-bold">کاتی نها یێ ئامێری</span>
              <span className="font-mono font-bold text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full text-[11px]" dir="ltr">
                {new Date().toLocaleTimeString('ku', { hour: '2-digit', minute: '2-digit', hour12: false })}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-normal font-medium">
            تکایە د دەمێن دەواما فەرمی دا سەردانا سیستەمی بکەن. ئەگەر کارەکێ پێویست هەبیت، رێڤەبەر یان سەرپەرشتیارێن گشتی دشێن دەرباز ببن.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            <Button 
              onClick={logout}
              variant="outline" 
              className="w-full h-10 border-slate-800 hover:bg-slate-800 hover:text-white rounded-xl font-black text-xs text-slate-300 cursor-pointer flex items-center justify-center gap-2"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>دەرکەفتن ژ سیستەمی (Logout)</span>
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground font-sans antialiased" dir="rtl">
      <Toaster position="top-center" richColors />

      {/* Sidebar - Premium Minimalist Refinement */}
      <AnimatePresence>
        {sidebarOpen && userProfile?.role !== 'company' && !selectedCompanyForPortal && (
          <motion.div 
            key="sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-950/60 z-40 lg:hidden font-sans"
          />
        )}
        {sidebarOpen && userProfile?.role !== 'company' && !selectedCompanyForPortal && (
          <motion.aside 
            key="sidebar-aside"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="border-l border-slate-100 dark:border-slate-800/60 flex flex-col h-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 z-45 shadow-[4px_0_24px_rgba(0,0,0,0.02)] transition-colors duration-300 overflow-hidden shrink-0 fixed lg:relative right-0 top-0 bottom-0 lg:right-auto lg:top-auto lg:bottom-auto font-sans"
          >
              {/* Rigid wrapper to prevent content squishing/wrapping during open & close animation */}
              <div className="w-64 flex flex-col h-full shrink-0 overflow-hidden select-none bg-white dark:bg-slate-900">
                <div className="py-3 px-4 border-b border-slate-100 dark:border-slate-800/60 bg-gradient-to-b from-slate-50/80 to-transparent dark:from-slate-950/40 dark:to-transparent flex items-center justify-between lg:justify-center">
                  <div 
                    className="flex-1 flex items-center justify-center py-1 cursor-pointer block transition-opacity duration-200 hover:opacity-90" 
                    onClick={() => { setActiveTab('dashboard'); if (window.innerWidth < 1024) setSidebarOpen(false); }}
                  >
                    <img 
                      src="/images/Dash26.png" 
                      className="h-10 w-auto max-w-full object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition-all duration-300 hover:scale-[1.03]" 
                      alt="رێڤەبەریا تاقیگەها بیناسازی زاخۆ" 
                      referrerPolicy="no-referrer" 
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src.endsWith('/images/Dash26.png')) {
                          img.src = '/images/logo26.png';
                        } else if (img.src.endsWith('/images/logo26.png')) {
                          img.src = '/images/logo-1.png';
                        } else {
                          img.onerror = null;
                        }
                      }}
                    />
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-9 w-9 text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl cursor-pointer lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                  >
                    <X className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  </Button>
                </div>

                <div className="flex-1 overflow-y-auto px-5 space-y-1 py-3 custom-scrollbar bg-transparent">
                  {userProfile?.role === 'company' ? (
                    <div className="space-y-1 mb-2 px-1">
                      <button 
                        onClick={() => { setActiveTab('company_portal'); if (window.innerWidth < 1024) setSidebarOpen(false); }}
                        className={cn(
                          "flex w-full items-center gap-3 px-4 h-[45px] rounded-xl transition-all duration-200 group relative cursor-pointer",
                          activeTab === 'company_portal' 
                            ? "bg-primary/10 text-primary font-black shadow-3xs scale-[1.01]" 
                            : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-slate-100"
                        )}
                      >
                        {activeTab === 'company_portal' && (
                          <motion.div 
                            layoutId="active-nav-indicator"
                            className="absolute right-0 top-2 bottom-2 w-1.5 bg-primary rounded-l-full"
                          />
                        )}
                        <div className={cn(
                          "flex items-center justify-center transition-colors shrink-0",
                          activeTab === 'company_portal' ? "text-primary scale-105" : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                        )}>
                          <Building2 className="h-[18px] w-[18px] stroke-[1.8]" />
                        </div>
                        <span className="flex-1 text-right truncate select-none text-[13.5px] font-black font-sans">بەشێ کۆمپانییان</span>
                      </button>
                    </div>
                  ) : (() => {
                    const categories = [
                      {
                        title: 'سەرەکی',
                        items: [
                          { id: 'dashboard', label: 'داشبۆرد', icon: <LayoutGrid /> },
                          { id: 'samples', label: 'وەرگرتنا نمونان', icon: <Beaker /> },
                          { id: 'chat', label: 'نامە و چەت', icon: <MessageSquare /> },
                        ]
                      },
                      {
                        title: 'ڕاپۆرت و دارایى',
                        items: [
                          { id: 'reports', label: 'راپۆرتێن پشکنینان', icon: <ClipboardList /> },
                          { id: 'accounting', label: 'بەشێ ژمێریاری', icon: <Wallet /> },
                          { id: 'archive', label: 'ئەرشیف', icon: <Archive /> },
                        ]
                      },
                      {
                        title: 'بەشێن تاقیگەهێ',
                        items: labSections.map(section => {
                          let icon = <FlaskConical />;
                          const name = section.name.toLowerCase();
                          if (name.includes('كونكریت') || name.includes('كۆنكریت') || name.includes('کۆنکریت') || name.includes('کونکریت') || name.includes('concrete')) {
                            icon = <Container />;
                          } else if (name.includes('رێك و بان') || name.includes('ڕێك و بان') || name.includes('road')) {
                            icon = <Construction />;
                          } else if (name.includes('بیناسازی') || name.includes('material')) {
                            icon = <HardHat />;
                          }

                          return {
                            id: `section-${section.id}`,
                            label: section.name,
                            icon,
                            count: sectionCounts[section.id] || 0
                          };
                        })
                      },
                      {
                        title: 'کۆمپانیا و پڕۆژە',
                        items: [
                          { id: 'companies', label: 'کۆمپانیا', icon: <Building2 /> },
                          { id: 'projects', label: 'پڕۆژە', icon: <Construction /> },
                          { id: 'branches', label: 'لقێن تاقیگەهێ', icon: <MapPin /> },
                        ]
                      },
                      {
                        title: 'رێکخستن کارگێری',
                        items: [
                          { id: 'departments', label: 'بەشێن تاقیگەهێ', icon: <FlaskConical /> },
                          { id: 'tests', label: 'تێستێن تاقیگەهێ', icon: <TestTubes /> },
                          { id: 'supervisors', label: 'سەرپەرشتیار', icon: <UserCheck /> },
                          { id: 'workers', label: 'میکسەر', icon: <UserCog /> },
                        ]
                      },
                      {
                        title: 'بەڕێوەبردن',
                        items: [
                          { id: 'users', label: 'بکارهێنەر', icon: <ShieldCheck /> },
                          { id: 'system_settings', label: 'ڕێکخستنێن سیستەمى', icon: <Settings /> },
                        ]
                      }
                    ];

                    return categories.map((category, idx) => {
                      const isAdmin = userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
                      const allowedItems = category.items.filter(item => {
                        if (isAdmin) return true;
                        const itemPerms = getPermissions(userProfile?.role, item.id, userProfile?.permissions, userProfile?.allowedBranches);
                        return itemPerms.canView;
                      });

                      if (allowedItems.length === 0) return null;
                      const isExpanded = expandedCategories[category.title];

                      return (
                        <div key={idx} className="mb-2.5">
                          <button 
                            onClick={() => toggleCategory(category.title)}
                            className={cn(
                              "w-full px-3.5 py-2.5 flex items-center justify-between group rounded-xl transition-all duration-200 cursor-pointer mb-1.5",
                              isExpanded 
                                ? "bg-slate-50 dark:bg-slate-800/40 text-slate-800 dark:text-slate-100 font-extrabold" 
                                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50/50 dark:hover:bg-slate-800/20"
                            )}
                          >
                            <p className="text-[12.5px] font-black tracking-wider text-slate-600 dark:text-slate-400 uppercase flex items-center gap-2 select-none font-sans">
                              <span className={cn(
                                "h-1.5 w-1.5 rounded-full transition-all duration-350", 
                                isExpanded ? "bg-primary scale-125 animate-pulse" : "bg-slate-400 dark:bg-slate-600"
                              )} />
                              {category.title}
                            </p>
                            <ChevronDown className={cn(
                              "h-4 w-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-transform duration-300",
                              isExpanded ? "rotate-0 text-primary" : "-rotate-90"
                            )} />
                          </button>
                          
                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div 
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.22, ease: "easeOut" }}
                                className="overflow-hidden"
                              >
                                <div className="space-y-1 mb-2 px-1">
                                  {allowedItems.map(item => {
                                    const isSectionItem = item.id.startsWith('section-');

                                    return (
                                      <button 
                                        key={item.id}
                                        onClick={() => { setActiveTab(item.id); if (window.innerWidth < 1024) setSidebarOpen(false); }}
                                        className={cn(
                                          "flex w-full items-center gap-3 px-4 h-[45px] rounded-xl transition-all duration-200 group relative cursor-pointer",
                                          activeTab === item.id 
                                            ? "bg-primary/10 text-primary font-black shadow-3xs scale-[1.01]" 
                                            : "text-slate-650 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100"
                                        )}
                                      >
                                        {activeTab === item.id && (
                                          <motion.div 
                                            layoutId="active-nav-indicator"
                                            className="absolute right-0 top-2 bottom-2 w-1.5 bg-primary rounded-l-full"
                                          />
                                        )}
                                        <div className={cn(
                                          "flex items-center justify-center transition-colors shrink-0",
                                          activeTab === item.id ? "text-primary scale-105" : "text-slate-450 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                                        )}>
                                          {React.cloneElement(item.icon as React.ReactElement, { 
                                            className: cn(
                                              "h-[18px] w-[18px]", 
                                              activeTab === item.id ? "stroke-[2.5]" : "stroke-[1.8]"
                                            ) 
                                          })}
                                        </div>
                                        <span className="flex-1 text-right truncate select-none text-[13.5px] font-black font-sans">{item.label}</span>
                                        {item.count !== undefined && item.count > 0 && !isSectionItem && (
                                          <span className={cn(
                                            "flex h-5 min-w-[20px] items-center justify-center rounded-md px-1.5 text-[10px] font-black tabular-nums border",
                                            activeTab === item.id 
                                              ? "bg-primary/15 text-primary border-primary/20" 
                                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800"
                                          )}>
                                            {item.count}
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden relative bg-[#f8fafc] dark:bg-slate-950 transition-colors duration-300">
        {userProfile?.role !== 'company' && !selectedCompanyForPortal && (
          <header className="h-16 flex items-center justify-between px-8 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 sticky top-0 z-30 shadow-[0_1px_3px_rgba(0,0,0,0.012)] transition-colors duration-300">
          <div className="flex items-center gap-6">
            {/* Hamburger button */}
            <Button 
                variant="ghost" 
                size="icon" 
                className={cn("h-9.5 w-9.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer", sidebarOpen ? "bg-slate-50 dark:bg-slate-800 shadow-inner" : "border border-slate-200/40 dark:border-slate-800")}
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                <Menu className="h-4.5 w-4.5 text-slate-500" />
              </Button>
            
            <div className="flex items-center gap-2 text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider select-none">سەرەکی</span>
              <span className="text-[10px] opacity-40">/</span>
              <span className="text-xs font-black text-slate-700 dark:text-slate-300 tracking-tight">
                {(() => {
                  const baseItems = [
                    { id: 'dashboard', label: 'داشبۆرد' }, 
                    { id: 'samples', label: 'وەرگرتنا نمونان' }, 
                    { id: 'chat', label: 'نامە و چەت' }, 
                    { id: 'reports', label: 'راپۆرتێن پشکنینان' },
                    { id: 'accounting', label: 'بەشێ ژمێریاری' },
                    { id: 'archive', label: 'ئەرشیف' },
                    { id: 'companies', label: 'کۆمپانیا' },
                    { id: 'projects', label: 'پڕۆژە' },
                    { id: 'branches', label: 'لقێن تاقیگەهێ' },
                    { id: 'departments', label: 'بەشێن تاقیگەهێ' },
                    { id: 'tests', label: 'تێستێن تاقیگەهێ' },
                    { id: 'supervisors', label: 'سەرپەرشتیار' },
                    { id: 'workers', label: 'میکسەر' },
                    { id: 'users', label: 'بکارهێنەر' }
                  ];
                  
                  if (activeTab.startsWith('section-')) {
                    const deptId = activeTab.replace('section-', '');
                    const dept = labSections.find(s => s.id === deptId);
                    return dept ? `بەشێ ${dept.name}` : 'بەشێ تاقیگەهێ';
                  }
                  
                  return baseItems.find(i => i.id === activeTab)?.label || 'داشبۆرد';
                })()}
              </span>
            </div>
          </div>

          {/* Right Toolbar aligning precisely with mockup indicators */}
          <div className="flex items-center gap-4">
            {/* Live Branch indicator badge */}
            <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 bg-primary/5 rounded-full border border-primary/10">
              <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] font-black text-primary tracking-wide">Zakho Main</span>
            </div>

            {isOutsideWorkingHours && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 rounded-full border border-amber-500/20 text-amber-500">
                <Clock className="h-3.5 w-3.5 shrink-0 animate-pulse" />
                <span className="text-[10px] font-black tracking-wide">ژ دەرڤەی دەوامێ (Bypass)</span>
              </div>
            )}

            <div className="flex items-center gap-3.5">
              {/* Search magnifier trigger */}
              <Search className="h-4.5 w-4.5 text-slate-400 hover:text-primary cursor-pointer transition-colors" />

              {/* Theme toggler crescent */}
              <ThemeToggle />

              {/* Split separator line before Bell/Notifications */}
              <div className="h-5 w-px bg-slate-100 dark:bg-slate-800/80 mx-0.5" />

              {/* Styled notifications Bell exactly like blue-badge counts */}
              <NotificationsList 
                notifications={notifications} 
                unreadCount={notifications.filter(n => !n.readBy?.includes(user?.uid)).length}
                onMarkAsRead={handleMarkAllAsRead}
                muteLiveToasts={muteLiveToasts}
                onToggleMuteLiveToasts={handleToggleMuteLiveToasts}
              />

              <div className="h-5 w-px bg-slate-100 dark:bg-slate-800/80 mx-0.5" />

              {/* Custom Profile Dropdown Menu with interactive Avatar and active green status dot */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-3 rounded-full outline-none group relative">
                    <div className="hidden lg:flex flex-col text-right px-1">
                      <span className="text-[12px] font-black text-slate-800 dark:text-slate-100 leading-none mb-1">{userProfile?.displayName || user.displayName}</span>
                      <span className="text-[9px] font-black text-primary uppercase tracking-wider leading-none">
                         {userProfile?.role === 'admin' ? 'رێڤەبەرێ سیستەمی' : 'تەکنیکار'}
                      </span>
                    </div>

                    {/* Avatar Container centered with interactive green indicator active dot */}
                    <div className="relative cursor-pointer transition-transform group-hover:scale-105 active:scale-95">
                      <Avatar className="h-9 w-9 rounded-full border border-slate-200/60 dark:border-slate-800 shadow-md">
                        <AvatarImage src={userProfile?.photoURL || user?.photoURL || ''} />
                        <AvatarFallback className="bg-primary text-white text-xs font-black">{(userProfile?.displayName || user.displayName)?.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <span className="absolute bottom-[-1px] right-[-1px] block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 shadow-sm" />
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-68 p-2.5 rounded-2xl shadow-2xl border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl" dir="rtl">
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800/50 mb-2 bg-slate-50/50 dark:bg-slate-800/30 rounded-xl">
                    <div className="flex items-center gap-3 mb-1">
                       <Avatar className="h-10 w-10 rounded-xl border border-slate-100">
                          <AvatarImage src={userProfile?.photoURL || user?.photoURL || ''} />
                          <AvatarFallback className="bg-primary text-white font-black">{(userProfile?.displayName || user.displayName)?.charAt(0)}</AvatarFallback>
                       </Avatar>
                       <div className="flex flex-col text-right min-w-0">
                          <p className="text-sm font-black text-foreground truncate">{userProfile?.displayName || user.displayName}</p>
                          <p className="text-[10px] text-muted-foreground font-semibold truncate max-w-[140px] font-mono">{user.email}</p>
                       </div>
                    </div>
                  </div>
                   {(userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com') && (
                    <DropdownMenuItem onClick={() => setActiveTab('system_settings')} className="text-right justify-end gap-2 text-xs font-bold py-2.5 rounded-lg cursor-pointer hover:bg-primary/5 transition-colors">
                      <span>ڕێکخستنێن سیستەمى</span>
                      <Settings className="h-4 w-4 text-slate-500" />
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={logout} className="text-right justify-end gap-2 text-rose-500 text-xs font-bold py-2.5 rounded-lg cursor-pointer border-t border-slate-100 dark:border-slate-800 hover:bg-rose-500/5 transition-colors">
                    <span>دەرکەفتن (Logout)</span>
                    <LogOut className="h-4 w-4" />
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-hidden relative bg-background flex flex-col">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "flex-1 w-full h-full min-h-0",
              (userProfile?.role === 'company' || selectedCompanyForPortal)
                ? "overflow-y-auto no-scrollbar p-0 flex flex-col bg-slate-50 dark:bg-slate-950"
                : (activeTab === 'dashboard' || activeTab === 'accounting' || activeTab === 'samples' || activeTab === 'reports' || activeTab === 'archive' || activeTab.startsWith('section-')) 
                ? "overflow-hidden flex flex-col" 
                : activeTab === 'chat'
                ? "overflow-hidden flex flex-col p-6"
                : "overflow-y-auto no-scrollbar p-6 flex flex-col"
            )}
          >
            {(() => {
              if (userProfile?.role === 'company' || selectedCompanyForPortal) {
                const effectiveProfile = userProfile?.role === 'company' 
                  ? userProfile 
                  : {
                      role: 'company',
                      companyId: selectedCompanyForPortal.id,
                      companyName: selectedCompanyForPortal.name,
                      logoUrl: selectedCompanyForPortal.logoUrl
                    };
                return (
                  <CompanyPortalView 
                    currentUserProfile={effectiveProfile} 
                    onBack={userProfile?.role !== 'company' ? () => setSelectedCompanyForPortal(null) : undefined}
                  />
                );
              }

              const isAdmin = userProfile?.role === 'admin' || userProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';
              const tabPermissions = getPermissions(userProfile?.role, activeTab, userProfile?.permissions, userProfile?.allowedBranches);
              const hasAccess = isAdmin || tabPermissions.canView;
              
              if (!hasAccess) {
                return (
                  <div className="flex h-full items-center justify-center p-6">
                    <Card className="p-10 max-w-sm text-center space-y-4 shadow-xl rounded-2xl border-none">
                      <div className="h-16 w-16 bg-rose-50 dark:bg-rose-950/20 text-rose-500 flex items-center justify-center rounded-2xl mx-auto">
                        <Lock className="h-8 w-8" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-lg font-bold text-gray-800 dark:text-white">دەستهەلاتا تە نینە</h3>
                        <p className="text-gray-400 text-sm">تە دەستهەلاتا دیتنا ڤی بەشی نینە. تکایە پەیوەندیێ ب رێڤەبەری بکە.</p>
                      </div>
                      <Button onClick={() => setActiveTab('dashboard')} className="w-full bg-primary hover:bg-primary/90">ڤەگەر بۆ سەرەکی</Button>
                    </Card>
                  </div>
                );
              }

              return (
                <div className="w-full h-full flex flex-col min-h-0">
                  {activeTab === 'dashboard' && (
                    <OverviewView 
                      stats={stats} 
                      currentUserProfile={userProfile} 
                      onNavigate={setActiveTab} 
                      labSections={labSections}
                      sectionCounts={sectionCounts}
                    />
                  )}
                  {activeTab === 'samples' && <SamplesView currentUserProfile={userProfile} onNavigate={setActiveTab} />}
                  {activeTab === 'chat' && <ChatView currentUserProfile={userProfile} />}
                  {activeTab === 'companies' && (
                    <CompaniesView 
                      currentUserProfile={userProfile} 
                      onNavigate={setActiveTab} 
                      onEnterPortal={(comp) => setSelectedCompanyForPortal(comp)}
                    />
                  )}
                  {activeTab === 'projects' && <ProjectsView currentUserProfile={userProfile} />}
                  {activeTab === 'tests' && <TestsView currentUserProfile={userProfile} />}
                  {activeTab === 'workers' && <WorkersView currentUserProfile={userProfile} />}
                  {activeTab === 'accounting' && (
                    <AccountingView 
                      currentUserProfile={userProfile} 
                      sidebarOpen={sidebarOpen}
                      setSidebarOpen={setSidebarOpen}
                    />
                  )}
                  {activeTab === 'supervisors' && <SupervisorsView currentUserProfile={userProfile} />}
                  {activeTab === 'departments' && <DepartmentsView currentUserProfile={userProfile} />}
                  {activeTab === 'branches' && <BranchesView currentUserProfile={userProfile} />}
                  {activeTab === 'reports' && <ReportsView currentUserProfile={userProfile} onNavigate={setActiveTab} />}
                  {activeTab === 'archive' && <ArchiveView currentUserProfile={userProfile} />}
                  {activeTab === 'users' && <UsersView currentUserProfile={userProfile} />}
                  {activeTab === 'system_settings' && <SystemSettingsView currentUserProfile={userProfile} />}
                  {activeTab.startsWith('section-') && (
                    <SectionSamplesView 
                      departmentId={activeTab.replace('section-', '')} 
                      departmentName={labSections.find(s => `section-${s.id}` === activeTab)?.name || ''}
                      currentUserProfile={userProfile}
                    />
                  )}
                </div>
              );
            })()}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
