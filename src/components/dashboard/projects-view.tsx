import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, deleteDoc, doc, updateDoc, getDocs, where } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../../components/ui/dialog";
import { cn } from "@/lib/utils";
import { motion } from 'motion/react';
import { 
  Building2, 
  Plus, 
  Pencil, 
  Trash2, 
  MoreVertical, 
  Search, 
  Activity,
  ShieldCheck,
  Briefcase,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  UserCheck,
  CheckCircle2,
  Files,
  Check,
  Calendar,
  Clock,
  X,
  Sliders,
  AlertCircle
} from 'lucide-react';
import { PaginationControl } from "../../../components/ui/pagination-control";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "../../../components/ui/dropdown-menu";
import { getPermissions } from '../../lib/permissions';
import { toast } from 'sonner';

interface Company {
  id: string;
  name: string;
}

export interface Milestone {
  id: string;
  title: string;
  isCompleted: boolean;
  date?: string;
  notes?: string;
}

export interface Project {
  id: string;
  projectCode: string;
  projectName: string;
  companyId: string;
  companyName: string;
  notes?: string;
  createdAt: any;
  status?: 'not_started' | 'active' | 'suspended' | 'completed';
  startDate?: string;
  endDate?: string;
  progress?: number;
  milestones?: Milestone[];
}

export const DEFAULT_CONSTRUCTION_MILESTONES: Milestone[] = [
  { id: '1', title: 'خۆسازکرن و ئەساس (Excavation & Foundation)', isCompleted: false, date: '', notes: '' },
  { id: '2', title: 'بنیاتنانا هەیکەلی (Structural Skeleton)', isCompleted: false, date: '', notes: '' },
  { id: '3', title: 'کارێن دەرڤە و دیواران (Finished Brickwork)', isCompleted: false, date: '', notes: '' },
  { id: '4', title: 'تۆڕێن کارەبێ و بۆرییان (MEP & Utilities)', isCompleted: false, date: '', notes: '' },
  { id: '5', title: 'کۆتاییهاتن و تەسلیمکرن (Finishing & Handover)', isCompleted: false, date: '', notes: '' }
];

