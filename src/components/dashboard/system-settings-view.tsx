import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Card } from "../../../components/ui/card";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from 'motion/react';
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
  RotateCcw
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
};

export function SystemSettingsView({ currentUserProfile }: { currentUserProfile: any }) {
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'general' | 'finance' | 'reports' | 'advanced'>('general');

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

  if (loading) {
    return (
      <div className="flex flex-col h-[60vh] items-center justify-center space-y-4">
        <span className="h-10 w-10 border-4 border-primary border-t-transparent animate-spin rounded-full"></span>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">تکایە چاوەڕێبە... بارکرنا ڕێکخستنێن سیستەمى</p>
      </div>
    );
  }

  const subTabs = [
    { id: 'general', label: 'ڕێکخستنێن گشتی', icon: <Building2 className="h-4 w-4" /> },
    { id: 'finance', label: 'دارایی و دراو', icon: <Coins className="h-4 w-4" /> },
    { id: 'reports', label: 'ڕاپۆرتێن تاقیگەهێ', icon: <FileText className="h-4 w-4" /> },
    { id: 'advanced', label: 'هۆردەکاریێن پێشکەفتی', icon: <Settings className="h-4 w-4" /> },
  ] as const;

  return (
    <div className="w-full max-w-full space-y-6 p-4 md:p-6" dir="rtl">
      
      {/* Simple Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/60 dark:border-slate-800 pb-5 gap-4">
        <div className="space-y-1.5 text-right">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-primary/10 text-primary">
              <Settings className="h-5 w-5" />
            </span>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">ڕێکخستنێن سیستەمی (System Settings)</h1>
          </div>
          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">کۆنتڕۆڵکرنا پێوەرا، دراو، ناڤی و شێوازێن نڤێسینا ڕاپۆرتێن تاقیگەهێ</p>
        </div>
        
        {isAdmin && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={handleResetToDefault}
              variant="outline"
              className="rounded-xl h-[38px] px-4 text-xs font-bold border-slate-200/80 hover:bg-slate-50 text-slate-500 gap-2 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ڤەگەڕاندن بۆ شێوازێ بنەڕەتی</span>
            </Button>
            <Button
              form="system-settings-form"
              type="submit"
              disabled={saving}
              className="bg-primary hover:bg-primary/95 text-white rounded-xl h-[38px] px-5 text-xs font-bold shadow-sm flex items-center gap-2 cursor-pointer"
            >
              {saving ? (
                <span className="h-4 w-4 border-2 border-white border-t-transparent animate-spin rounded-full" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>پاراستنا گۆهڕینان</span>
            </Button>
          </div>
        )}
      </div>

      {/* Warning if not Admin */}
      {!isAdmin && (
        <Card className="p-4 rounded-xl border border-amber-250/30 bg-amber-500/5 text-amber-600 dark:text-amber-400 text-xs font-bold flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-right font-black">تەنێ ل سەر شێوازی دیتنێ (View-Only Mode)</p>
            <p className="text-right font-normal text-slate-400 leading-relaxed">ئەکاونتا تە دەستهەڵاتا دەستکاریکردنا ڕێکخستنێن سیستەمى نینە. ل خوارێ تەنێ گۆڕانکاری و دۆخێن ئێستای سیستەمی نیشان دەدات.</p>
          </div>
        </Card>
      )}

      {/* Message Notifications */}
      {successMessage && (
        <Card className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 text-xs font-bold leading-relaxed flex items-center gap-2">
          <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>{successMessage}</span>
        </Card>
      )}
      {errorMessage && (
        <Card className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-600 dark:text-rose-400 text-xs font-bold leading-relaxed flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
          <span>{errorMessage}</span>
        </Card>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        
        {/* Sub Navigation Bar - Left / Right in RTL */}
        <div className="w-full lg:w-[240px] shrink-0">
          <div className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
            {subTabs.map((tab) => {
              const active = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveSubTab(tab.id)}
                  className={cn(
                    "flex items-center gap-2.5 px-4 py-3 rounded-xl text-xs font-bold transition-all relative cursor-pointer text-right whitespace-nowrap w-full justify-start",
                    active 
                      ? "bg-slate-100 dark:bg-slate-850/40 text-foreground" 
                      : "text-muted-foreground hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.div 
                      layoutId="activeSubTabIndicator" 
                      className="absolute right-0 top-1/4 bottom-1/4 w-1 bg-primary rounded-full"
                    />
                  )}
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Configurations Dynamic Canvas Panel */}
        <div className="flex-1">
          <form id="system-settings-form" onSubmit={handleSave}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSubTab}
                initial={{ opacity: 0, scale: 0.99, y: 3 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.99, y: -3 }}
                transition={{ duration: 0.15 }}
                className="space-y-6"
              >
                
                {/* 1. GENERAL TAB */}
                {activeSubTab === 'general' && (
                  <Card className="p-6 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-[#0c111c] space-y-6 shadow-xs">
                    <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">ڕێکخستنێن ناڤ، ناونیشان و پەیوەندیێ</h3>
                      <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">زانیاریێن گشتی یێ تاقیگەهێ دێ د سەرنەمایا تاقیکردنەوەکان دا دیار بن</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-right">
                      <div className="space-y-1.5 md:col-span-2">
                        <Label htmlFor="labName" className="text-xs font-bold text-slate-700 dark:text-slate-300">ناڤێ تەواو یێ تاقیگەهێ (Enterprise Name)</Label>
                        <div className="relative">
                          <Building2 className="absolute right-3.5 top-3 h-4 w-4 text-slate-400" />
                          <Input
                            id="labName"
                            disabled={!isAdmin}
                            value={config.labName}
                            onChange={(e) => setConfig({ ...config, labName: e.target.value })}
                            className="pr-10 rounded-xl h-10 border-slate-200 dark:border-slate-800 text-xs font-bold bg-slate-50/25 dark:bg-slate-950/25"
                            placeholder="تاقیگەها زایین یا ئەندازیاری..."
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="phoneNumber" className="text-xs font-bold text-slate-700 dark:text-slate-300">ل ژمارا مۆبایلێ تەلەفۆنێ تاقیگەهێ</Label>
                        <div className="relative">
                          <Phone className="absolute right-3.5 top-3 h-4 w-4 text-slate-400" />
                          <Input
                            id="phoneNumber"
                            disabled={!isAdmin}
                            value={config.phoneNumber}
                            onChange={(e) => setConfig({ ...config, phoneNumber: e.target.value })}
                            className="pr-10 rounded-xl h-10 border-slate-200 dark:border-slate-800 text-xs font-mono bg-slate-50/25 dark:bg-slate-950/25 text-left"
                            dir="ltr"
                            placeholder="+964 750 ..."
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="emailAddress" className="text-xs font-bold text-slate-700 dark:text-slate-300">ناونیشانی ئیمەیڵێ فەرمی</Label>
                        <div className="relative">
                          <Mail className="absolute right-3.5 top-3 h-4 w-4 text-slate-400" />
                          <Input
                            id="emailAddress"
                            type="email"
                            disabled={!isAdmin}
                            value={config.emailAddress}
                            onChange={(e) => setConfig({ ...config, emailAddress: e.target.value })}
                            className="pr-10 rounded-xl h-10 border-slate-200 dark:border-slate-800 text-xs font-mono bg-slate-50/25 dark:bg-slate-950/25 text-left"
                            dir="ltr"
                            placeholder="info@example.com"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 md:col-span-2">
                        <Label htmlFor="address" className="text-xs font-bold text-slate-700 dark:text-slate-300">ناونیشان و جهێ تاقیگەهێ (Physical Location)</Label>
                        <div className="relative">
                          <MapPin className="absolute right-3.5 top-3 h-4 w-4 text-slate-400" />
                          <Input
                            id="address"
                            disabled={!isAdmin}
                            value={config.address}
                            onChange={(e) => setConfig({ ...config, address: e.target.value })}
                            className="pr-10 rounded-xl h-10 border-slate-200 dark:border-slate-800 text-xs font-bold bg-slate-50/25 dark:bg-slate-950/25"
                            placeholder="زاخۆ، جادەیا سەرەکی..."
                          />
                        </div>
                      </div>
                    </div>
                  </Card>
                )}

                {/* 2. FINANCE TAB */}
                {activeSubTab === 'finance' && (
                  <Card className="p-6 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-[#0c111c] space-y-6 shadow-xs">
                    <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">گونجاندنێن دراو و پێگەهێ دارایی</h3>
                      <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">هاسەنکارییا حسابات و نرخی ب دۆلار و دیناری عێراقی</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-right">
                      <div className="space-y-1.5">
                        <Label htmlFor="defaultCurrency" className="text-xs font-bold text-slate-700 dark:text-slate-300">دراوێ سەرەکی یێ سیستەمی (Default Currency)</Label>
                        <select
                          id="defaultCurrency"
                          disabled={!isAdmin}
                          value={config.defaultCurrency}
                          onChange={(e) => setConfig({ ...config, defaultCurrency: e.target.value as 'USD' | 'IQD' })}
                          className="w-full px-3 h-10 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold bg-slate-50/25 dark:bg-slate-950/25 text-right focus:outline-none"
                        >
                          <option value="IQD">دینارێ عێراقی (IQD)</option>
                          <option value="USD">دۆلارێ ئەمریکی ($ USD)</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="usdToIqdRate" className="text-xs font-bold text-slate-700 dark:text-slate-300">نرخێ گۆڕینەوا تیکڕای دۆلار ب دینار (1 $ = ? IQD)</Label>
                        <div className="relative">
                          <Coins className="absolute right-3.5 top-3 h-4 w-4 text-slate-400" />
                          <Input
                            id="usdToIqdRate"
                            type="number"
                            disabled={!isAdmin}
                            value={config.usdToIqdRate}
                            onChange={(e) => setConfig({ ...config, usdToIqdRate: Number(e.target.value) })}
                            className="pr-10 rounded-xl h-10 border-slate-200 dark:border-slate-800 text-xs font-mono bg-slate-50/25 dark:bg-slate-950/25 text-left"
                            dir="ltr"
                          />
                        </div>
                        <p className="text-[10px] text-slate-400 font-bold mt-1">ئەم نرخە دێ هێتە بەکارهینان بۆ کۆنڤێرتکرنا پارەی د بەشێن بەڕێوەبردنێ دا.</p>
                      </div>
                    </div>
                  </Card>
                )}

                {/* 3. REPORTS TEMPLATES TAB */}
                {activeSubTab === 'reports' && (
                  <Card className="p-6 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-[#0c111c] space-y-6 shadow-xs">
                    <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">دیزاین و دەقێن هەمیشەیی یێن ڕاپۆرتا</h3>
                      <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">دەقێ بن خشتان و پسولەیێن تێستا کو ل خوارێ د لاپەڕانێ چاپکراو دا دیار دبن</p>
                    </div>

                    <div className="grid grid-cols-1 gap-5 text-right">
                      
                      <div className="space-y-1.5">
                        <Label htmlFor="reportFooterKurdish" className="text-xs font-bold text-slate-700 dark:text-slate-300">دەقێ بن لاپەڕەی ب کوردی (Kurdish Report Footer)</Label>
                        <textarea
                          id="reportFooterKurdish"
                          disabled={!isAdmin}
                          rows={3}
                          value={config.reportFooterKurdish}
                          onChange={(e) => setConfig({ ...config, reportFooterKurdish: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold bg-slate-50/25 dark:bg-slate-950/25 leading-relaxed outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-all resize-none"
                          placeholder="تێکستێ خوارا لاپەرێ لێرە بنڤێسه..."
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="reportFooterEnglish" className="text-xs font-bold text-slate-700 dark:text-slate-300">دەقێ بن لاپەڕەی ب ئینگلیزی (English Report Footer)</Label>
                        <textarea
                          id="reportFooterEnglish"
                          disabled={!isAdmin}
                          rows={3}
                          value={config.reportFooterEnglish}
                          onChange={(e) => setConfig({ ...config, reportFooterEnglish: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold bg-slate-50/25 dark:bg-slate-950/25 leading-relaxed text-left outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-all resize-none"
                          dir="ltr"
                          placeholder="Write report footer translation in English..."
                        />
                      </div>

                      <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 space-y-1">
                        <div className="flex items-center gap-1 text-[11px] font-black text-slate-800 dark:text-slate-200">
                          <Globe2 className="h-3.5 w-3.5 text-primary" />
                          <span>دەربارەی بەڵگەنامەی فەرمی</span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-bold leading-relaxed">دەقێن خوارێ دێ هێنە گواستنەوە دگەل پشکنینێن جۆراوجۆر یێن سەرەکی (كۆنکریت، قیڕ، خاک ل تاقیگەها زاخۆ)</p>
                      </div>

                    </div>
                  </Card>
                )}

                {/* 4. ADVANCED TAB */}
                {activeSubTab === 'advanced' && (
                  <Card className="p-6 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-[#0c111c] space-y-6 shadow-xs">
                    <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">ڕێکخستنێن کارگێریێن ناوەکی یێن سیستەمی</h3>
                      <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">کۆنتڕۆڵکرنا کاتژمێران، ئارشیفکردن و لۆگی چالاکییان</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-right">
                      
                      <div className="space-y-1.5Col">
                        <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">بریکارێ تۆمارکرنا لۆگێن سیستەمی (Audit Logs Service)</Label>
                        <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/30">
                          <div className="space-y-0.5">
                            <h4 className="text-[11px] font-black text-slate-900 dark:text-white">پیششاندانا لۆگا</h4>
                            <p className="text-[9px] text-slate-400 font-bold">لۆگێن هەمەجۆر د مێژوویا سیستەمی دا</p>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={!isAdmin}
                              checked={config.enableAuditLogs}
                              onChange={(e) => setConfig({ ...config, enableAuditLogs: e.target.checked })}
                              className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none dark:bg-slate-705 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                          </label>
                        </div>
                      </div>

                      <div className="space-y-1.5Col">
                        <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">پسۆلەی ڕاپۆرتا (Watermark Seal)</Label>
                        <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/30">
                          <div className="space-y-0.5">
                            <h4 className="text-[11px] font-black text-slate-900 dark:text-white">نیشانا پاراستنێ (Security Watermark)</h4>
                            <p className="text-[9px] text-slate-400 font-bold">پیششاندانی براندێ فەرمی د پسولەی چاپکراو دا</p>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={!isAdmin}
                              checked={config.enableReportWatermark}
                              onChange={(e) => setConfig({ ...config, enableReportWatermark: e.target.checked })}
                              className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none dark:bg-slate-705 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                          </label>
                        </div>
                      </div>

                      <div className="space-y-1.5 col-span-1 md:col-span-2">
                        <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">کات ژمێری بەرهەمهێنانا تاقیگەهێ (Working Lab Hours)</Label>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1 text-right">
                            <span className="text-[10px] text-slate-400 font-bold">ژ کاتژمێر (Start)</span>
                            <div className="relative">
                              <Clock className="absolute right-3.5 top-3 h-3.5 w-3.5 text-slate-400" />
                              <Input
                                type="time"
                                disabled={!isAdmin}
                                value={config.workingHoursStart}
                                onChange={(e) => setConfig({ ...config, workingHoursStart: e.target.value })}
                                className="pr-9 rounded-xl h-10 border-slate-200 dark:border-slate-800 text-xs font-mono text-left bg-slate-50/25 dark:bg-slate-950/25"
                                dir="ltr"
                              />
                            </div>
                          </div>
                          <div className="space-y-1 text-right">
                            <span className="text-[10px] text-slate-400 font-bold">بۆ کاتژمێر (End)</span>
                            <div className="relative">
                              <Clock className="absolute right-3.5 top-3 h-3.5 w-3.5 text-slate-400" />
                              <Input
                                type="time"
                                disabled={!isAdmin}
                                value={config.workingHoursEnd}
                                onChange={(e) => setConfig({ ...config, workingHoursEnd: e.target.value })}
                                className="pr-9 rounded-xl h-10 border-slate-200 dark:border-slate-800 text-xs font-mono text-left bg-slate-50/25 dark:bg-slate-950/25"
                                dir="ltr"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                    </div>
                  </Card>
                )}

              </motion.div>
            </AnimatePresence>
          </form>
        </div>

      </div>

    </div>
  );
}
