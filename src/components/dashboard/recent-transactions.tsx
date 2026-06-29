import * as React from 'react';
import { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { Activity } from 'lucide-react';
import { cn, isZakhoBranch } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../components/ui/table";

interface Transaction {
  id: string;
  labCode: string;
  projectName: string;
  totalPrice?: number;
  status: string;
  createdAt: any;
  branchCode?: string;
  receivedDate?: string;
}

export function RecentTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [payments, setPayments] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'samples'), orderBy('createdAt', 'desc'), limit(10));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Transaction[];
      setTransactions(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'samples');
    });

    const unsubPayments = onSnapshot(collection(db, 'payments'), (snapshot) => {
      const payMap: Record<string, boolean> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.labCode) payMap[data.labCode] = data.status === 'paid';
      });
      setPayments(payMap);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments');
      setLoading(false);
    });

    return () => { unsubscribe(); unsubPayments(); };
  }, []);

  return (
    <div className="bg-card rounded-2xl overflow-hidden shadow-sm border border-border">
      <div className="p-6 flex items-center justify-between border-b border-border bg-muted/30">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-sm border border-primary/20">
            <Activity className="h-5 w-5" />
          </div>
          <div className="text-right">
            <h3 className="text-lg font-bold text-foreground">دوماهیک نمونە</h3>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-60">نوێترین چالاکیێن تاقیگەهێ</p>
          </div>
        </div>
      </div>
      
      <div className="overflow-x-auto no-scrollbar">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent border-b border-border h-12">
              <TableHead className="text-right pr-6 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">کۆد</TableHead>
              <TableHead className="text-right px-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">پڕۆژە</TableHead>
              <TableHead className="text-center w-[120px] text-[10px] font-bold uppercase tracking-wider text-muted-foreground">بارودۆخ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={3} className="py-20 text-center text-muted-foreground font-medium text-sm animate-pulse">
                  لێگەڕیان ل داتایان...
                </TableCell>
              </TableRow>
            ) : transactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="py-20 text-center text-muted-foreground font-medium text-sm italic">چ چالاکی نە هاتینە دیتن</TableCell>
              </TableRow>
            ) : (
              transactions.map((tx) => (
                <TableRow key={tx.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors last:border-0 h-14">
                  <TableCell className="pr-6 text-[11px] font-bold font-mono text-primary">
                    {isZakhoBranch(tx.branchCode) 
                      ? `${tx.labCode} - ZA - ${tx.receivedDate?.split('-')[0] || '---'}` 
                      : `${tx.labCode} - ${tx.branchCode || '---'} - ${tx.receivedDate?.split('-')[0] || '---'}`
                    }
                  </TableCell>
                  <TableCell className="px-4 font-bold text-xs text-foreground truncate max-w-[180px]">
                    {tx.projectName}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex justify-center">
                      {(() => {
                        const isPaid = payments[tx.labCode];
                        return (
                          <span className={cn(
                            "text-[9px] font-bold px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1.5",
                            tx.status === 'completed' 
                              ? (isPaid ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-rose-500/10 text-rose-600 border-rose-500/20")
                              : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                          )}>
                            <div className={cn("h-1 w-1 rounded-full", (tx.status === 'completed' && isPaid) ? "bg-emerald-500" : (tx.status === 'completed' && !isPaid) ? "bg-rose-500" : "bg-amber-500")} />
                            {tx.status === 'completed' ? (isPaid ? 'ئەرشیف' : 'ژمێریار') : 'یا ل ژێر کار'}
                          </span>
                        );
                      })()}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
