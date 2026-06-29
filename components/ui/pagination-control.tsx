import * as React from 'react';
import { Button } from "./button";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

interface PaginationControlProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function PaginationControl({ currentPage, totalPages, onPageChange }: PaginationControlProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-4 py-6 w-full">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-xl dark:border-slate-800 dark:hover:bg-slate-800 border-border/60 shadow-sm"
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-xl dark:border-slate-800 dark:hover:bg-slate-800 border-border/60 shadow-sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex items-center gap-2 px-3 h-9 rounded-xl bg-muted/30 border border-border/40 text-[11px] font-black text-slate-600 dark:text-slate-400">
          <span className="tabular-nums">{currentPage}</span>
          <span className="text-muted-foreground/40 font-bold">ژ</span>
          <span className="tabular-nums">{totalPages}</span>
        </div>

        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-xl dark:border-slate-800 dark:hover:bg-slate-800 border-border/60 shadow-sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-xl dark:border-slate-800 dark:hover:bg-slate-800 border-border/60 shadow-sm"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage === totalPages}
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
