import * as React from 'react';
import { FlaskConical, ShieldCheck, Globe, Sparkles } from 'lucide-react';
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
        "relative rounded-2xl border border-slate-100 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/40 backdrop-blur-sm px-6 py-4 mt-auto w-full mb-2",
        className
      )}>
        <div className="flex flex-col sm:flex-row-reverse justify-between items-center gap-4 w-full">
          {/* Institution Brand */}
          <div className="flex items-center gap-2.5 flex-row-reverse text-right">
            <div className="p-1.5 rounded-lg bg-primary/5 text-primary shrink-0 border border-primary/10">
              <FlaskConical className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-slate-800 dark:text-slate-200 text-xs">
                ڕێڤەبەریا تاقیگەها بیناسازی یا زاخۆ
              </span>
              <span className="text-[9px] text-slate-400 dark:text-slate-500 font-sans tracking-wide mt-0.5">
                Civil Engineering Lab • Zakho
              </span>
            </div>
          </div>

          {/* Copyright and status */}
          <div className="flex items-center gap-3 text-xs text-slate-400 dark:text-slate-500">
            <span className="font-bold text-[10px] font-sans">
              © {currentYear} ZAKHO LAB
            </span>
            <div className="h-3 w-[1px] bg-slate-200 dark:bg-slate-800" />
            <span className="inline-flex items-center gap-1 text-[9px] font-mono bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/10 font-bold">
              سیستەم چالاکە
            </span>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className={cn(
      "relative rounded-2xl border border-slate-100 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/40 backdrop-blur-sm py-5 px-6 transition-all duration-300 w-full mb-2",
      className
    )}>
      <div className="flex flex-col md:flex-row-reverse items-center justify-between gap-4 w-full">
        
        {/* Right Station */}
        <div className="flex items-center gap-2.5 text-right flex-row-reverse">
          <div className="h-8 w-8 rounded-lg bg-primary/5 flex items-center justify-center text-primary border border-primary/10 shrink-0">
            <FlaskConical className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
              ڕێڤەبەریا تاقیگەها بیناسازی یا زاخۆ
            </h4>
            <p className="text-[9px] text-slate-400 dark:text-slate-500 font-sans mt-0.5">
              Directorate of Civil Engineering Lab · Zakho
            </p>
          </div>
        </div>

        {/* Center/Left Station */}
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-3.5 text-xs">
          <span className="font-bold text-slate-400 dark:text-slate-500 font-sans">
            © {currentYear} ZAKHO LAB
          </span>
          <div className="h-3.5 w-[1px] bg-slate-200 dark:bg-slate-800 hidden md:block" />
          <span className="inline-flex items-center gap-1 text-[9px] font-mono bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-500/10 font-bold">
            سیستەم چالاکە
          </span>
          <span className="inline-flex items-center gap-1 text-[9px] bg-primary/5 text-primary px-2.5 py-0.5 rounded-full border border-primary/10 font-bold">
            <ShieldCheck className="h-3 w-3" />
            باوەرپێکری
          </span>
        </div>

      </div>
    </footer>
  );
}
