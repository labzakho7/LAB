import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, onSnapshot, query, orderBy, updateDoc, doc } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../../components/ui/dialog";
import { 
  Shield, 
  Search, 
  Lock,
  ShieldCheck,
  Check,
  X,
  UserCog
} from 'lucide-react';
import { Checkbox } from "../../../components/ui/checkbox";
import { getPermissions, getDefaultSectionPermissions } from '../../lib/permissions';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'admin' | 'supervisor' | 'editor' | 'viewer' | 'user' | 'manager';
  permissions?: {
    [key: string]: { view: boolean; create: boolean; edit: boolean; delete: boolean };
  };
  allowedBranches?: string[];
}

interface Section {
  id: string;
  label: string;
}

const STATIC_SECTIONS = [
  { id: 'dashboard', label: 'سەرەکی' },
  { id: 'samples', label: 'وەرگرتنا نمونا' },
  { id: 'reports', label: 'راپۆرت' },
  { id: 'archive', label: 'ئەرشیف کرنا راپۆرتا' },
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

export function PermissionsView({ currentUserProfile }: { currentUserProfile: UserProfile | null }) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [sections, setSections] = useState<Section[]>(STATIC_SECTIONS);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const permissions = getPermissions(currentUserProfile?.role, 'users', currentUserProfile?.permissions, currentUserProfile?.allowedBranches);
  const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

  const getSectionPermissionValue = (user: UserProfile | null, sectionId: string, type: 'view' | 'create' | 'edit' | 'delete'): boolean => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    
    if (user.permissions && user.permissions[sectionId] !== undefined) {
      return !!user.permissions[sectionId][type];
    }
    
    if (sectionId.startsWith('section-') && user.permissions && user.permissions['samples'] !== undefined) {
      return !!user.permissions['samples'][type];
    }
    
    const defaults = getDefaultSectionPermissions(user.role);
    let resolvedId = sectionId;
    if (sectionId.startsWith('section-')) {
      resolvedId = 'samples';
    }
    
    return !!defaults[resolvedId]?.[type];
  };

  const [branches, setBranches] = useState<{id: string, name: string}[]>([]);

  useEffect(() => {
    // Fetch branches
    const branchUnsubscribe = onSnapshot(collection(db, 'branches'), (snapshot) => {
      setBranches(snapshot.docs.map(doc => ({
        id: doc.id,
        name: doc.data().name
      })));
    });

    // Fetch departments to add to sections
    const deptUnsubscribe = onSnapshot(collection(db, 'departments'), (snapshot) => {
      const depts = snapshot.docs.map(doc => ({
        id: `section-${doc.id}`,
        label: `بەشێ ${doc.data().name}`
      }));
      setSections([...STATIC_SECTIONS, ...depts]);
    });

    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as UserProfile[];
      setUsers(userData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });

    return () => {
      deptUnsubscribe();
      unsubscribe();
    };
  }, []);

  const handleUpdatePermissions = async () => {
    if (!selectedUser || !isAdmin) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'users', selectedUser.id), {
        permissions: selectedUser.permissions || {},
        role: selectedUser.role,
        allowedBranches: selectedUser.allowedBranches || []
      });
      setIsEditDialogOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${selectedUser.id}`);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredUsers = users.filter(u => 
    u.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="view-container max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div className="space-y-0.5 text-right font-display leading-tight">
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center justify-end gap-2 text-right">
            دەستهەلاتا بکارهێنەران
            <Shield className="h-5 w-5 text-primary" />
          </h2>
          <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">بەڕێوەبردنی دەستڕاگەیشتن و رۆڵەکان د سیستەمی دا</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-64 group">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/40 group-focus-within:text-primary transition-all" />
            <Input
              placeholder="لێگەڕیان ب ناڤ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-11 pr-9 rounded-xl bg-background border-border/40 text-[12px] font-medium text-right shadow-xs focus:ring-4 focus:ring-primary/5 transition-all outline-none"
              dir="rtl"
            />
          </div>
        </div>
      </div>

      <div className="premium-card p-0 overflow-hidden shadow-sm border-border/60">
        <div className="p-3 flex items-center justify-between bg-muted/10 border-b border-border/40">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Shield className="h-3.5 w-3.5" />
            </div>
            <div className="space-y-0.5 text-right">
              <span className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-[0.1em] leading-none">Access Control Matrix & Role Permissions</span>
            </div>
          </div>
        </div>
        
        <div className="overflow-x-auto modern-scrollbar">
          <Table className="modern-table">
            <TableHeader className="modern-table-header">
              <TableRow className="modern-table-row bg-muted/20 border-b border-border/40 hover:bg-transparent transition-none">
                <TableHead className="modern-table-head text-right py-3 pr-6 text-[10px] font-black uppercase tracking-wider text-muted-foreground/70">بکارهێنەر</TableHead>
                <TableHead className="modern-table-head text-center py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground/70">رۆڵ</TableHead>
                <TableHead className="modern-table-head text-center py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground/70">دەستهەلاتێن سەرەکی</TableHead>
                <TableHead className="modern-table-head text-center w-[120px] py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground/70">کردار</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-40 text-center">
                    <div className="flex flex-col items-center gap-2">
                       <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                       <span className="text-sm text-muted-foreground">بارکرن...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-40 text-center text-muted-foreground">
                    چ بکارهێنەر نەهاتنە دیتن
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => (
                  <TableRow key={user.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center font-bold text-primary">
                          {user.displayName?.charAt(0)}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-foreground">{user.displayName}</span>
                          <span className="text-[11px] text-muted-foreground line-clamp-1">{user.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={cn(
                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border",
                        user.role === 'admin' ? "bg-primary/10 text-primary border-primary/20" : "bg-muted text-muted-foreground border-border"
                      )}>
                        {user.role}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                       <div className="flex items-center justify-center gap-1 flex-wrap max-w-md mx-auto">
                          {sections.slice(0, 5).map(s => {
                            const hasAccess = user.role === 'admin' || user.permissions?.[s.id]?.view;
                            return (
                              <div key={s.id} className={cn(
                                "text-[9px] px-1.5 py-0.5 rounded border transition-opacity",
                                hasAccess ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-muted text-muted-foreground/30 border-border opacity-50"
                              )}>
                                {s.label}
                              </div>
                            );
                          })}
                          <span className="text-[10px] text-muted-foreground font-bold">...</span>
                       </div>
                    </TableCell>
                    <TableCell className="text-center px-6">
                      <Dialog open={isEditDialogOpen && selectedUser?.id === user.id} onOpenChange={(open) => {
                        if (open) setSelectedUser(user);
                        setIsEditDialogOpen(open);
                      }}>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="rounded-xl h-9 w-9 p-0 hover:bg-primary/10 hover:text-primary">
                            <UserCog className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl p-0 overflow-hidden border-none shadow-2xl rounded-3xl" dir="rtl">
                          <div className="bg-primary p-6 text-white">
                            <DialogTitle className="text-xl font-black flex items-center gap-3">
                              <ShieldCheck className="h-6 w-6" />
                              دەستکاریا دەستهەلاتێن {selectedUser?.displayName}
                            </DialogTitle>
                            <p className="text-primary-foreground/80 text-sm mt-1">دیارکرنا رۆڵ و دەستهەلاتێن گەیشتنێ بۆ هەمی بەشان</p>
                          </div>
                          
                          <div className="p-6 max-h-[70vh] overflow-y-auto modern-scrollbar bg-card text-right">
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                   <div className="space-y-3">
                                      <Label className="text-sm font-bold opacity-70">رۆڵێ سەرەکی</Label>
                                      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                                         {['admin', 'supervisor', 'editor', 'manager', 'viewer', 'user'].map((r) => {
                                            const KurdishRoleNames: Record<string, string> = {
                                               admin: 'رێڤەبەرێ سیستەمی',
                                               supervisor: 'سەرپەرشتیار',
                                               editor: 'دەستکاریکەر',
                                               manager: 'رێڤەبەر ناڤباری',
                                               viewer: 'تەماشاکەر',
                                               user: 'بکارهێنەر'
                                            };
                                            return (
                                               <button
                                                  key={r}
                                                  onClick={() => setSelectedUser(prev => prev ? {...prev, role: r as any} : null)}
                                                  className={cn(
                                                     "px-4 py-3 rounded-2xl border-2 text-xs font-bold transition-all text-center",
                                                     selectedUser?.role === r 
                                                     ? "border-primary bg-primary/5 text-primary shadow-lg shadow-primary/10" 
                                                     : "border-border hover:border-border/60 text-muted-foreground"
                                                  )}
                                               >
                                                  {KurdishRoleNames[r] || r}
                                               </button>
                                            );
                                         })}
                                      </div>
                                   </div>

                                   <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-amber-600 space-y-2">
                                      <div className="flex items-center gap-2">
                                         <Lock className="h-4 w-4" />
                                         <span className="font-bold text-xs">تێبینی گرنگ</span>
                                      </div>
                                      <p className="text-[11px] font-medium leading-relaxed opacity-80 text-right">
                                         رۆڵێ Admin دەستهەلاتا هەمی بەشان هەیە و چاودێری هەمی کاران دکەت. هەر گۆڕانکاریەک ل دەستهەلاتان دێ ئێکسەر کاریگەریێ ل سەر بکارهێنەری کەت.
                                      </p>
                                   </div>

                                   <div className="space-y-3">
                                      <Label className="text-sm font-bold opacity-70">لقێن رێپێدای (Allowed Branches)</Label>
                                      <div className="grid grid-cols-1 gap-2 border border-border rounded-2xl p-4 bg-muted/10 max-h-[200px] overflow-y-auto modern-scrollbar text-right">
                                         {branches.length === 0 ? (
                                            <p className="text-[10px] text-muted-foreground text-center py-4 italic">چ لق (فرع) نەهاتنە دیتن</p>
                                         ) : branches.map(branch => (
                                            <div key={branch.id} className="flex items-center justify-between gap-3 p-2 hover:bg-muted/30 rounded-lg transition-colors">
                                               <span className="text-xs font-bold">{branch.name}</span>
                                               <Checkbox 
                                                  checked={selectedUser?.allowedBranches?.includes(branch.id)}
                                                  onCheckedChange={(checked) => {
                                                     setSelectedUser(prev => {
                                                        if (!prev) return null;
                                                        const allowed = [...prev.allowedBranches || []];
                                                        if (checked) {
                                                           if (!allowed.includes(branch.id)) allowed.push(branch.id);
                                                        } else {
                                                           const idx = allowed.indexOf(branch.id);
                                                           if (idx > -1) allowed.splice(idx, 1);
                                                        }
                                                        return { ...prev, allowedBranches: allowed };
                                                     });
                                                  }}
                                               />
                                            </div>
                                         ))}
                                      </div>
                                   </div>
                                </div>

                                <div className="space-y-4">
                                   <div className="flex items-center justify-between">
                                      <Label className="text-sm font-bold opacity-70">دەستهەلاتێن بەشان</Label>
                                      <div className="flex items-center gap-2">
                                         <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                               setSelectedUser(prev => {
                                                  if (!prev) return null;
                                                  const allPerms: any = {};
                                                  sections.forEach(s => {
                                                     allPerms[s.id] = { view: true, create: true, edit: true, delete: true };
                                                  });
                                                  return { ...prev, permissions: allPerms };
                                               });
                                            }}
                                            className="h-7 px-3 rounded-lg text-[10px] font-bold border border-primary/30 text-primary hover:bg-primary/10 transition-all cursor-pointer"
                                         >
                                            دانا هەمی دەستهەلاتان
                                         </Button>
                                         <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                               setSelectedUser(prev => {
                                                  if (!prev) return null;
                                                  const noPerms: any = {};
                                                  sections.forEach(s => {
                                                     noPerms[s.id] = { view: false, create: false, edit: false, delete: false };
                                                  });
                                                  return { ...prev, permissions: noPerms };
                                               });
                                            }}
                                            className="h-7 px-3 rounded-lg text-[10px] font-bold border border-destructive/30 text-destructive hover:bg-destructive/10 transition-all cursor-pointer"
                                         >
                                            لابرنا دەستهەلاتان
                                         </Button>
                                      </div>
                                   </div>
                                   <div className="grid grid-cols-1 gap-2 border border-border rounded-2xl overflow-hidden divide-y divide-border">
                                      {sections.map((s) => (
                                         <div key={s.id} className="flex items-center justify-between p-3 bg-muted/20 hover:bg-muted/40 transition-colors">
                                            <span className="text-sm font-bold">{s.label}</span>
                                            <div className="flex items-center gap-6">
                                               <div className="flex items-center gap-2">
                                                  <span className="text-[10px] font-bold text-muted-foreground">دیتن</span>
                                                  <Checkbox 
                                                     checked={getSectionPermissionValue(selectedUser, s.id, 'view')}
                                                     onCheckedChange={(checked) => {
                                                        setSelectedUser(prev => {
                                                           if (!prev) return null;
                                                           const perms = { ...prev.permissions || {} };
                                                           const base = perms[s.id] || { view: getSectionPermissionValue(prev, s.id, 'view'), create: getSectionPermissionValue(prev, s.id, 'create'), edit: getSectionPermissionValue(prev, s.id, 'edit'), delete: getSectionPermissionValue(prev, s.id, 'delete') }; perms[s.id] = { ...base, view: !!checked };
                                                           return { ...prev, permissions: perms };
                                                        });
                                                     }}
                                                  />
                                               </div>
                                               <div className="flex items-center gap-2">
                                                  <span className="text-[10px] font-bold text-muted-foreground">تۆمار</span>
                                                  <Checkbox 
                                                     checked={getSectionPermissionValue(selectedUser, s.id, 'create')}
                                                     onCheckedChange={(checked) => {
                                                        setSelectedUser(prev => {
                                                           if (!prev) return null;
                                                           const perms = { ...prev.permissions || {} };
                                                           const base = perms[s.id] || { view: getSectionPermissionValue(prev, s.id, 'view'), create: getSectionPermissionValue(prev, s.id, 'create'), edit: getSectionPermissionValue(prev, s.id, 'edit'), delete: getSectionPermissionValue(prev, s.id, 'delete') }; perms[s.id] = { ...base, create: !!checked };
                                                           return { ...prev, permissions: perms };
                                                        });
                                                     }}
                                                  />
                                               </div>
                                               <div className="flex items-center gap-2">
                                                  <span className="text-[10px] font-bold text-muted-foreground">دەستکاری</span>
                                                  <Checkbox 
                                                     checked={getSectionPermissionValue(selectedUser, s.id, 'edit')}
                                                     onCheckedChange={(checked) => {
                                                        setSelectedUser(prev => {
                                                           if (!prev) return null;
                                                           const perms = { ...prev.permissions || {} };
                                                           const base = perms[s.id] || { view: getSectionPermissionValue(prev, s.id, 'view'), create: getSectionPermissionValue(prev, s.id, 'create'), edit: getSectionPermissionValue(prev, s.id, 'edit'), delete: getSectionPermissionValue(prev, s.id, 'delete') }; perms[s.id] = { ...base, edit: !!checked };
                                                           return { ...prev, permissions: perms };
                                                        });
                                                     }}
                                                  />
                                               </div>
                                            </div>
                                         </div>
                                      ))}
                                   </div>
                                </div>
                             </div>
                          </div>

                          <div className="p-6 bg-muted/30 border-t border-border flex items-center justify-end gap-3">
                             <Button variant="ghost" className="rounded-xl px-8" onClick={() => setIsEditDialogOpen(false)}>لابردن</Button>
                             <Button 
                                className="rounded-xl px-10 gap-2 font-bold" 
                                onClick={handleUpdatePermissions}
                                disabled={isSaving}
                             >
                                {isSaving ? "پاراستن..." : "هەمی گۆڕانکاریان بپارێزە"}
                                <Check className="h-4 w-4" />
                             </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
