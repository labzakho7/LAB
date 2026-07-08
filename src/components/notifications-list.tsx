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
  const [filter, setFilter] = React.useState<'all' | 'success' | 'warning' | 'error'>('all');

  const filteredNotifications = React.useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter(n => n.type === filter);
  }, [notifications, filter]);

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

        {/* Premium Notification Filtering tabs */}
        <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-slate-900/40 border-b border-border flex items-center justify-start gap-1.5 overflow-x-auto no-scrollbar shrink-0" dir="rtl">
          {[
            { id: 'all', label: 'هەمی', count: notifications.length },
            { id: 'success', label: 'سەرکەفتی', count: notifications.filter(n => n.type === 'success').length },
            { id: 'warning', label: 'گەهدارکرن', count: notifications.filter(n => n.type === 'warning').length },
            { id: 'error', label: 'خەلەتی', count: notifications.filter(n => n.type === 'error').length },
          ].map((item) => {
            const isActive = filter === item.id;
            return (
              <button
                key={item.id}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setFilter(item.id as any);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-[10px] font-black border transition-all duration-200 cursor-pointer flex items-center gap-1.5 select-none shrink-0",
                  isActive
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-white dark:bg-slate-900 text-muted-foreground border-border/50 hover:bg-slate-50 dark:hover:bg-slate-850 hover:text-foreground"
                )}
              >
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span className={cn(
                    "text-[8.5px] font-black px-1.5 py-0.2 rounded-md",
                    isActive ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                  )}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        
        <div className="max-h-[480px] overflow-y-auto modern-scrollbar p-3 space-y-2 bg-background/20">
          {filteredNotifications.length === 0 ? (
            <div className="p-16 text-center space-y-4">
              <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mx-auto opacity-40">
                <Bell className="h-8 w-8 text-muted-foreground" />
              </div>
              <div className="space-y-1 text-center">
                <p className="text-sm font-bold text-foreground">چ ئاگەهدارکرن نینن</p>
                <p className="text-[11px] text-muted-foreground">چ ئاگەهدارکرنێن ئەڤی جۆری نەهاتنە دیتن</p>
              </div>
            </div>
          ) : (
            filteredNotifications.map((n) => (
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
