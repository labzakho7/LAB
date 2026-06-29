import * as React from 'react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuTrigger 
} from "../../components/ui/dropdown-menu";
import { Bell, CheckCircle2, AlertCircle, Info, Clock } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { ckb } from 'date-fns/locale';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'info' | 'error';
  createdAt: any;
  readBy?: string[];
}

interface NotificationsListProps {
  notifications: Notification[];
  unreadCount: number;
  onMarkAsRead: () => void;
  muteLiveToasts: boolean;
  onToggleMuteLiveToasts: (value: boolean) => void;
}

export function NotificationsList({ 
  notifications, 
  unreadCount, 
  onMarkAsRead,
  muteLiveToasts,
  onToggleMuteLiveToasts
}: NotificationsListProps) {
  return (
    <DropdownMenu onOpenChange={(open) => open && onMarkAsRead()}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-xl w-10 h-10 bg-card hover:bg-muted border border-border shadow-sm transition-all duration-300 hover:scale-105 active:scale-95 group">
          <Bell className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-black text-primary-foreground ring-2 ring-background shadow-sm">
              {unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[420px] p-0 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl" align="end">
        <div className="p-5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="h-10 w-10 rounded-xl bg-muted border border-border flex items-center justify-center">
                <Bell className="h-5 w-5 text-primary" />
             </div>
             <div className="text-right">
               <h3 className="font-display font-bold text-sm text-foreground uppercase tracking-tight">ئاگەهدارکرن</h3>
               <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mt-0.5">دوماهیک چالاکیێن سیستەمی</p>
             </div>
          </div>
          {unreadCount > 0 && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onMarkAsRead}
              className="h-8 text-[11px] font-bold text-primary hover:bg-primary/5 rounded-lg border border-primary/10"
            >
              هەمی خواندن
            </Button>
          )}
        </div>

        {/* Real-time Toast Notifications control switch */}
        <div className="px-5 py-3 bg-muted/30 border-b border-border/60 flex items-center justify-between text-right gap-2 shrink-0">
          <div className="text-right">
            <p className="text-[11px] font-black text-foreground">ئیشعارێن گەرم ل سەر شاشێ</p>
            <p className="text-[9px] font-bold text-muted-foreground">ب فڕینی نیشان بدە کاتێ یەکێکی تر سەرچاوەیەک زیاد دەکات</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-primary uppercase tracking-wide">
              {muteLiveToasts ? 'بێدەنگکری' : 'چالاکە'}
            </span>
            <label className="relative inline-flex items-center cursor-pointer select-none">
              <input
                type="checkbox"
                checked={!muteLiveToasts}
                value=""
                onChange={(e) => onToggleMuteLiveToasts(!e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-8 h-4.5 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-3.5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>
        </div>
        
        <div className="max-h-[480px] overflow-y-auto modern-scrollbar p-3 space-y-2 bg-background/20">
          {notifications.length === 0 ? (
            <div className="p-16 text-center space-y-4">
              <div className="h-24 w-24 rounded-3xl bg-muted flex items-center justify-center mx-auto opacity-40">
                <Bell className="h-12 w-12 text-muted-foreground" />
              </div>
              <div className="space-y-1 text-right">
                <p className="text-sm font-bold text-foreground">چ ئاگەهدارکرن نینن</p>
                <p className="text-[11px] text-muted-foreground">هەمی تشت یێ ب رێکوپێکی یە</p>
              </div>
            </div>
          ) : (
            notifications.map((n) => (
              <div 
                key={n.id} 
                className={cn(
                  "p-4 rounded-xl border border-transparent transition-all duration-300 cursor-default group relative text-right flex gap-4 clinical-card",
                  !n.readBy?.includes('current-user') 
                    ? "bg-card border-border/50" 
                    : "bg-muted/30"
                )}
              >
                <div className={cn(
                  "mt-0.5 h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm border border-border transition-all duration-500",
                  n.type === 'success' ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" :
                  n.type === 'warning' ? "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400" :
                  n.type === 'error' ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400" :
                  "bg-primary/5 text-primary"
                )}>
                  {n.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> :
                   n.type === 'warning' ? <AlertCircle className="h-5 w-5" /> :
                   n.type === 'error' ? <AlertCircle className="h-5 w-5" /> :
                   <Info className="h-5 w-5" />}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-[13px] font-bold text-foreground group-hover:text-primary transition-colors truncate w-full">{n.title}</p>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed font-medium">{n.message}</p>
                  <div className="flex items-center justify-end gap-1.5 mt-3 text-[10px] text-muted-foreground/60 font-bold">
                    <span>
                      {n.createdAt ? formatDistanceToNow(n.createdAt.toDate(), { addSuffix: true, locale: ckb }) : 'نوکە'}
                    </span>
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                </div>

                {!n.readBy?.includes('current-user') && (
                  <div className="absolute right-2 top-2 w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                )}
              </div>
            ))
          )}
        </div>
        
        <div className="p-4 border-t border-border bg-muted/30">
          <Button variant="ghost" size="sm" className="w-full h-10 text-[11px] font-bold text-muted-foreground hover:text-primary hover:bg-card rounded-xl transition-all border border-transparent hover:border-border">
            بینینا هەمی چالاکیان
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
