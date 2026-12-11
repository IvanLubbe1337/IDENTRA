import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Layers,
  ShieldAlert,
  X,
} from 'lucide-react';
import { Dialog } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

/* -------------------------------------------------------------------------- */
/* 1. usePaginatedSelection Hook                                              */
/*    Supports thousands of rows with O(1) page slicing + "Select all N       */
/*    matching across all pages" + individual exclusions!                     */
/* -------------------------------------------------------------------------- */

export interface PaginatedSelectionState<T> {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  pageItems: T[];
  setPage: (p: number) => void;
  setPageSize: (size: number) => void;

  // Selection state
  allFilteredSelected: boolean;
  selectedCount: number;
  isPageAllSelected: boolean;
  isPageSomeSelected: boolean;
  isSelected: (id: string) => boolean;
  toggleOne: (id: string) => void;
  toggleCurrentPage: () => void;
  selectAllFiltered: () => void;
  clearSelection: () => void;
  getSelectedItems: () => T[];
  getSelectedIds: () => string[];
}

export function usePaginatedSelection<T>(
  items: T[],
  getId: (item: T) => string,
  options?: {
    initialPageSize?: number;
    resetKey?: string;
    isSelectable?: (item: T) => boolean;
  }
): PaginatedSelectionState<T> {
  const initialPageSize = options?.initialPageSize ?? 25;
  const resetKey = options?.resetKey ?? '';
  const isSelectable = options?.isSelectable;

  const [page, setPageRaw] = useState(1);
  const [pageSize, setPageSizeRaw] = useState(initialPageSize);
  const [allFilteredSelected, setAllFilteredSelected] = useState(false);
  const [explicitIds, setExplicitIds] = useState<Set<string>>(() => new Set());
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Reset to page 1 & clear selection when filters change
  useEffect(() => {
    setPageRaw(1);
    setAllFilteredSelected(false);
    setExplicitIds(new Set());
    setExcludedIds(new Set());
  }, [resetKey]);

  // Clamp page when item list shrinks (e.g. after bulk resolving pending items)
  useEffect(() => {
    if (page > totalPages) {
      setPageRaw(totalPages);
    }
  }, [page, totalPages]);

  const setPage = useCallback(
    (next: number) => {
      const clamped = Math.max(1, Math.min(totalPages, next));
      setPageRaw(clamped);
    },
    [totalPages]
  );

  const setPageSize = useCallback((size: number) => {
    setPageSizeRaw(size);
    setPageRaw(1);
  }, []);

  const safePage = Math.min(page, totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize;
  const endIndex = Math.min(totalItems, startIndex + pageSize);

  const pageItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  const selectableItems = useMemo(
    () => (isSelectable ? items.filter(isSelectable) : items),
    [items, isSelectable]
  );

  const selectableIdSet = useMemo(() => {
    const s = new Set<string>();
    for (const item of selectableItems) s.add(getId(item));
    return s;
  }, [selectableItems, getId]);

  const pageSelectableIds = useMemo(
    () =>
      pageItems
        .filter((it) => (isSelectable ? isSelectable(it) : true))
        .map(getId),
    [pageItems, isSelectable, getId]
  );

  const isSelected = useCallback(
    (id: string): boolean => {
      if (!selectableIdSet.has(id)) return false;
      if (allFilteredSelected) return !excludedIds.has(id);
      return explicitIds.has(id);
    },
    [selectableIdSet, allFilteredSelected, excludedIds, explicitIds]
  );

  const selectedCount = useMemo(() => {
    if (allFilteredSelected) {
      let excludedInScope = 0;
      excludedIds.forEach((id) => {
        if (selectableIdSet.has(id)) excludedInScope++;
      });
      return Math.max(0, selectableIdSet.size - excludedInScope);
    }
    let count = 0;
    explicitIds.forEach((id) => {
      if (selectableIdSet.has(id)) count++;
    });
    return count;
  }, [allFilteredSelected, excludedIds, explicitIds, selectableIdSet]);

  const isPageAllSelected =
    pageSelectableIds.length > 0 &&
    pageSelectableIds.every((id) => isSelected(id));

  const isPageSomeSelected =
    !isPageAllSelected && pageSelectableIds.some((id) => isSelected(id));

  const toggleOne = useCallback(
    (id: string) => {
      if (!selectableIdSet.has(id)) return;
      if (allFilteredSelected) {
        setExcludedIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      } else {
        setExplicitIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      }
    },
    [allFilteredSelected, selectableIdSet]
  );

  const toggleCurrentPage = useCallback(() => {
    if (pageSelectableIds.length === 0) return;
    if (isPageAllSelected) {
      if (allFilteredSelected) {
        setExcludedIds((prev) => {
          const next = new Set(prev);
          pageSelectableIds.forEach((id) => next.add(id));
          return next;
        });
      } else {
        setExplicitIds((prev) => {
          const next = new Set(prev);
          pageSelectableIds.forEach((id) => next.delete(id));
          return next;
        });
      }
    } else {
      if (allFilteredSelected) {
        setExcludedIds((prev) => {
          const next = new Set(prev);
          pageSelectableIds.forEach((id) => next.delete(id));
          return next;
        });
      } else {
        setExplicitIds((prev) => {
          const next = new Set(prev);
          pageSelectableIds.forEach((id) => next.add(id));
          return next;
        });
      }
    }
  }, [pageSelectableIds, isPageAllSelected, allFilteredSelected]);

  const selectAllFiltered = useCallback(() => {
    setAllFilteredSelected(true);
    setExcludedIds(new Set());
    setExplicitIds(new Set());
  }, []);

  const clearSelection = useCallback(() => {
    setAllFilteredSelected(false);
    setExcludedIds(new Set());
    setExplicitIds(new Set());
  }, []);

  const getSelectedItems = useCallback((): T[] => {
    if (allFilteredSelected) {
      return selectableItems.filter((item) => !excludedIds.has(getId(item)));
    }
    return selectableItems.filter((item) => explicitIds.has(getId(item)));
  }, [allFilteredSelected, selectableItems, excludedIds, explicitIds, getId]);

  const getSelectedIds = useCallback(
    (): string[] => getSelectedItems().map(getId),
    [getSelectedItems, getId]
  );

  return {
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    pageItems,
    setPage,
    setPageSize,
    allFilteredSelected,
    selectedCount,
    isPageAllSelected,
    isPageSomeSelected,
    isSelected,
    toggleOne,
    toggleCurrentPage,
    selectAllFiltered,
    clearSelection,
    getSelectedItems,
    getSelectedIds,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. PaginationBar — Enterprise Paging + Page Size + Jump to Page            */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE_OPTIONS = [15, 25, 50, 100] as const;

export function PaginationBar({
  page,
  totalPages,
  pageSize,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'items',
  compact = false,
}: {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (size: number) => void;
  itemLabel?: string;
  compact?: boolean;
}) {
  const [jumpInput, setJumpInput] = useState('');

  const pageNumbers = useMemo(() => {
    const pages: (number | 'ellipsis-left' | 'ellipsis-right')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (page > 3) pages.push('ellipsis-left');
    const winStart = Math.max(2, page - 1);
    const winEnd = Math.min(totalPages - 1, page + 1);
    for (let i = winStart; i <= winEnd; i++) pages.push(i);
    if (page < totalPages - 2) pages.push('ellipsis-right');
    pages.push(totalPages);
    return pages;
  }, [page, totalPages]);

  const handleJump = () => {
    const parsed = parseInt(jumpInput.trim(), 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= totalPages) {
      onPageChange(parsed);
      setJumpInput('');
    }
  };

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-[#F8FAFC] text-xs',
        compact ? 'px-4 py-2.5' : 'rounded-b-2xl px-5 py-3'
      )}
    >
      {/* Range summary + Page size */}
      <div className="flex flex-wrap items-center gap-3 text-slate-600">
        <span className="font-mono text-[11px] tabular-nums">
          {totalItems === 0 ? (
            <>Showing 0 {itemLabel}</>
          ) : (
            <>
              Showing{' '}
              <strong className="text-[#0F172A]">
                {(startIndex + 1).toLocaleString()}–{endIndex.toLocaleString()}
              </strong>{' '}
              of <strong className="text-[#0F172A]">{totalItems.toLocaleString()}</strong>{' '}
              {itemLabel}
            </>
          )}
        </span>

        <label className="inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
          <span>Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Navigation controls + Jump to page */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          title="First page"
          className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-[#0EA5E9] hover:text-[#0284C7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          title="Previous page"
          className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-[#0EA5E9] hover:text-[#0284C7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-1">
          {pageNumbers.map((entry) =>
            typeof entry === 'number' ? (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                className={cn(
                  'min-w-[28px] cursor-pointer rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors',
                  entry === page
                    ? 'border-[#0EA5E9] bg-[#0EA5E9] text-white shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#0EA5E9] hover:text-[#0284C7]'
                )}
              >
                {entry}
              </button>
            ) : (
              <span key={entry} className="px-1 font-mono text-[11px] text-slate-400">
                …
              </span>
            )
          )}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          title="Next page"
          className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-[#0EA5E9] hover:text-[#0284C7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          title="Last page"
          className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-[#0EA5E9] hover:text-[#0284C7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </button>

        {!compact && totalPages > 5 && (
          <div className="ml-1 flex items-center gap-1 border-l border-slate-200 pl-2">
            <span className="font-mono text-[10px] text-slate-400">Go:</span>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleJump();
              }}
              placeholder={String(page)}
              aria-label="Jump to page"
              className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleJump}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[10px] font-semibold text-slate-600 hover:border-[#0EA5E9] hover:text-[#0284C7]"
            >
              Jump
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. SelectAllAcrossPagesBanner ("Gmail / SailPoint" Multi-Page Selection)   */
/* -------------------------------------------------------------------------- */

export function SelectAllAcrossPagesBanner({
  pageSelectedCount,
  totalFilteredSelectable,
  totalPages,
  selectedCount,
  allFilteredSelected,
  isPageAllSelected,
  onSelectAllFiltered,
  onClearSelection,
  itemLabel = 'items',
}: {
  pageSelectedCount: number;
  totalFilteredSelectable: number;
  totalPages: number;
  selectedCount: number;
  allFilteredSelected: boolean;
  isPageAllSelected: boolean;
  onSelectAllFiltered: () => void;
  onClearSelection: () => void;
  itemLabel?: string;
}) {
  if (!allFilteredSelected && !(isPageAllSelected && totalFilteredSelectable > pageSelectedCount)) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 border-b border-sky-200 bg-sky-50/90 px-4 py-2 text-xs text-[#0369A1]">
      <Layers className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
      {allFilteredSelected ? (
        <>
          <span>
            All <strong className="font-mono">{selectedCount.toLocaleString()}</strong> matching{' '}
            {itemLabel} across <strong className="font-mono">{totalPages}</strong> pages are selected.
          </span>
          <button
            type="button"
            onClick={onClearSelection}
            className="cursor-pointer font-semibold text-[#0284C7] underline decoration-[#0EA5E9]/60 underline-offset-2 hover:text-[#0F172A]"
          >
            Clear selection
          </button>
        </>
      ) : (
        <>
          <span>
            All <strong className="font-mono">{pageSelectedCount}</strong> {itemLabel} on this page are selected.
          </span>
          <button
            type="button"
            onClick={onSelectAllFiltered}
            className="cursor-pointer rounded-full border border-sky-300 bg-white px-2.5 py-0.5 font-semibold text-[#0284C7] shadow-2xs hover:bg-sky-100"
          >
            Select all {totalFilteredSelectable.toLocaleString()} matching {itemLabel} across all {totalPages} pages
          </button>
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. BulkActionBar — High-Visibility Batch Operations Strip                  */
/* -------------------------------------------------------------------------- */

export function BulkActionBar({
  selectedCount,
  allFilteredSelected,
  totalPages,
  itemLabel = 'items',
  onClearSelection,
  children,
}: {
  selectedCount: number;
  allFilteredSelected: boolean;
  totalPages: number;
  itemLabel?: string;
  onClearSelection: () => void;
  children: ReactNode;
}) {
  if (selectedCount === 0) return null;

  return (
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0EA5E9]/50 bg-[#0F172A] px-4 py-3 text-xs text-white shadow-xl shadow-slate-900/20">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0EA5E9] px-2.5 py-1 font-mono text-[11px] font-bold text-white tabular-nums">
          {selectedCount.toLocaleString()} selected
        </span>
        <span className="text-slate-300">
          {allFilteredSelected
            ? `Across all ${totalPages} matching pages (${itemLabel})`
            : `${itemLabel} ready for bulk update`}
        </span>
        <button
          type="button"
          onClick={onClearSelection}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-500 hover:text-white"
        >
          <X className="h-3 w-3" />
          <span>Clear</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. BulkConfirmDialog — Audit Justification & High-Risk Safety Guardrail    */
/* -------------------------------------------------------------------------- */

export function BulkConfirmDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  actionLabel,
  actionTone = 'sky',
  affectedCount,
  impactBadges,
  highRiskWarning,
  skipHighRiskOption,
  reasonPresets,
  reason,
  onReasonChange,
  extraFields,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle: string;
  actionLabel: string;
  actionTone?: 'sky' | 'emerald' | 'rose' | 'amber' | 'indigo';
  affectedCount: number;
  impactBadges?: { label: string; tone?: 'slate' | 'rose' | 'amber' | 'emerald' | 'sky' }[];
  highRiskWarning?: string;
  skipHighRiskOption?: {
    count: number;
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
  };
  reasonPresets: string[];
  reason: string;
  onReasonChange: (val: string) => void;
  extraFields?: ReactNode;
  onConfirm: () => void;
}) {
  const toneBtn = {
    sky: 'bg-[#0EA5E9] hover:bg-[#0284C7] text-white',
    emerald: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    rose: 'bg-rose-600 hover:bg-rose-700 text-white',
    amber: 'bg-amber-600 hover:bg-amber-700 text-white',
    indigo: 'bg-indigo-600 hover:bg-indigo-700 text-white',
  }[actionTone];

  const badgeTone = (t?: 'slate' | 'rose' | 'amber' | 'emerald' | 'sky') => {
    switch (t) {
      case 'rose':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'amber':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'emerald':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'sky':
        return 'bg-sky-50 text-[#0284C7] border-sky-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const effectiveCount =
    skipHighRiskOption && skipHighRiskOption.checked
      ? Math.max(0, affectedCount - skipHighRiskOption.count)
      : affectedCount;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[94vw] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] font-bold tracking-wider text-[#0284C7] uppercase">
                  Bulk Governance Execution · Audit Logged
                </div>
                <Dialog.Title className="mt-0.5 font-display text-lg font-extrabold text-[#0F172A]">
                  {title}
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-slate-500">
                  {subtitle}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close bulk confirmation"
                  className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            {/* Impact Scope Summary */}
            <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                  Batch Scope Preview
                </span>
                <span className="font-mono text-xs font-extrabold text-[#0F172A] tabular-nums">
                  {effectiveCount.toLocaleString()} record{effectiveCount === 1 ? '' : 's'} will update
                </span>
              </div>
              {impactBadges && impactBadges.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {impactBadges.map((b) => (
                    <span
                      key={b.label}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold',
                        badgeTone(b.tone)
                      )}
                    >
                      {b.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* High-Risk Guardrail */}
            {highRiskWarning && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="space-y-2">
                    <div className="font-semibold">SOX / Least-Privilege Safety Check</div>
                    <p className="text-[11px] leading-relaxed text-amber-900">
                      {highRiskWarning}
                    </p>
                    {skipHighRiskOption && skipHighRiskOption.count > 0 && (
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300/80 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0F172A]">
                        <input
                          type="checkbox"
                          checked={skipHighRiskOption.checked}
                          onChange={(e) => skipHighRiskOption.onChange(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#0EA5E9]"
                        />
                        <span>{skipHighRiskOption.label}</span>
                      </label>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Extra Action-Specific Controls */}
            {extraFields}

            {/* Mandatory Audit Justification */}
            <div className="space-y-2 text-xs">
              <label className="block font-mono text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Audit Justification / Compliance Reason *
              </label>
              <div className="flex flex-wrap gap-1.5">
                {reasonPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onReasonChange(preset)}
                    className={cn(
                      'cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors',
                      reason === preset
                        ? 'border-[#0EA5E9] bg-sky-50 font-semibold text-[#0284C7]'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => onReasonChange(e.target.value)}
                placeholder="Enter justification recorded on all updated records & audit log..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
              />
            </div>

            {effectiveCount === 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Zero records remain after safety filters. Uncheck skip or adjust selection.</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </Dialog.Close>
              <button
                type="button"
                disabled={!reason.trim() || effectiveCount === 0}
                onClick={onConfirm}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                  toneBtn
                )}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {actionLabel} ({effectiveCount.toLocaleString()})
                </span>
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
