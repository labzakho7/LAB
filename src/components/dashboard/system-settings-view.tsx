import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp, collection, getDocs } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Card } from "../../../components/ui/card";
import { cn } from "@/lib/utils";
import { 
  Settings, 
  Building2, 
  Phone, 
  Mail, 
  MapPin, 
  Coins, 
  FileText, 
  ShieldCheck, 
  Save, 
  HelpCircle,
  Clock,
  CheckCircle,
  Lock,
  Globe2,
  AlertTriangle,
  RotateCcw,
  Database,
  Download,
  Upload,
  FileJson,
  Palette
} from 'lucide-react';

interface SystemConfig {
  labName: string;
  phoneNumber: string;
  emailAddress: string;
  address: string;
  usdToIqdRate: number;
  defaultCurrency: 'USD' | 'IQD';
  reportFooterKurdish: string;
  reportFooterEnglish: string;
  enableAuditLogs: boolean;
  enableReportWatermark: boolean;
  workingHoursStart: string;
  workingHoursEnd: string;
  primaryColor?: string;
}

const DEFAULT_CONFIG: SystemConfig = {
  labName: "رێڤەبەریا تاقیگەها بیناسازی زاخۆ",
  phoneNumber: "+964 750 123 4567",
  emailAddress: "info@zayininstitute.com",
  address: "دهۆک، زاخۆ، جادەیا سەرەکی یا سەرهڵدانێ",
  usdToIqdRate: 1530,
  defaultCurrency: "IQD",
  reportFooterKurdish: "ئەم پشکنینە پشتی پێ بەستراوە بە پێوەرێن جیهانی و تاقیکردنەوەیا ئەندازیاری",
  reportFooterEnglish: "This technical report is generated in accordance with international laboratory test procedures.",
  enableAuditLogs: true,
  enableReportWatermark: true,
  workingHoursStart: "08:00",
  workingHoursEnd: "17:00",
  primaryColor: "#3b82f6"
};

const COLOR_PRESETS = [
  { name: 'شینێ زاخۆ (Zakho Blue)', value: '#3b82f6' },
  { name: 'کەسکێ تاقیگەهێ (Lab Teal)', value: '#0d9488' },
  { name: 'نویخواز مۆر (Indigo)', value: '#6366f1' },
  { name: 'سورا ئاسنی (Iron Red)', value: '#e11d48' },
  { name: 'پایزا زێڕین (Amber)', value: '#d97706' },
  { name: 'خۆڵەمێشی مۆدێرن (Slate)', value: '#475569' }
];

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



