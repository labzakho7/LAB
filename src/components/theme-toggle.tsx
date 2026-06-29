import * as React from 'react';
import { useTheme } from '../lib/theme-context';
import { Sun, Moon } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <Button
      variant="outline"
      onClick={toggleTheme}
      className={cn(
        "rounded-xl h-10 px-4 flex items-center gap-2.5 transition-all duration-300 border border-border/40 bg-card/30 backdrop-blur-md shadow-sm hover:border-primary/30 hover:bg-card/50 active:scale-95 group",
      )}
    >
      <div className="relative h-4 w-4">
        <Sun className={cn(
          "absolute inset-0 h-4 w-4 transition-all duration-500 transform text-amber-500 drop-shadow-sm",
          theme === 'dark' ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
        )} />
        <Moon className={cn(
          "absolute inset-0 h-4 w-4 transition-all duration-500 transform text-indigo-400 drop-shadow-sm",
          theme === 'light' ? "-rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
        )} />
      </div>
      <span className="text-[11px] font-bold text-foreground/80 group-hover:text-foreground transition-colors uppercase tracking-tight">
        {theme === 'light' ? 'شێوازێ تاری' : 'شێوازێ روناهی'}
      </span>
    </Button>
  );
}
