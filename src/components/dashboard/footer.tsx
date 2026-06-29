import * as React from 'react';
import { FlaskConical, ShieldCheck, Globe, Sparkles, Server } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DashboardFooterProps {
  isCompact?: boolean;
  className?: string;
}

export function DashboardFooter({ isCompact = false, className }: DashboardFooterProps) {
  const currentYear = new Date().getFullYear();

  if (isCompact) {
    return (
      <footer className={cn(
        "relative rounded-3xl border border-slate-200/60 dark:border-slate-800/80 bg-gradient-to-b from-white/90 to-slate-50/90 dark:from-slate-900/90 dark:to-slate-950/90 backdrop-blur-xl px-6 py-4 mt-auto shadow-md hover:shadow-lg transition-all duration-300 w-full mb-0 overflow-hidden group/footer",
        className
      )}>
        {/* Decorative lighting background glow */}
        <div className="absolute top-0 right-1/4 left-1/4 h-[1px] bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent dark:via-indigo-400/20" />
        <div className="absolute -bottom-12 -left-12 w-24 h-24 bg-indigo-500/5 dark:bg-indigo-400/5 blur-xl rounded-full pointer-events-none group-hover/footer:scale-125 transition-transform duration-500" />
        <div className="absolute -top-12 -right-12 w-24 h-24 bg-emerald-500/5 dark:bg-emerald-400/5 blur-xl rounded-full pointer-events-none group-hover/footer:scale-125 transition-transform duration-500" />

        <div className="flex flex-col md:flex-row-reverse justify-between items-center gap-5 w-full">
          {/* Institution Brand Alignment Right (RTL context) */}
          <div className="flex items-center gap-3.5 flex-row-reverse text-right">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-indigo-50 to-indigo-100/60 dark:from-indigo-950/60 dark:to-indigo-900/30 text-indigo-600 dark:text-indigo-400 shrink-0 border border-indigo-100/50 dark:border-indigo-900/40 shadow-sm group-hover/footer:rotate-3 transition-transform duration-300">
              <FlaskConical className="h-4.5 w-4.5 stroke-[2.2]" />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-slate-800 dark:text-slate-100 text-[13px] leading-tight tracking-tight">
                ڕێڤەبەریا تاقیگەها بیناسازی یا زاخۆ
              </span>
              <span className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500 font-sans uppercase tracking-wider mt-0.5 flex items-center gap-1.5 flex-row-reverse justify-end">
                <span>Civil Engineering Lab • Zakho</span>
                <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                <span className="text-indigo-550 dark:text-indigo-400 font-black">LIMS v2.5.0</span>
              </span>
            </div>
          </div>

          {/* Controls / Metadata & Live Status Left */}
          <div className="flex flex-wrap items-center justify-center gap-3.5 text-xs">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/5 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400 font-black border border-emerald-500/10 dark:border-emerald-400/20 text-[10.5px] shadow-sm hover:scale-[1.02] transition-transform">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
              </span>
              سیستەمێ دیجیتالی چالاکە
            </span>
            
            <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-800 hidden sm:block" />
            
            <span className="font-extrabold text-slate-400 dark:text-slate-500 text-[11px] font-sans tracking-wide">
              © {currentYear} ZAKHO LAB
            </span>

            <span className="inline-flex items-center gap-1 text-[9.5px] font-mono bg-indigo-500/5 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full border border-indigo-100/30 dark:border-indigo-900/40 font-black leading-none uppercase">
              <Sparkles className="h-3 w-3 text-indigo-550 dark:text-indigo-400" />
              DIGITAL SYSTEM
            </span>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className={cn(
      "relative border-t border-slate-150 dark:border-slate-800/80 bg-gradient-to-b from-white to-slate-50/50 dark:from-slate-900 dark:to-slate-950/40 py-8 px-6 md:px-8 transition-all duration-300 w-full mb-0 overflow-hidden group/footer",
      className
    )}>
      {/* Visual lighting background glow element */}
      <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-indigo-500/25 to-transparent dark:via-indigo-400/15" />
      <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-96 h-20 bg-indigo-500/5 dark:bg-indigo-400/5 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute -bottom-16 right-10 w-48 h-48 bg-emerald-500/5 dark:bg-emerald-400/5 blur-3xl rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row-reverse items-center justify-between gap-8 relative z-10 w-full">
        
        {/* Right Station (Institution Brand) */}
        <div className="flex items-center gap-4 text-right w-full lg:w-auto justify-center lg:justify-start flex-row-reverse">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-50 to-indigo-100/50 dark:from-indigo-950/50 dark:to-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-900/40 shadow-sm shrink-0 group-hover/footer:scale-105 transition-transform">
            <FlaskConical className="h-5.5 w-5.5 stroke-[2]" />
          </div>
          <div className="space-y-0.5">
            <h4 className="text-[14.5px] font-black text-slate-800 dark:text-slate-50 tracking-tight leading-snug">
              ڕێڤەبەریا تاقیگەها بیناسازی یا زاخۆ
            </h4>
            <div className="flex items-center gap-2 flex-row-reverse justify-start font-sans">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                Directorate of Civil Engineering Lab
              </span>
              <span className="h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                ZAKHO
              </span>
            </div>
          </div>
        </div>

        {/* Center Station (System Badges / Accredited Status) */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/5 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-black border border-emerald-500/10 dark:border-emerald-400/20 shadow-sm transition-all hover:bg-emerald-500/10 dark:hover:bg-emerald-400/20">
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
            </span>
            سیستەم چالاکە
          </span>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 text-[11px] font-black border border-slate-150 dark:border-slate-800/60 shadow-sm transition-all hover:bg-slate-100 dark:hover:bg-slate-850">
            <Globe className="h-3.5 w-3.5 text-slate-450 dark:text-slate-500" />
            حکومەتا هەرێما کوردستانێ
          </span>
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/5 dark:bg-indigo-400/10 text-indigo-650 dark:text-indigo-455 text-[11px] font-black border border-indigo-500/10 dark:border-indigo-400/20 shadow-sm transition-all hover:bg-indigo-500/10 dark:hover:bg-indigo-400/25">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
            <span>باوەرپێکری ISO/IEC</span>
          </span>
        </div>

        {/* Left Station (Meta and Copyrignting) */}
        <div className="flex flex-col items-center lg:items-start justify-center text-center lg:text-left gap-2 w-full lg:w-auto">
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 text-[12px] font-bold text-slate-500 dark:text-slate-400 flex-row-reverse lg:flex-row">
            <span>© {currentYear}</span>
            <span className="font-black text-slate-800 dark:text-slate-100 tracking-wider font-sans">ZAKHO LAB</span>
            <span className="text-slate-200 dark:text-slate-800 font-normal">·</span>
            <span className="font-extrabold text-slate-500 dark:text-slate-400">هەمی ماف پاراستینە</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono bg-indigo-500/5 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full font-black border border-indigo-500/10 dark:border-indigo-400/20 leading-none">
              <Server className="h-3 w-3 text-indigo-550 dark:text-indigo-400" />
              LIMS v2.5.0
            </span>
          </div>
          <p className="text-[10.5px] font-semibold text-slate-400 dark:text-slate-500 max-w-sm lg:max-w-none text-center lg:text-left leading-relaxed mt-0.5">
            سیستەمێ فەرمی یێ چاڤدێری و رێڤەبرنا کارێن تاقیگەهێ د دڵنیایی کوالیتی دابەرهەمهاتیە
          </p>
        </div>

      </div>
    </footer>
  );
}