export function ProjectsView({ currentUserProfile }: { currentUserProfile: any }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const [activeTab, setActiveTab] = useState<'table' | 'timeline'>('table');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'not_started' | 'active' | 'suspended' | 'completed'>('all');

  const [newProject, setNewProject] = useState({
    projectCode: '',
    projectName: '',
    companyId: '',
    companyName: '',
    notes: '',
    status: 'active' as 'not_started' | 'active' | 'suspended' | 'completed',
    startDate: '',
    endDate: '',
    progress: 0,
    milestones: DEFAULT_CONSTRUCTION_MILESTONES
  });

  const permissions = getPermissions(currentUserProfile?.role, 'projects', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    // Fetch Projects
    const projectsQuery = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
    const unsubscribeProjects = onSnapshot(projectsQuery, (snapshot) => {
      const projectsData = snapshot.docs.map(doc => {
        const data = doc.data();
        const milestones = data.milestones || DEFAULT_CONSTRUCTION_MILESTONES.map((m, idx) => ({
          ...m,
          isCompleted: data.progress ? (idx < (data.progress / 20)) : false
        }));
        const progress = data.progress !== undefined 
          ? data.progress 
          : (data.milestones 
              ? Math.round((data.milestones.filter((m: any) => m.isCompleted).length / data.milestones.length) * 100)
              : 0);
        return {
          id: doc.id,
          projectCode: data.projectCode || '',
          projectName: data.projectName || '',
          companyId: data.companyId || '',
          companyName: data.companyName || '',
          notes: data.notes || '',
          createdAt: data.createdAt,
          status: data.status || 'active',
          startDate: data.startDate || '',
          endDate: data.endDate || '',
          progress,
          milestones
        } as Project;
      });
      setProjects(projectsData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'projects');
    });

    // Fetch Companies for selection
    const companiesQuery = query(collection(db, 'companies'), orderBy('name', 'asc'));
    const unsubscribeCompanies = onSnapshot(companiesQuery, (snapshot) => {
      const companiesData = snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name
      })) as Company[];
      setCompanies(companiesData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'companies');
    });

    return () => {
      unsubscribeProjects();
      unsubscribeCompanies();
    };
  }, [currentUserProfile?.uid]);

  const generateProjectCode = () => {
    const now = new Date();
    const year = now.getFullYear().toString().slice(-2);
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const randomSuffix = Math.floor(10 + Math.random() * 90);
    return `PRJ-${year}${month}${randomSuffix}`;
  };

  const handleAddProject = async () => {
    if (!newProject.projectName || !newProject.companyId) return;

    try {
      const q = query(
        collection(db, 'projects'), 
        where('companyId', '==', newProject.companyId),
        where('projectName', '==', newProject.projectName)
      );
      const snapshot = await getDocs(q);
      const isDuplicate = snapshot.docs.some(doc => doc.id !== editingProject?.id);

      if (isDuplicate) {
        toast.error("ئەڤ پڕۆژەیە یێ تۆمارکرییە بۆ ڤێ کۆمپانیێ! هیڤییە ناڤەکێ دی هەلبژێرە.");
        return;
      }

      if (editingProject) {
        const projectRef = doc(db, 'projects', editingProject.id);
        await updateDoc(projectRef, {
          projectName: newProject.projectName,
          companyId: newProject.companyId,
          companyName: newProject.companyName,
          notes: newProject.notes,
          status: newProject.status,
          startDate: newProject.startDate,
          endDate: newProject.endDate,
          progress: newProject.progress,
          milestones: newProject.milestones
        });
      } else {
        await addDoc(collection(db, 'projects'), {
          projectName: newProject.projectName,
          projectCode: newProject.projectCode,
          companyId: newProject.companyId,
          companyName: newProject.companyName,
          notes: newProject.notes,
          status: newProject.status || 'not_started',
          startDate: newProject.startDate || '',
          endDate: newProject.endDate || '',
          progress: newProject.progress || 0,
          milestones: newProject.milestones || DEFAULT_CONSTRUCTION_MILESTONES,
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser?.uid
        });
      }
      setNewProject({ 
        projectCode: '', 
        projectName: '', 
        companyId: '', 
        companyName: '', 
        notes: '',
        status: 'active',
        startDate: '',
        endDate: '',
        progress: 0,
        milestones: DEFAULT_CONSTRUCTION_MILESTONES
      });
      setEditingProject(null);
      setIsDialogOpen(false);
      toast.success("پڕۆژە ب سەرکەفتی هاتە پاراستن!");
    } catch (error) {
      console.error("Error saving project:", error);
      toast.error("سەرنەکەفت د نوێکرنا پڕۆژەی دا!");
    }
  };

  const handleDeleteProject = async (id: string) => {
    setProjectToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;
    try {
      await deleteDoc(doc(db, 'projects', projectToDelete));
      setIsDeleteDialogOpen(false);
      setProjectToDelete(null);
      setSelectedProject(null);
      toast.success("پڕۆژە ب سەرکەفتی هاتە ژێبرن.");
    } catch (error) {
      console.error("Error deleting project:", error);
    }
  };

  const handleToggleMilestone = async (project: Project, milestoneId: string) => {
    try {
      const currentMilestones = project.milestones || DEFAULT_CONSTRUCTION_MILESTONES;
      const updated = currentMilestones.map(m => {
        if (m.id === milestoneId) {
          const toggledState = !m.isCompleted;
          return {
            ...m,
            isCompleted: toggledState,
            date: toggledState ? new Date().toISOString().split('T')[0] : ''
          };
        }
        return m;
      });

      const completedCount = updated.filter(m => m.isCompleted).length;
      const newProgress = Math.round((completedCount / updated.length) * 100);
      
      let newStatus = project.status || 'active';
      if (newProgress === 100) {
        newStatus = 'completed';
      } else if (newProgress > 0 && newStatus === 'not_started') {
        newStatus = 'active';
      }

      const projectRef = doc(db, 'projects', project.id);
      await updateDoc(projectRef, {
        milestones: updated,
        progress: newProgress,
        status: newStatus
      });

      const updatedProject = {
        ...project,
        milestones: updated,
        progress: newProgress,
        status: newStatus
      };

      if (selectedProject?.id === project.id) {
        setSelectedProject(updatedProject);
      }
      
      toast.success(`قۆناغ هاتە نوێکرن! پێشکەفتن: ${newProgress}%`);
    } catch (err) {
      console.error("Error toggling milestone:", err);
      toast.error("کێشەک چێبوو د تۆمارکرنا گورانکاریێ دا.");
    }
  };

  const handleUpdateMilestoneDetails = async (project: Project, milestoneId: string, customDate: string, customNotes: string) => {
    try {
      const currentMilestones = project.milestones || DEFAULT_CONSTRUCTION_MILESTONES;
      const updated = currentMilestones.map(m => {
        if (m.id === milestoneId) {
          return {
            ...m,
            date: customDate,
            notes: customNotes
          };
        }
        return m;
      });

      const projectRef = doc(db, 'projects', project.id);
      await updateDoc(projectRef, {
        milestones: updated
      });

      if (selectedProject?.id === project.id) {
        setSelectedProject({
          ...project,
          milestones: updated
        });
      }
    } catch (err) {
      console.error("Error updating milestone details:", err);
    }
  };

  const openEditDialog = (project: Project) => {
    setEditingProject(project);
    setNewProject({
      projectCode: project.projectCode || '',
      projectName: project.projectName,
      companyId: project.companyId,
      companyName: project.companyName,
      notes: project.notes || '',
      status: project.status || 'active',
      startDate: project.startDate || '',
      endDate: project.endDate || '',
      progress: project.progress || 0,
      milestones: project.milestones || DEFAULT_CONSTRUCTION_MILESTONES
    });
    setIsDialogOpen(true);
  };

  const filteredProjectsList = projects.filter(p => {
    const searchLower = globalSearch.toLowerCase();
    const matchesSearch = !globalSearch || 
           p.projectName.toLowerCase().includes(searchLower) ||
           p.companyName.toLowerCase().includes(searchLower) ||
           (p.projectCode && p.projectCode.toLowerCase().includes(searchLower));
    
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const currentProjects = filteredProjectsList;

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, statusFilter, filteredProjectsList.length]);

  const totalProjectsCount = projects.length;
  const partnerCompaniesCount = React.useMemo(() => {
    return new Set(projects.map(p => p.companyId)).size;
  }, [projects]);
  const projectsWithNotesCount = React.useMemo(() => {
    return projects.filter(p => p.notes && p.notes.trim() !== '').length;
  }, [projects]);
  const latestProjectCode = projects[0]?.projectCode || '---';

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-2.5 lg:p-4 bg-[#f8fafc] dark:bg-slate-950 text-slate-800 transition-colors duration-300" dir="rtl">
      
      {/* SECTION 1: Futuristic page header card banner */}
      <div className="bg-white/80 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/50 dark:border-slate-800/85 rounded-3xl p-5 md:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex flex-col xl:flex-row xl:items-center justify-between gap-5 mb-5 shrink-0 relative overflow-hidden" dir="rtl">
        {/* Subtle decorative background glow blobs */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-primary/8 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-indigo-500/8 rounded-full blur-2xl pointer-events-none" />
        
        <div className="space-y-1.5 text-right flex-1 relative z-10">
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2.5">
            <Briefcase className="h-6.5 w-6.5 text-primary shrink-0 animate-pulse" />
            <span>تۆمارا پڕۆژان</span>
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
            <span>سەرەکی</span>
            <span className="opacity-40 font-normal">/</span>
            <span>رێکخستن</span>
            <span className="opacity-40 font-normal">/</span>
            <span className="text-indigo-600 dark:text-indigo-400">پڕۆژە</span>
          </div>
        </div>

        {/* Dynamic Controls Side: Search and Register Button side-by-side */}
        <div className="flex items-center gap-3 w-full xl:w-auto xl:justify-end flex-wrap relative z-10">
          {/* Custom Search Box */}
          <div className="relative group w-full sm:w-[240px]">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 group-focus-within:scale-110 transition-all duration-250 pointer-events-none" />
            <Input
              placeholder="گەڕیان ب ناڤ، کۆد..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-11.5 pr-10 pl-4 w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-[13px] font-black text-right shadow-[0_2px_8px_rgba(0,0,0,0.015)] focus:border-indigo-550/40 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-200 outline-none"
              dir="rtl"
            />
          </div>

          {/* View Mode Switching Button Segment */}
          <div className="flex bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl border border-slate-200/45 dark:border-slate-700/50 scale-95 origin-right">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveTab('table')}
              className={cn(
                "h-8 px-2.5 rounded-xl text-[11px] font-extrabold transition-all",
                activeTab === 'table' 
                  ? "bg-white dark:bg-slate-900 shadow-sm text-primary font-black" 
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              )}
            >
              <Files className="h-3.5 w-3.5 ml-1" />
              خشتەیا گشتی
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveTab('timeline')}
              className={cn(
                "h-8 px-2.5 rounded-xl text-[11px] font-extrabold transition-all",
                activeTab === 'timeline' 
                  ? "bg-white dark:bg-slate-900 shadow-sm text-primary font-black" 
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              )}
            >
              <Sliders className="h-3.5 w-3.5 ml-1" />
              هێلا دەمی (Timeline)
            </Button>
          </div>

          {/* Status Filter Selector dropdown */}
          <div className="relative min-w-[130px] scale-95 origin-right">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-11.5 justify-between rounded-2xl font-black bg-white dark:bg-slate-900 px-3.5 border border-slate-200/60 dark:border-slate-800 text-[11.5px] text-foreground shadow-[0_2px_8px_rgba(0,0,0,0.015)] hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors w-full">
                  <ChevronDown className="h-4 w-4 opacity-50 ml-1 shrink-0" />
                  <span className="truncate flex-1 text-right font-black">
                    {statusFilter === 'all' && 'هەمی بارودۆخ'}
                    {statusFilter === 'not_started' && 'دەستپێنەکری'}
                    {statusFilter === 'active' && 'کارپێکری'}
                    {statusFilter === 'suspended' && 'وەستاندی'}
                    {statusFilter === 'completed' && 'ب تەمامی'}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-2xl p-1 min-w-[140px] shadow-lg border border-slate-100 dark:border-slate-800 bg-background" dir="rtl">
                {[
                  { id: 'all', title: 'هەمی بارودۆخ' },
                  { id: 'not_started', title: 'دەستپێنەکری' },
                  { id: 'active', title: 'کارپێکری' },
                  { id: 'suspended', title: 'وەستاندی' },
                  { id: 'completed', title: 'ب تەمامی' }
                ].map((item) => (
                  <DropdownMenuItem
                    key={item.id}
                    onClick={() => setStatusFilter(item.id as any)}
                    className={cn(
                      "text-right justify-end p-2 rounded-xl text-[12px] font-black transition-colors cursor-pointer",
                      statusFilter === item.id ? "bg-primary/10 text-primary" : "hover:bg-slate-50 dark:hover:bg-slate-905"
                    )}
                  >
                    {item.title}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {permissions.canCreate && (
            <Button 
              onClick={() => {
                setEditingProject(null);
                setNewProject({ 
                  projectCode: generateProjectCode(), 
                  projectName: '', 
                  companyId: '', 
                  companyName: '', 
                  notes: '',
                  status: 'active',
                  startDate: '',
                  endDate: '',
                  progress: 0,
                  milestones: DEFAULT_CONSTRUCTION_MILESTONES
                });
                setIsDialogOpen(true);
              }}
              className="h-11.5 rounded-2xl px-5 font-black text-xs gap-1.5 bg-gradient-to-l from-indigo-650 via-primary to-blue-600 hover:brightness-105 text-white shadow-[0_4px_16px_rgba(37,99,235,0.2)] dark:shadow-[0_4px_20px_rgba(99,102,241,0.15)] active:scale-[0.97] transition-all duration-200 cursor-pointer border-none grow sm:grow-0"
            >
              <Plus className="h-4.5 w-4.5 stroke-[2.5px]" />
              زێدەکرنا پڕۆژەی
            </Button>
          )}
        </div>
      </div>

      {/* SECTION 2: 4 Beautiful Metric Cards for Projects overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-2.5 shrink-0">
        {[
          { label: 'کۆما پڕۆژەیان', value: totalProjectsCount.toLocaleString(), sub: 'پڕۆژە', icon: Briefcase, color: 'sky', bg: 'bg-sky-500/10 dark:bg-sky-500/20', text: 'text-sky-600 dark:text-sky-400', glow: 'shadow-sky-500/5' },
          { label: 'کۆمپانیێن هەڤپشک', value: partnerCompaniesCount.toLocaleString(), sub: 'کۆمپانیا', icon: Building2, color: 'indigo', bg: 'bg-indigo-500/10 dark:bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', glow: 'shadow-indigo-500/5' },
          { label: 'پڕۆژەیێن ب تێبینی', value: projectsWithNotesCount.toLocaleString(), sub: 'تێبینی', icon: Activity, color: 'emerald', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', glow: 'shadow-emerald-500/5' },
          { label: 'کۆدێ دوماهیک پڕۆژەی', value: latestProjectCode, sub: 'کۆد', icon: CheckCircle2, color: 'rose', bg: 'bg-rose-500/10 dark:bg-rose-500/20', text: 'text-rose-600 dark:text-rose-400', glow: 'shadow-rose-500/5' },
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
                <span className="text-base font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none truncate">{item.value}</span>
                <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 leading-none">{item.sub}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent showCloseButton={false} className="sm:max-w-md p-0 overflow-hidden rounded-2xl border border-border bg-background shadow-lg" dir="rtl">
          <div className="p-6 border-b border-border bg-muted/30 text-right">
            <DialogTitle className="text-lg font-bold text-foreground">
              {editingProject ? 'دەستکاریکرنا پڕۆژەی' : 'تۆمارکرنا پڕۆژەی'}
            </DialogTitle>
          </div>
          
          <div className="p-6 space-y-4 text-right">
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1.5 text-right">
                <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">کۆدێ پڕۆژەی (ئۆتۆماتیک)</Label>
                <div className="h-11 flex items-center justify-center rounded-xl border text-lg font-black font-mono tracking-wider transition-colors bg-slate-50 dark:bg-slate-900 border-slate-200/60 dark:border-slate-800 text-primary shadow-sm">
                  {newProject.projectCode}
                </div>
              </div>

              <div className="space-y-1.5 text-right">
                <Label htmlFor="projectName" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">ناڤێ پڕۆژەی</Label>
                <Input 
                  id="projectName" 
                  autoFocus
                  value={newProject.projectName}
                  onChange={(e) => setNewProject({...newProject, projectName: e.target.value})}
                  className="h-11 rounded-xl text-right font-semibold text-sm border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all outline-none" 
                  placeholder="ناڤێ پڕۆژەی ل ڤێرێ بنڤیسە..."
                />
              </div>

              <div className="space-y-1.5 text-right">
                <Label className="text-[12px] font-bold text-slate-400 dark:text-slate-500">هەلبژارتنا کۆمپانیێ</Label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="w-full h-11 justify-between rounded-xl font-semibold bg-white dark:bg-slate-900 px-4 border border-slate-200/60 dark:border-slate-800 text-foreground group shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      <ChevronDown className="h-4.5 w-4.5 opacity-60 group-hover:text-primary transition-colors" />
                      <span className="truncate flex-1 text-right text-xs leading-none">{newProject.companyName || "کۆمپانیەکێ هەلبژێرە"}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-[320px] rounded-xl p-1.5 shadow-lg border border-slate-100 dark:border-slate-800 bg-background" align="end">
                    {companies.length === 0 ? (
                      <div className="p-8 text-center text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">هیچ کۆمپانیەک نەهاتیە دیتن</div>
                    ) : (
                      <div className="space-y-0.5 max-h-[220px] overflow-y-auto min-scrollbar">
                        {companies.map((company) => (
                          <DropdownMenuItem 
                            key={company.id} 
                            onClick={() => setNewProject({...newProject, companyId: company.id, companyName: company.name})}
                            className="text-right justify-end gap-2 p-2 rounded-lg text-[12px] font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors group"
                          >
                            <span className="group-hover:translate-x-1 transition-transform">{company.name}</span>
                            <Building2 className="h-4 w-4 opacity-50 shrink-0 text-slate-400" />
                          </DropdownMenuItem>
                        ))}
                      </div>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="space-y-1.5 text-right">
                <Label htmlFor="notes" className="text-[12px] font-bold text-slate-400 dark:text-slate-500">تێبینی یێن زێدە</Label>
                <Input 
                  id="notes" 
                  value={newProject.notes}
                  onChange={(e) => setNewProject({...newProject, notes: e.target.value})}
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
              onClick={handleAddProject} 
              className="rounded-xl h-11 px-6 flex-1 font-bold text-sm bg-primary text-white hover:bg-primary/95 shadow-md shadow-primary/15 hover:scale-[1.01] active:scale-95 transition-all"
            >
              {editingProject ? 'پاشکەفتنا گۆڕانکاریان' : 'تۆمارکرنا پڕۆژەی'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* SECTION 3: Responsive Dual-Pane Workspace */}
      <div className="flex-1 flex gap-4 overflow-hidden min-h-0 bg-[#f8fafc] dark:bg-slate-950">
        
        {/* Main Panel Side: Table View or Timeline Board */}
        <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col shadow-sm overflow-hidden transition-colors duration-300">
          
          {activeTab === 'table' ? (
            <div className="flex-1 overflow-auto no-scrollbar">
              <Table>
                <TableHeader className="bg-slate-50/75 dark:bg-slate-900/60 sticky top-0 z-10 backdrop-blur-xl border-b border-slate-100 dark:border-slate-800/60">
                  <TableRow className="border-none hover:bg-transparent">
                    <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 pr-6 w-12 text-muted-foreground/40">#</TableHead>
                    <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[140px]">کۆدێ پڕۆژەی</TableHead>
                    <TableHead className="text-right text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 font-black">ناڤێ پڕۆژەی</TableHead>
                    <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[180px]">کۆمپانیا هەڤپشک</TableHead>
                    <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[120px]">رێژەیا کار</TableHead>
                    <TableHead className="text-center text-[10px] font-black uppercase tracking-[0.1em] h-10 text-muted-foreground/40 w-[120px]">بارودۆخ</TableHead>
                    {(permissions.canEdit || permissions.canDelete) && <TableHead className="w-[80px] pl-6 h-10"></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={`skeleton-${i}`} className="animate-pulse border-border/10 h-12">
                        {Array.from({ length: 7 }).map((_, j) => (
                          <TableCell key={j} className="h-10 py-1">
                            <div className="h-3 w-16 bg-muted rounded-full mx-auto"></div>
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : filteredProjectsList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center text-slate-400 dark:text-slate-500 font-bold text-xs">
                        هیچ پڕۆژەیەک نەهاتیە تۆمارکرن کۆ دگەڵ ڤی بابەتێ گەڕیانێ بگونجێت
                      </TableCell>
                    </TableRow>
                  ) : currentProjects.map((project, index) => {
                    const serialNumber = index + 1;
                    const isSelected = selectedProject?.id === project.id;
                    const pStatus = project.status || 'active';
                    return (
                      <TableRow 
                        key={project.id} 
                        onClick={() => setSelectedProject(project)}
                        className={cn(
                          "transition-all border-border/10 group cursor-pointer h-12 hover:bg-slate-50 dark:hover:bg-slate-800/40",
                          isSelected ? "bg-primary/[0.04] hover:bg-primary/[0.05]" : ""
                        )}
                      >
                        <TableCell className="font-bold text-slate-400/40 dark:text-slate-500/30 text-[11px] pr-6 tabular-nums text-right">
                          {serialNumber}
                        </TableCell>
                        
                        <TableCell className="h-12 py-1">
                          <div className="inline-block px-3 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[11px] font-mono font-bold text-primary">
                            {project.projectCode || 'N/A'}
                          </div>
                        </TableCell>
    
                        <TableCell className="h-12 py-1 text-right text-[13px] font-semibold text-foreground">
                          <div className="flex flex-col leading-tight">
                            <span className="font-semibold text-foreground text-[13px] tracking-tight">{project.projectName}</span>
                            {project.notes ? (
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[200px]">{project.notes}</span>
                            ) : (
                              <span className="text-[10px] text-muted-foreground/45">سیستەمێن ئاڤاهیسازیێ</span>
                            )}
                          </div>
                        </TableCell>
    
                        <TableCell className="text-center h-12 py-1">
                          <span className="inline-flex items-center gap-1 bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-100 dark:border-sky-500/20 text-[10px] font-bold py-1 px-2.5 rounded-lg leading-none">
                            <Building2 className="h-3 w-3 inline-block ml-1" />
                            {project.companyName}
                          </span>
                        </TableCell>

                        <TableCell className="text-center h-12 py-1">
                          <div className="flex flex-col items-center justify-center gap-1">
                            <span className="text-[11px] font-mono font-extrabold text-slate-700 dark:text-slate-300">
                              {project.progress || 0}%
                            </span>
                            <div className="w-20 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div 
                                className={cn(
                                  "h-full rounded-full transition-all duration-500",
                                  (project.progress || 0) === 100 ? "bg-emerald-500" :
                                  (project.progress || 0) > 40 ? "bg-amber-500" : "bg-sky-500"
                                )} 
                                style={{ width: `${project.progress || 0}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="text-center h-12 py-1">
                          <span className={cn(
                            "inline-flex items-center text-[9.5px] font-bold py-1 px-2.5 rounded-xl border leading-none",
                            pStatus === 'completed' ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25" :
                            pStatus === 'active' ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25" :
                            pStatus === 'suspended' ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25" :
                            "bg-slate-100 text-slate-500 border-slate-200"
                          )}>
                            {pStatus === 'completed' && 'ب تەمامی'}
                            {pStatus === 'active' && 'کارپێکری'}
                            {pStatus === 'suspended' && 'وەستاندی'}
                            {pStatus === 'not_started' && 'دەستپێنەکری'}
                          </span>
                        </TableCell>
    
                        {(permissions.canEdit || permissions.canDelete) && (
                          <TableCell className="pl-6 text-left h-12 py-1" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 flex items-center justify-center transition-colors">
                                  <MoreVertical className="h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start" className="rounded-xl p-1 min-w-[160px] shadow-lg border border-slate-100 dark:border-slate-800 bg-background" dir="rtl">
                                {permissions.canEdit && (
                                  <DropdownMenuItem 
                                    onClick={() => openEditDialog(project)} 
                                    className="text-right justify-end gap-2.5 p-2 rounded-lg text-[12px] font-bold transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900"
                                  >
                                    <span>دەستکاریکرن</span>
                                    <Pencil className="h-4 w-4 opacity-70 shrink-0 text-slate-400" />
                                  </DropdownMenuItem>
                                )}
                                {permissions.canDelete && (
                                  <DropdownMenuItem 
                                    onClick={() => handleDeleteProject(project.id)} 
                                    className="text-right justify-end gap-2.5 p-2 rounded-lg text-[12px] font-bold text-rose-500 transition-colors cursor-pointer hover:bg-rose-5/50 dark:hover:bg-rose-950/20"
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
          ) : (
            // TIMELINE BOARD GRAPHICS VIEW
            <div className="flex-1 overflow-y-auto p-4 no-scrollbar">
              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-slate-50 dark:bg-slate-900/60 h-48 rounded-2xl animate-pulse" />
                  ))}
                </div>
              ) : filteredProjectsList.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-center space-y-2">
                  <Activity className="h-10 w-10 text-slate-300 animate-pulse" />
                  <span className="text-slate-400 dark:text-slate-500 font-bold text-xs">هیچ پڕۆژەیەک نەهاتیە تۆمارکرن کۆ دگەڵ ڤی بابەتێ گەڕیانێ بگونجێت</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredProjectsList.map((project) => {
                    const isSelected = selectedProject?.id === project.id;
                    const pStatus = project.status || 'active';
                    const activeMilestones = project.milestones || DEFAULT_CONSTRUCTION_MILESTONES;
                    
                    return (
                      <div 
                        key={project.id}
                        onClick={() => setSelectedProject(project)}
                        className={cn(
                          "relative bg-white dark:bg-slate-900 border overflow-hidden rounded-2xl p-4 flex flex-col gap-3.5 transition-all duration-300 cursor-pointer hover:-translate-y-1 hover:shadow-md",
                          isSelected 
                            ? "border-primary/50 ring-2 ring-primary/10 shadow-[0_8px_30px_rgba(var(--primary),0.04)]" 
                            : "border-slate-200/50 dark:border-slate-800"
                        )}
                      >
                        {/* Interactive glow border matching status */}
                        <div className={cn("absolute top-0 right-0 left-0 h-1", 
                          pStatus === 'completed' ? "bg-emerald-500" :
                          pStatus === 'active' ? "bg-amber-500" :
                          pStatus === 'suspended' ? "bg-rose-500" : "bg-slate-400"
                        )} />

                        {/* Card Header information */}
                        <div className="flex items-start justify-between gap-2 text-right">
                          <div className="space-y-1 min-w-0 flex-1">
                            <span className="text-[10px] font-mono font-bold text-primary px-2 py-0.5 roundedbg bg-primary/5 dark:bg-primary/10">
                              {project.projectCode}
                            </span>
                            <h4 className="text-[14px] font-black text-slate-800 dark:text-slate-100 tracking-tight leading-snug truncate mt-1">
                              {project.projectName}
                            </h4>
                          </div>

                          <span className={cn(
                            "inline-flex shrink-0 items-center text-[9px] font-bold py-1 px-2.5 rounded-full border leading-none ml-1",
                            pStatus === 'completed' ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/25" :
                            pStatus === 'active' ? "bg-amber-500/10 text-amber-600 border-amber-500/25" :
                            pStatus === 'suspended' ? "bg-rose-500/10 text-rose-500 border-rose-500/25" :
                            "bg-slate-100 text-slate-500 border-slate-200"
                          )}>
                            {pStatus === 'completed' && 'ب تەمامی'}
                            {pStatus === 'active' && 'کارپێکری'}
                            {pStatus === 'suspended' && 'وەستاندی'}
                            {pStatus === 'not_started' && 'دەستپێنەکری'}
                          </span>
                        </div>

                        {/* Partner Company */}
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <Building2 className="h-4 w-4 text-slate-450 dark:text-slate-500" />
                          <span>تۆمار کراوە بۆ:</span>
                          <span className="text-secondary-foreground font-black text-sky-600 dark:text-sky-400">{project.companyName}</span>
                        </div>

                        {/* Progress slider graphic */}
                        <div className="space-y-1.5 bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/30">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-slate-500">رێژەیا گشتی یا کارى:</span>
                            <span className="font-mono font-black text-primary">{project.progress || 0}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-200/50 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div 
                              className={cn(
                                "h-full rounded-full transition-all duration-500",
                                (project.progress || 0) === 100 ? "bg-emerald-500 animate-pulse" :
                                (project.progress || 0) > 40 ? "bg-amber-500" : "bg-sky-500"
                              )} 
                              style={{ width: `${project.progress || 0}%` }}
                            />
                          </div>
                        </div>

                        {/* Horizontal milestone progress timeline graphics */}
                        <div className="pt-2">
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block mb-2">هێلا دەمی یا پڕۆژەی (Interactive Timeline)</span>
                          <div className="flex items-center justify-between relative px-2 mb-1.5" onClick={(e) => e.stopPropagation()}>
                            {/* Dotted Connection line under bubbles */}
                            <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-0.5 border-t border-dashed border-slate-200 dark:border-slate-800 z-0" />
                            
                            {activeMilestones.map((step, idx) => {
                              const isCompleted = step.isCompleted;
                              const isNextToFill = !isCompleted && (idx === 0 || activeMilestones[idx - 1]?.isCompleted);
                              return (
                                <button
                                  key={step.id}
                                  title={`${step.title} (${isCompleted ? 'تەماشا کە - تەمام بوویە' : 'تەمام نەکریە'})`}
                                  onClick={() => handleToggleMilestone(project, step.id)}
                                  className={cn(
                                    "w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black z-10 transition-all hover:scale-110 active:scale-95 duration-200 shadow-sm relative",
                                    isCompleted 
                                      ? "bg-emerald-500 text-white hover:bg-emerald-600" 
                                      : isNextToFill 
                                        ? "bg-amber-100 text-amber-700 border-2 border-amber-500 ring-4 ring-amber-500/10 dark:bg-amber-950/20" 
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700"
                                  )}
                                >
                                  {isCompleted ? (
                                    <Check className="h-4 w-4 stroke-[3px]" />
                                  ) : (
                                    idx + 1
                                  )}

                                  {/* Hover tooltip or label */}
                                  <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 hidden hover:block bg-slate-900 text-white text-[8px] rounded px-1.5 whitespace-nowrap">
                                    {step.title.slice(0, 15)}...
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Dates Tag matching Kurdo design */}
                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10.5px] font-bold text-slate-400">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 opacity-60" />
                            <span>دەستپێک:</span>
                            <span className="text-slate-600 dark:text-slate-300 font-mono">{project.startDate || 'بلاڤنەbوي'}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 opacity-60" />
                            <span>دوماهیک:</span>
                            <span className="text-slate-600 dark:text-slate-300 font-mono">{project.endDate || 'بلاڤنەbوي'}</span>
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

        {/* Selected Project Interactive Milestones Editor Sidebar */}
        <div className={cn(
          "w-full xl:w-[380px] shrink-0 border border-slate-200/50 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-sm flex flex-col overflow-hidden transition-all duration-300 text-right min-h-[400px]",
          selectedProject ? "block" : "hidden xl:flex items-center justify-center p-6 text-center text-slate-400 dark:text-slate-500 border-dashed"
        )}>
          {selectedProject ? (
            <div className="flex-1 flex flex-col h-full overflow-hidden">
              {/* Sidebar Header */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between gap-2">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setSelectedProject(null)}
                  className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  <X className="h-4.5 w-4.5" />
                </Button>

                <div className="text-right flex-1 select-none">
                  <span className="text-[10px] font-mono font-bold text-primary px-2 py-0.5 roundedbg bg-primary/5 dark:bg-primary/10">
                    {selectedProject.projectCode}
                  </span>
                  <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 truncate mt-1">
                    {selectedProject.projectName}
                  </h4>
                </div>
              </div>

              {/* Sidebar Content Scroll Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
                
                {/* Stats widget circular visualizer */}
                <div className="bg-gradient-to-br from-primary/[0.01] to-primary/[0.04] p-4 rounded-xl border border-slate-100 dark:border-slate-900/60 flex items-center gap-4">
                  <div className="relative h-14 w-14 rounded-full flex items-center justify-center bg-white dark:bg-slate-800 border shadow-xs">
                    <span className="text-sm font-mono font-black text-primary">{selectedProject.progress || 0}%</span>
                    <div className="absolute inset-0 rounded-full border-2 border-dashed border-primary/20 animate-spin [animation-duration:15s] pointer-events-none" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide block">قۆناغێن كارى پڕۆژەی</span>
                    <p className="text-[11.5px] font-bold text-slate-600 dark:text-slate-350">
                      {(selectedProject.progress || 0) === 100 
                        ? "ئەڤ پڕۆژەیە ب سەرکەفتی هاتیە تەمامکرن دگەڵ هەمی قۆناغان!"
                        : `هێلا دەمی یا پڕۆژەی ل قۆناغا ${Math.round((selectedProject.progress || 0) / 20) + 1} ژ ٥ یە مایی.`
                      }
                    </p>
                  </div>
                </div>

                {/* Editable target start and end dates */}
                <div className="space-y-3 bg-slate-50/50 dark:bg-slate-900/20 p-3 rounded-xl border border-slate-200/40">
                  <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 block border-b border-dashed border-slate-200/50 pb-1.5">نەخشەرێگە و دیاریکرنا دەمی (Timeline Scheduling)</span>
                  
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1 text-right">
                      <Label className="text-[10px] font-bold text-slate-400 dark:text-slate-600 block">رۆژا دەستپێکرنێ</Label>
                      <input
                        type="date"
                        value={selectedProject.startDate || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          const projectRef = doc(db, 'projects', selectedProject.id);
                          updateDoc(projectRef, { startDate: val });
                          setSelectedProject({ ...selectedProject, startDate: val });
                          toast.success("روژا دەستپێکرنا پڕۆژەی هاتە پاراستن!");
                        }}
                        className="w-full text-[11px] font-bold h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-primary/50 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1 text-right">
                      <Label className="text-[10px] font-bold text-slate-400 dark:text-slate-600 block">رۆژا تەسلیمکرنێ</Label>
                      <input
                        type="date"
                        value={selectedProject.endDate || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          const projectRef = doc(db, 'projects', selectedProject.id);
                          updateDoc(projectRef, { endDate: val });
                          setSelectedProject({ ...selectedProject, endDate: val });
                          toast.success("دیاریکرنا مۆهلەتا تەسلیمکرنێ هاتە نوێکرن!");
                        }}
                        className="w-full text-[11px] font-bold h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-primary/50 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Milestones dynamic list toggles and notes details */}
                <div className="space-y-3">
                  <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 uppercase block">قۆناغێن جێبەجێکرنی (5 Milestone Checklist)</span>
                  
                  <div className="space-y-2.5 relative">
                    {/* Visual vertical pipeline connecting line */}
                    <div className="absolute right-4 top-4 bottom-4 w-0.5 border-r border-dotted border-slate-200 dark:border-slate-800 z-0" />

                    {(selectedProject.milestones || DEFAULT_CONSTRUCTION_MILESTONES).map((step, idx) => {
                      const isCompleted = step.isCompleted;
                      return (
                        <div 
                          key={step.id}
                          className={cn(
                            "relative z-10 rounded-xl p-3 border transition-all duration-200 flex flex-col gap-2 shadow-xs bg-white dark:bg-slate-900/60",
                            isCompleted 
                              ? "border-emerald-500/15 bg-emerald-500/[0.01]" 
                              : "border-slate-200/50 dark:border-slate-800"
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-[10px] font-black font-mono px-2 py-0.5 roundedbg bg-slate-100 dark:bg-slate-800 text-slate-400">
                              قۆناغا {idx + 1}
                            </span>
                            
                            <div className="flex items-center gap-2 text-right">
                              <span className={cn(
                                "text-[11.5px] font-bold line-clamp-2",
                                isCompleted ? "text-emerald-600 dark:text-emerald-400" : "text-slate-700 dark:text-slate-300"
                              )}>
                                {step.title}
                              </span>
                              
                              <button
                                onClick={() => handleToggleMilestone(selectedProject, step.id)}
                                className={cn(
                                  "w-6 h-6 rounded-lg flex items-center justify-center border transition-all hover:scale-105 active:scale-95 shrink-0",
                                  isCompleted 
                                    ? "bg-emerald-500 text-white border-emerald-500" 
                                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-transparent"
                                )}
                              >
                                <Check className="h-3.5 w-3.5 stroke-[3px]" />
                              </button>
                            </div>
                          </div>

                          {/* Interactive sub notes input and custom inspection date details */}
                          <div className="mt-1 pr-6 flex flex-col gap-2 bg-slate-50/50 dark:bg-slate-900/30 p-2 rounded-lg border border-slate-200/20 text-[10px]">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-400 font-bold">رۆژا جێبەجێکرنا قۆناغێ:</span>
                              <input 
                                type="date" 
                                value={step.date || ''} 
                                onChange={(e) => {
                                  handleUpdateMilestoneDetails(selectedProject, step.id, e.target.value, step.notes || '');
                                }}
                                className="bg-transparent border-none text-slate-700 dark:text-slate-300 font-bold focus:ring-0 cursor-pointer text-left w-24 outline-none p-0"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-slate-400 font-bold">تێبینیێن فەلاتی و تاقیکردنەوێ:</span>
                              <input 
                                type="text" 
                                placeholder="تێبینییێن دەربارەی ڤێ قۆناغێ بنڤیسە..."
                                value={step.notes || ''}
                                onBlur={(e) => {
                                  handleUpdateMilestoneDetails(selectedProject, step.id, step.date || '', e.target.value);
                                }}
                                onChange={(e) => {
                                  // Update the state locally dynamically
                                  const tempMilestones = (selectedProject.milestones || []).map(m => 
                                    m.id === step.id ? { ...m, notes: e.target.value } : m
                                  );
                                  setSelectedProject({ ...selectedProject, milestones: tempMilestones });
                                }}
                                className="bg-transparent border-none text-slate-700 dark:text-slate-300 focus:ring-0 text-right font-medium outline-none placeholder-slate-400/80 p-0 text-[10px]"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            </div>
          ) : (
            <div className="p-8 text-center flex flex-col items-center justify-center space-y-3 h-full select-none">
              <Activity className="h-11 w-11 text-slate-300 dark:text-slate-800 stroke-[1.5px] animate-pulse" />
              <div className="space-y-1">
                <h5 className="font-black text-xs text-slate-700 dark:text-slate-300">چاودێریا هێلا دەمی (Timeline Detail Tracker)</h5>
                <p className="text-[11px] text-muted-foreground leading-relaxed px-4 opacity-75">
                  هیڤیە پڕۆژەیەکێ ژ لایێ چەپێ هەلبژێرە یان تابلۆیا هێلا دەمی ڤەکە بۆ چاودێریا قۆناغ جێبەجێکرنی و بەرهەڤییا تێستان.
                </p>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Delete Confirmation */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[380px] p-0 overflow-hidden rounded-2xl border border-slate-200/50 dark:border-slate-800/80 shadow-lg bg-background" dir="rtl">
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
                ئەو پڕۆژێ تە هەلبژارتی دێ ب ئێکجاری هێتە ژێبرن ژ سیستەمی و هەمی داتایێن گرێدای دێ ژناڤ چن. ئەڤ کارە ناهێتە پاشگەزکرن.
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
