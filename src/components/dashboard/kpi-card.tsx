import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { cn } from "../../../lib/utils";

interface KPICardProps {
  title: string;
  value: string | number;
  iconName: keyof typeof LucideIcons;
  color?: 'blue' | 'green' | 'red' | 'orange' | 'purple' | 'amber' | 'emerald' | 'teal' | 'fuchsia' | 'indigo' | 'rose' | 'sky' | 'violet';
  trend?: string;
  unit?: string;
}

export function KPICard({ title, value, iconName, color = 'blue', trend, unit }: KPICardProps) {
  const Icon = LucideIcons[iconName] as LucideIcons.LucideIcon || LucideIcons.Activity;

  const colorConfig = {
    blue: {
      icon: "text-blue-500 bg-blue-500/10 border-blue-500/20 shadow-blue-500/5",
      accent: "bg-blue-500",
      glow: "glow-blue",
      hover: "group-hover:border-blue-500/30"
    },
    green: {
      icon: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-500/5",
      accent: "bg-emerald-500",
      glow: "glow-emerald",
      hover: "group-hover:border-emerald-500/30"
    },
    emerald: {
      icon: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-500/5",
      accent: "bg-emerald-500",
      glow: "glow-emerald",
      hover: "group-hover:border-emerald-500/30"
    },
    red: {
      icon: "text-rose-500 bg-rose-500/10 border-rose-500/20 shadow-rose-500/5",
      accent: "bg-rose-500",
      glow: "glow-rose",
      hover: "group-hover:border-rose-500/30"
    },
    rose: {
      icon: "text-rose-500 bg-rose-500/10 border-rose-500/20 shadow-rose-500/5",
      accent: "bg-rose-500",
      glow: "glow-rose",
      hover: "group-hover:border-rose-500/30"
    },
    orange: {
      icon: "text-orange-500 bg-orange-500/10 border-orange-500/20 shadow-orange-500/5",
      accent: "bg-orange-500",
      glow: "glow-orange",
      hover: "group-hover:border-orange-500/30"
    },
    amber: {
      icon: "text-amber-500 bg-amber-500/10 border-amber-500/20 shadow-amber-500/5",
      accent: "bg-amber-500",
      glow: "glow-amber",
      hover: "group-hover:border-amber-500/30"
    },
    purple: {
      icon: "text-purple-500 bg-purple-500/10 border-purple-500/20 shadow-purple-500/5",
      accent: "bg-purple-500",
      glow: "glow-purple",
      hover: "group-hover:border-purple-500/30"
    },
    teal: {
      icon: "text-teal-500 bg-teal-500/10 border-teal-500/20 shadow-teal-500/5",
      accent: "bg-teal-500",
      glow: "glow-teal",
      hover: "group-hover:border-teal-500/30"
    },
    fuchsia: {
      icon: "text-fuchsia-500 bg-fuchsia-500/10 border-fuchsia-500/20 shadow-fuchsia-500/5",
      accent: "bg-fuchsia-500",
      glow: "glow-fuchsia",
      hover: "group-hover:border-fuchsia-500/30"
    },
    indigo: {
      icon: "text-indigo-500 bg-indigo-500/10 border-indigo-500/20 shadow-indigo-500/5",
      accent: "bg-indigo-500",
      glow: "glow-indigo",
      hover: "group-hover:border-indigo-500/30"
    },
    sky: {
      icon: "text-sky-500 bg-sky-500/10 border-sky-500/20 shadow-sky-500/5",
      accent: "bg-sky-500",
      glow: "glow-sky",
      hover: "group-hover:border-sky-500/30"
    },
    violet: {
      icon: "text-violet-500 bg-violet-500/10 border-violet-500/20 shadow-violet-500/5",
      accent: "bg-violet-500",
      glow: "glow-violet",
      hover: "group-hover:border-violet-500/30"
    },
  };

  const config = colorConfig[color] || colorConfig.blue;

  return (
    <div className={cn(
      "bg-card rounded-2xl p-4 border border-border/50 shadow-sm transition-all duration-300 hover:shadow-md flex flex-col justify-between h-full group relative overflow-hidden",
      config.hover
    )}>
      <div className="flex items-center justify-between relative z-10">
        <div className={cn(
          "h-10 w-10 rounded-xl flex items-center justify-center transition-all duration-300 border shadow-sm group-hover:scale-105",
          config.icon
        )}>
          <Icon className="h-5 w-5 transition-transform duration-300 stroke-[1.5]" />
        </div>
        {trend && (
          <div className={cn(
            "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase flex items-center gap-1 border shadow-sm transition-all duration-300",
            trend.startsWith('+') 
              ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" 
              : "bg-rose-500/10 text-rose-600 border-rose-500/20"
          )}>
            {trend.startsWith('+') ? <ArrowUpRight className="h-3 w-3 stroke-[2.5]" /> : <ArrowDownRight className="h-3 w-3 stroke-[2.5]" />}
            {trend}
          </div>
        )}
      </div>
      
      <div className="space-y-0.5 text-right mt-4 relative z-10">
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider opacity-60">
          {title}
        </p>
        <div className="flex flex-col items-end justify-end">
           <div className="flex items-baseline gap-1.5">
            <p className="text-xl font-bold tracking-tight text-foreground tabular-nums">
              {value}
            </p>
            {unit && <span className="text-[9px] font-medium text-muted-foreground/40 uppercase tracking-wide">{unit}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