export function SystemSettingsView({ currentUserProfile }: { currentUserProfile: any }) {
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAdmin = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

  useEffect(() => {
    if (!currentUserProfile?.uid) return;

    setLoading(true);
    const docRef = doc(db, 'system_settings', 'global');
    
    const unsubscribe = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        setConfig({
          ...DEFAULT_CONFIG,
          ...snapshot.data()
        } as SystemConfig);
      } else {
        // Fallback or setup first document if doesn't exist
        setConfig(DEFAULT_CONFIG);
      }
      setLoading(false);
    }, (error) => {
      console.error("Error reading system settings: ", error);
      handleFirestoreError(error, OperationType.GET, 'system_settings/global');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUserProfile?.uid]);

  // Live preview color changes in settings before saving
  useEffect(() => {
    const color = config.primaryColor || '#3b82f6';
    try {
      const hslVal = hexToHsl(color);
      document.documentElement.style.setProperty('--primary', hslVal);
      document.documentElement.style.setProperty('--ring', hslVal);
    } catch (e) {
      console.error(e);
    }
  }, [config.primaryColor]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setErrorMessage("تە دەستهەلاتا گۆهڕین و دەستکاریێ نینە. تەنێ رێڤەبەر دشێت گۆهڕینان برەنگەکێ هەمیشەیی پاشکەفت بکەت.");
      return;
    }

    setSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    const docRef = doc(db, 'system_settings', 'global');
    try {
      await setDoc(docRef, {
        ...config,
        updatedAt: serverTimestamp(),
        updatedBy: currentUserProfile?.uid || 'system'
      });
      setSuccessMessage("ڕێکخستنێن سیستەمی ب سەرکەفتیانە هاتنە پاشکەفتکرن و د کارانە د تەڤایا بەرنامەی دا.");
      
      // Auto dismiss success toast
      setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
    } catch (err: any) {
      console.error("Error saving system settings: ", err);
      setErrorMessage("تێکچوونەک د تۆمارکرنا ڕێکخستنان دا ڕوویدا: " + (err.message || String(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = () => {
    if (window.confirm("ئەرێ د پشتراستی کو دڤێت هەمی ڕێکخستنان بگەڕێنییەوە سەر شێوازێ سەرەکی؟")) {
      setConfig(DEFAULT_CONFIG);
    }
  };

  // Backup & Restore states
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importProgress, setImportProgress] = useState<{ [key: string]: string }>({});
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const handleExportBackup = async () => {
    if (exporting) return;
    setExporting(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const backupData: { [key: string]: any[] } = {};
      const collectionsToBackup = [
        'system_settings',
        'branches',
        'departments',
        'tests',
        'companies',
        'projects',
        'samples',
        'payments',
        'results',
        'supervisors',
        'workers',
        'users'
      ];

      for (const colName of collectionsToBackup) {
        try {
          const querySnapshot = await getDocs(collection(db, colName));
          backupData[colName] = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
        } catch (e) {
          console.error(`Error backing up collection ${colName}:`, e);
        }
      }

      const fullBackup = {
        metadata: {
          version: '1.0.0',
          exportedAt: new Date().toISOString(),
          exportedBy: auth.currentUser?.uid || 'unknown',
          exportedByEmail: auth.currentUser?.email || 'unknown',
          labName: config.labName
        },
        data: backupData
      };

      const jsonStr = JSON.stringify(fullBackup, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      link.href = url;
      link.download = `lab_backup_${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setSuccessMessage("کۆپییا پشتیوانیێ (Backup JSON) ب سەرکەفتیانە هاتە دروستکرن و داگرتن.");
      
      setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
    } catch (err: any) {
      console.error("Backup export error:", err);
      setErrorMessage("تێکچوون د دروستکرنا نسخەیا پشتیوانیێ دا: " + (err.message || String(err)));
    } finally {
      setExporting(false);
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImportFile(e.target.files[0]);
      setImportError(null);
      setImportSuccess(null);
      setImportProgress({});
    }
  };

  const handleRestoreBackup = async () => {
    if (!isAdmin) {
      setImportError("تەنێ ڕێڤەبەر دشێت کردارا ڤەگەڕاندنا داتایان ئەنجام بدەت.");
      return;
    }
    if (!importFile) {
      setImportError("تکایە فایلا پشتیوانیێ یا گونجاو (.json) هەلبژێرە.");
      return;
    }

    if (!window.confirm("ئەرێ د پشتراستی کو دڤێت داتایێن ڤێ فایلا پشتیوانیێ ڤەگێڕینی؟ ئەڤ کردارە دێ داتایێن نوو تۆمار کەت و جهێ داتایێن کەڤن یێن هەمان ناسنامە گریت.")) {
      return;
    }

    setImporting(true);
    setImportError(null);
    setImportSuccess(null);
    setImportProgress({});

    try {
      const fileText = await importFile.text();
      const backupObj = JSON.parse(fileText);

      if (!backupObj || !backupObj.metadata || !backupObj.data) {
        throw new Error("شێوازێ فایلی نە یێ دروستە. فایلا پێدڤی دڤێت فایلا JSON یا پشتیوانیێ یا فەرمی بت.");
      }

      const collectionsToRestore = Object.keys(backupObj.data);
      
      for (const colName of collectionsToRestore) {
        setImportProgress(prev => ({
          ...prev,
          [colName]: 'خەریکە بار دکەت...'
        }));

        const docsArray = backupObj.data[colName];
        if (!Array.isArray(docsArray)) continue;

        let successCount = 0;
        let failCount = 0;

        for (const docObj of docsArray) {
          const { id, ...docData } = docObj;
          if (!id) continue;

          try {
            await setDoc(doc(db, colName, id), docData);
            successCount++;
          } catch (docErr) {
            console.error(`Error restoring doc ${id} in ${colName}:`, docErr);
            failCount++;
          }
        }

        setImportProgress(prev => ({
          ...prev,
          [colName]: `ب سەرکەفت پشتیوانیکرن: ${successCount} رەکۆرد ${failCount > 0 ? `, تێکچوون: ${failCount}` : ''}`
        }));
      }

      setImportSuccess("پڕۆسەیا ڤەگەڕاندنا داتایان ب سەرکەفتیانە ئەنجام درا و تەڤایا داتایێن تاقیگەهێ نوو بوونەوە.");
      setImportFile(null);
      
      const fileInput = document.getElementById('backup-file-input') as HTMLInputElement;
      if (fileInput) fileInput.value = '';

    } catch (err: any) {
      console.error("Backup restoration error:", err);
      setImportError("تێکچوون د پڕۆسەیا ڤەگەڕاندنا داتایان دا: " + (err.message || String(err)));
    } finally {
      setImporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-[60vh] items-center justify-center space-y-4">
        <span className="h-10 w-10 border-4 border-primary border-t-transparent animate-spin rounded-full"></span>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">تکایە چاوەڕێبە... بارکرنا ڕێکخستنێن سیستەمى</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 px-2 pt-0 pb-6" dir="rtl">
      
      {/* Simple Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/60 dark:border-slate-800 pb-4 gap-4">
        <div className="space-y-1 text-right">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <Settings className="h-4.5 w-4.5" />
            </span>
            <h1 className="text-lg font-black text-slate-900 dark:text-white">ڕێکخستنێن سیستەمی</h1>
          </div>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">کۆنتڕۆڵکرنا پێوەرا، دراو، ناڤی و شێوازێن نڤێسینا ڕاپۆرتێن تاقیگەهێ</p>
        </div>
        
        {isAdmin && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={handleResetToDefault}
              variant="outline"
              className="rounded-xl h-[34px] px-3.5 text-xs font-bold border-slate-200/80 hover:bg-slate-50 text-slate-500 gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>ڤەگەڕاندن بۆ شێوازێ بنەڕەتی</span>
            </Button>
            <Button
              form="system-settings-form"
              type="submit"
              disabled={saving}
              className="bg-primary hover:bg-primary/95 text-white rounded-xl h-[34px] px-4 text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? (
                <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent animate-spin rounded-full" />
              ) : (
                <Save className="h-3 w-3" />
              )}
              <span>پاراستنا گۆهڕینان</span>
            </Button>
          </div>
        )}
      </div>

      {/* Warning if not Admin */}
      {!isAdmin && (
        <Card className="p-3.5 rounded-xl border border-amber-250/30 bg-amber-500/5 text-amber-600 dark:text-amber-400 text-xs font-bold flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-right font-black">تەنێ ل سەر شێوازی دیتنێ (View-Only Mode)</p>
            <p className="text-right font-normal text-slate-400 leading-relaxed text-[10px]">ئەکاونتا تە دەستهەڵاتا دەستکاریکردنا ڕێکخستنێن سیستەمى نینە. ل خوارێ تەنێ گۆڕانکاری و دۆخێن ئێستای سیستەمی نیشان دەدات.</p>
          </div>
        </Card>
      )}

      {/* Message Notifications */}
      {successMessage && (
        <Card className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 text-xs font-bold leading-relaxed flex items-center gap-2">
          <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>{successMessage}</span>
        </Card>
      )}
      {errorMessage && (
        <Card className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-600 dark:text-rose-400 text-xs font-bold leading-relaxed flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
          <span>{errorMessage}</span>
        </Card>
      )}

      <form id="system-settings-form" onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        
        {/* Right Column / First in RTL */}
        <div className="space-y-4">
          {/* SECTION 1: GENERAL LAB INFO */}
        <Card className="p-4 md:p-5 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-white dark:bg-slate-900 space-y-4 shadow-xs">
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary shrink-0" />
              <span>ڕێکخستنێن گشتی (زانیاریێن تاقیگەهێ)</span>
            </h3>
            <p className="text-[9px] text-slate-400 font-semibold mt-0.5">زانیاریێن گشتی یێ تاقیگەهێ دێ د سەرنەمایا تاقیکردنەوەکان دا دیار بن</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-right">
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="labName" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">ناڤێ تەواو یێ تاقیگەهێ</Label>
              <div className="relative">
                <Building2 className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  id="labName"
                  disabled={!isAdmin}
                  value={config.labName}
                  onChange={(e) => setConfig({ ...config, labName: e.target.value })}
                  className="pr-9 rounded-xl h-9 border-slate-200 dark:border-slate-800 text-xs font-bold bg-slate-50/25 dark:bg-slate-950/25"
                  placeholder="تاقیگەها زایین یا ئەندازیاری..."
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="phoneNumber" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">ژمارا مۆبایلێ تەلەفۆنێ تاقیگەهێ</Label>
              <div className="relative">
                <Phone className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  id="phoneNumber"
                  disabled={!isAdmin}
                  value={config.phoneNumber}
                  onChange={(e) => setConfig({ ...config, phoneNumber: e.target.value })}
                  className="pr-9 rounded-xl h-9 border-slate-200 dark:border-slate-800 text-xs font-mono bg-slate-50/25 dark:bg-slate-950/25 text-left"
                  dir="ltr"
                  placeholder="+964 750 ..."
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="emailAddress" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">ناونیشانی ئیمەیڵێ فەرمی</Label>
              <div className="relative">
                <Mail className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  id="emailAddress"
                  type="email"
                  disabled={!isAdmin}
                  value={config.emailAddress}
                  onChange={(e) => setConfig({ ...config, emailAddress: e.target.value })}
                  className="pr-9 rounded-xl h-9 border-slate-200 dark:border-slate-800 text-xs font-mono bg-slate-50/25 dark:bg-slate-950/25 text-left"
                  dir="ltr"
                  placeholder="info@example.com"
                />
              </div>
            </div>

            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="address" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">ناونیشان و جهێ تاقیگەهێ</Label>
              <div className="relative">
                <MapPin className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  id="address"
                  disabled={!isAdmin}
                  value={config.address}
                  onChange={(e) => setConfig({ ...config, address: e.target.value })}
                  className="pr-9 rounded-xl h-9 border-slate-200 dark:border-slate-800 text-xs font-bold bg-slate-50/25 dark:bg-slate-950/25"
                  placeholder="زاخۆ، جادەیا سەرەکی..."
                />
              </div>
            </div>
          </div>
        </Card>

        {/* SECTION 5: BACKUP & RESTORE */}
        <Card className="p-4 md:p-5 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-white dark:bg-slate-900 space-y-4 shadow-xs text-right">
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-primary shrink-0" />
              <span>نسخەیا پشتیوانی و ڤەگەڕاندن (Backup & Restore)</span>
            </h3>
            <p className="text-[9px] text-slate-400 font-semibold mt-0.5">داگرتن و ڤەگێڕانا هەمی داتایێن سیستەمی ب فایلا JSON</p>
          </div>

          <div className="space-y-4">
            {/* Export Section */}
            <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400">Export Database</span>
                <span className="text-xs font-black text-slate-800 dark:text-slate-200">دەرکرنا کۆپییا پشتیوانیێ</span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                هەمی داتایێن تاقیگەهێ (پشکنین، حسابات، کۆمپانیا، لق، و ڕێکخستنان) وەکو یەک فایلا JSON دادەگریت بۆ پاراستنێ.
              </p>
              <Button
                type="button"
                onClick={handleExportBackup}
                disabled={exporting}
                className="w-full bg-primary hover:bg-primary/95 text-white rounded-xl h-[36px] px-4 text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                {exporting ? (
                  <>
                    <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent animate-spin rounded-full" />
                    <span>خەریکە فایل دهێتە دروستکرن...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>داگرتنا کۆپییا پشتیوانیێ (JSON)</span>
                  </>
                )}
              </Button>
            </div>

            {/* Import Section */}
            <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400">Restore Database</span>
                <span className="text-xs font-black text-slate-800 dark:text-slate-200">ڤەگەڕاندنا کۆپییا پشتیوانیێ</span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                فایلا پشتیوانیێ یا پێشتر داگرتی (JSON) هەلبژێرە بۆ سەروبەرکرن یان چاککرنەوەیا داتایێن سیستەمی.
              </p>
              
              <div className="space-y-2">
                <div className="relative">
                  <input
                    id="backup-file-input"
                    type="file"
                    accept=".json"
                    onChange={handleImportFileChange}
                    disabled={importing || !isAdmin}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    disabled={importing || !isAdmin}
                    onClick={() => document.getElementById('backup-file-input')?.click()}
                    variant="outline"
                    className="w-full border-dashed border-2 border-slate-200 hover:border-primary text-slate-600 hover:text-primary dark:border-slate-800 dark:hover:border-primary rounded-xl h-[44px] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="h-4 w-4 shrink-0" />
                    <span>{importFile ? importFile.name : "هەلبژاردنا فایلا پشتیوانیێ (.json)"}</span>
                  </Button>
                </div>

                {importFile && (
                  <div className="space-y-2 pt-1 animate-fade-in">
                    <div className="flex items-center justify-between text-[10px] bg-slate-100 dark:bg-slate-900 p-2 rounded-lg">
                      <span className="font-mono text-slate-500">{(importFile.size / 1024).toFixed(2)} KB</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">فایلا هەلبژارتی</span>
                    </div>

                    <Button
                      type="button"
                      onClick={handleRestoreBackup}
                      disabled={importing}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-[36px] px-4 text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {importing ? (
                        <>
                          <span className="h-3.5 w-3.5 border-2 border-white border-t-transparent animate-spin rounded-full" />
                          <span>خەریکە داتاکان ڤەدگەڕێنێت...</span>
                        </>
                      ) : (
                        <>
                          <Database className="h-4 w-4" />
                          <span>دەستپێکرنا ڤەگەڕاندنا داتایان</span>
                        </>
                      )}
                    </Button>
                  </div>
                )}

                {/* Progress Indicators */}
                {Object.keys(importProgress).length > 0 && (
                  <div className="mt-3 space-y-1.5 p-2.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-right max-h-[160px] overflow-y-auto scrollbar-thin">
                    <p className="text-[10px] font-black text-slate-700 dark:text-slate-300 mb-1">بارودۆخێ کارکرنێ (Restore Progress):</p>
                    {Object.entries(importProgress).map(([colName, status]) => (
                      <div key={colName} className="flex justify-between items-center text-[10px] border-b border-slate-200/50 dark:border-slate-800 pb-1">
                        <span className="text-slate-600 dark:text-slate-400 font-mono text-[9px]">{status}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{colName}</span>
                      </div>
                    ))}
                  </div>
                )}

                {importSuccess && (
                  <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 text-xs font-bold leading-relaxed flex items-start gap-2 text-right">
                    <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{importSuccess}</span>
                  </div>
                )}

                {importError && (
                  <div className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-600 dark:text-rose-400 text-xs font-bold leading-relaxed flex items-start gap-2 text-right">
                    <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                    <span>{importError}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>

        </div> {/* Close Right Column */}

        {/* Left Column / Second in RTL */}
        <div className="space-y-4">
          {/* SECTION 6: SYSTEM COLORS & THEME */}
          <Card className="p-4 md:p-5 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-white dark:bg-slate-900 shadow-xs text-right">
            <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary shrink-0" />
                <span>دیمەن و ڕەنگێن سیستەمی (System Theme & Colors)</span>
              </h3>
              <p className="text-[9px] text-slate-400 font-semibold mt-0.5">دیارکرنا رەنگێ فەرمی یێ سیستەمی بۆ گونجاندنێ دگەل لۆگۆ یان ناسنامەیا تاقیگەهێ</p>
            </div>

            <div className="space-y-3 mt-1.5">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400">ڕەنگێن لۆگۆ یێن ئامادەکراو (Lab Color Presets)</span>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((preset) => {
                    const isActive = (config.primaryColor || '#3b82f6').toLowerCase() === preset.value.toLowerCase();
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => setConfig({ ...config, primaryColor: preset.value })}
                        className={cn(
                          "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-all cursor-pointer",
                          isActive 
                            ? "border-primary bg-primary/10 text-primary scale-[1.02]"
                            : "border-slate-200/60 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-950/40 text-slate-600 dark:text-slate-400"
                        )}
                      >
                        <span 
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10 dark:border-white/10" 
                          style={{ backgroundColor: preset.value }}
                        />
                        <span>{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-xl border border-primary/10 bg-primary/5 text-primary text-[10px] leading-relaxed font-bold">
                تێبینی: هەر ڕەنگەکێ لێرە بهێتە هەلبژاردن، دێ ڕاستەوخۆ کار کەت ل سەر تەڤایا پشکنین، دوگمە، خشتە و پێکهاتێن سەرەکی یێن سیستەمی ل سەر هەمی ئامێران.
              </div>
            </div>
          </Card>

          {/* SECTION 4: WORKING HOURS */}
          <Card className="p-4 md:p-5 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-white dark:bg-slate-900 space-y-4 shadow-xs text-right">
            <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary shrink-0" />
                <span>دەمژمێرێن کارکرنێ (Working Hours Lock)</span>
              </h3>
              <p className="text-[9px] text-slate-400 font-semibold mt-0.5">دیارکرنا دەمێن دەواما فەرمی بۆ کارپێکردنا سیستەمی</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1 text-right">
                <Label htmlFor="workingHoursStart" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">ژ کاتژمێر (Start Time)</Label>
                <div className="relative">
                  <Clock className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    id="workingHoursStart"
                    type="time"
                    disabled={!isAdmin}
                    value={config.workingHoursStart}
                    onChange={(e) => setConfig({ ...config, workingHoursStart: e.target.value })}
                    className="pr-9 rounded-xl h-9 border-slate-200 dark:border-slate-800 text-xs font-mono bg-slate-50/25 dark:bg-slate-950/25 text-left"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-1 text-right">
                <Label htmlFor="workingHoursEnd" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">بۆ کاتژمێر (End Time)</Label>
                <div className="relative">
                  <Clock className="absolute right-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    id="workingHoursEnd"
                    type="time"
                    disabled={!isAdmin}
                    value={config.workingHoursEnd}
                    onChange={(e) => setConfig({ ...config, workingHoursEnd: e.target.value })}
                    className="pr-9 rounded-xl h-9 border-slate-200 dark:border-slate-800 text-xs font-mono bg-slate-50/25 dark:bg-slate-950/25 text-left"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>
            
            <div className="p-3 rounded-xl border border-rose-500/10 bg-rose-500/5 text-rose-500 text-[10px] leading-relaxed font-bold">
              پشتی ب داوی هاتنا دەمژمێرێن کارکرنێ، سیستەم دێ هێتە ڕاوەستاندن و قوفلکرن بۆ هەمی بەکارهێنەرێن ئاسایی. تەنێ ڕێڤەبەرێن گشتی دشێن دەرباز ببن.
            </div>
          </Card>

          {/* SECTION 3: REPORTS CONFIG */}
        <Card className="p-4 md:p-5 rounded-xl border border-slate-200/50 dark:border-slate-800/80 bg-white dark:bg-slate-900 space-y-4 shadow-xs">
          <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <span>دەقێن هەمیشەیی یێن ڕاپۆرتا</span>
            </h3>
            <p className="text-[9px] text-slate-400 font-semibold mt-0.5">دەقێ بن خشتان و پسولەیێن تێستا کو ل خوارێ د لاپەڕانێ چاپکراو دا دیار دبن</p>
          </div>

          <div className="grid grid-cols-1 gap-4 text-right">
            <div className="space-y-1">
              <Label htmlFor="reportFooterKurdish" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">دەقێ بن لاپەڕەی ب کوردی</Label>
              <textarea
                id="reportFooterKurdish"
                disabled={!isAdmin}
                rows={2}
                value={config.reportFooterKurdish}
                onChange={(e) => setConfig({ ...config, reportFooterKurdish: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold bg-slate-50/25 dark:bg-slate-950/25 leading-relaxed outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-all resize-none"
                placeholder="تێکستێ خوارا لاپەرێ لێرە بنڤێسه..."
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="reportFooterEnglish" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">دەقێ بن لاپەڕەی ب ئینگلیزی</Label>
              <textarea
                id="reportFooterEnglish"
                disabled={!isAdmin}
                rows={2}
                value={config.reportFooterEnglish}
                onChange={(e) => setConfig({ ...config, reportFooterEnglish: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold bg-slate-50/25 dark:bg-slate-950/25 leading-relaxed text-left outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-all resize-none"
                dir="ltr"
                placeholder="Write report footer translation in English..."
              />
            </div>

            <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-850 bg-slate-50/40 dark:bg-slate-950/20 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] font-black text-slate-800 dark:text-slate-200">
                <Globe2 className="h-3 w-3 text-primary" />
                <span>دەربارەی بەڵگەنامەی فەرمی</span>
              </div>
              <p className="text-[9px] text-slate-400 font-bold leading-relaxed">دەقێن خوارێ دێ هێنە گواستنەوە دگەل پشکنینێن جۆراوجۆر یێن سەرەکی (كۆنکریت، قیڕ، خاک ل تاقیگەها زاخۆ)</p>
            </div>
          </div>
        </Card>

        </div> {/* Close Left Column */}
      </form>

    </div>
  );
}
