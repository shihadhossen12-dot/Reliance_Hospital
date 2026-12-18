import React from 'react';
import { AlertCircle, Inbox, Loader2, RefreshCw, X } from 'lucide-react';

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'navy' | 'teal' | 'emerald' | 'amber' | 'rose' | 'slate';
}> = ({ label, value, subtext, icon: Icon, tone = 'navy' }) => {
  const toneStyles: Record<string, string> = {
    navy: 'bg-[#0B2545]/10 text-[#0B2545]',
    teal: 'bg-teal-50 text-teal-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs hover:shadow-md hover:border-teal-500/30 transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
          <p className="text-xl sm:text-2xl font-bold text-[#0B2545] mt-1 font-mono-tabular tracking-tight">
            {value}
          </p>
          {subtext && <p className="text-[11px] text-slate-500 mt-1 truncate">{subtext}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneStyles[tone]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
};

export const SectionCard: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, actions, children, className = '' }) => (
  <section className={`bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden ${className}`}>
    <header className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
      <div>
        <h3 className="text-sm sm:text-base font-bold text-[#0B2545]">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    <div className="p-5">{children}</div>
  </section>
);

const BADGE_MAP: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  operational: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  done: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  stabilized: 'bg-teal-50 text-teal-700 border-teal-200',
  called: 'bg-teal-50 text-teal-700 border-teal-200',
  income: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  waiting: 'bg-amber-50 text-amber-700 border-amber-200',
  late: 'bg-amber-50 text-amber-700 border-amber-200',
  urgent: 'bg-amber-50 text-amber-700 border-amber-200',
  maintenance: 'bg-amber-50 text-amber-700 border-amber-200',
  processing: 'bg-sky-50 text-sky-700 border-sky-200',
  sample_collected: 'bg-sky-50 text-sky-700 border-sky-200',
  occupied: 'bg-[#0B2545]/10 text-[#0B2545] border-[#0B2545]/20',
  admitted: 'bg-[#0B2545]/10 text-[#0B2545] border-[#0B2545]/20',
  outpatient: 'bg-slate-100 text-slate-700 border-slate-200',
  discharged: 'bg-slate-100 text-slate-600 border-slate-200',
  leave: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  moderate: 'bg-sky-50 text-sky-700 border-sky-200',
  absent: 'bg-rose-50 text-rose-700 border-rose-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  critical: 'bg-rose-50 text-rose-700 border-rose-200',
  emergency: 'bg-rose-50 text-rose-700 border-rose-200',
  expense: 'bg-rose-50 text-rose-700 border-rose-200',
  out_of_order: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const StatusBadge: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const key = status.toLowerCase();
  const cls = BADGE_MAP[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${cls}`}>
      {label || status.replace(/_/g, ' ')}
    </span>
  );
};

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading data...' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-3">
    <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
    <span className="text-sm font-medium">{label}</span>
  </div>
);

export const EmptyState: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/60">
    <Inbox className="w-8 h-8 text-slate-400 mb-2" />
    <p className="text-sm font-semibold text-slate-700">{title}</p>
    {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
    <div className="flex items-center gap-2">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Retry
      </button>
    )}
  </div>
);

export const ModalDialog: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, title, onClose, children, maxWidth = 'max-w-xl' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B2545]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`bg-white rounded-2xl border border-slate-200 w-full ${maxWidth} shadow-2xl overflow-hidden my-6`}>
        <div className="bg-[#0B2545] text-white px-5 py-4 flex items-center justify-between">
          <h3 className="font-bold text-base">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/10 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const RevenueBarChart: React.FC<{
  data: Array<{ label: string; income: number; expense: number }>;
}> = ({ data }) => {
  const maxVal = Math.max(1000, ...data.flatMap((d) => [d.income, d.expense]));
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          <span className="w-3 h-3 rounded-xs bg-teal-600" /> Income
        </span>
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          <span className="w-3 h-3 rounded-xs bg-[#0B2545]" /> Expense
        </span>
      </div>
      <div className="h-52 flex items-end gap-2 sm:gap-4 pt-4 border-b border-slate-200 pb-2">
        {data.map((item) => {
          const incH = Math.max(4, Math.round((item.income / maxVal) * 165));
          const expH = Math.max(4, Math.round((item.expense / maxVal) * 165));
          return (
            <div key={item.label} className="flex-1 flex flex-col items-center gap-1.5 group">
              <div className="w-full flex items-end justify-center gap-1 h-44">
                <div
                  title={`Income: ৳${item.income.toLocaleString()}`}
                  style={{ height: `${incH}px` }}
                  className="w-3 sm:w-5 rounded-t-md bg-teal-600 hover:bg-teal-500 transition-all"
                />
                <div
                  title={`Expense: ৳${item.expense.toLocaleString()}`}
                  style={{ height: `${expH}px` }}
                  className="w-3 sm:w-5 rounded-t-md bg-[#0B2545] hover:bg-[#13315C] transition-all"
                />
              </div>
              <span className="text-[10px] font-mono-tabular text-slate-500">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
