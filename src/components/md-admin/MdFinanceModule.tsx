import React, { useEffect, useState } from 'react';
import { DollarSign, Plus, Trash2, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { formatCurrencyBDT, mdFetch } from '../../lib/md-client.ts';
import { getTodayIsoDhaka } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, ModalDialog, SectionCard, StatCard, StatusBadge } from './MdSharedUI.tsx';

export const MdFinanceModule: React.FC<{ permissions: string[] }> = ({ permissions }) => {
  const today = getTodayIsoDhaka();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    type: 'income',
    category: 'consultation',
    title: '',
    amount: '',
    paymentMethod: 'cash',
    status: 'paid',
    patientName: '',
    txnDate: today,
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mdFetch(`/api/md/finance/overview?from=${from}&to=${to}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load finance');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Finance error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/finance/transactions', { method: 'POST', body: JSON.stringify(form) });
    if (res.ok) {
      setShowModal(false);
      setForm({ type: 'income', category: 'consultation', title: '', amount: '', paymentMethod: 'cash', status: 'paid', patientName: '', txnDate: today });
      load();
    }
  };

  const handleDelete = async (id: number) => {
    const res = await mdFetch(`/api/md/finance/transactions/${id}`, { method: 'DELETE' });
    if (res.ok) load();
  };

  if (loading) return <LoadingState label="Loading Accounts & Financial Ledger..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load finance'} onRetry={load} />;

  const s = data.summary;
  const canManage = permissions.includes('finance:manage');
  const txns = (data.transactions || []).filter((t: any) => typeFilter === 'all' || t.type === typeFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Period:</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono-tabular" />
          <span className="text-xs text-slate-400">to</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono-tabular" />
          <button type="button" onClick={load} className="px-3.5 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer">
            Apply Filter
          </button>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Record Income / Expense
          </button>
        )}
      </div>

      {/* Profit & Loss & Revenue Stream Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Period Income" value={formatCurrencyBDT(s.totalIncome)} subtext="All revenue streams" icon={TrendingUp} tone="emerald" />
        <StatCard label="Period Expenses" value={formatCurrencyBDT(s.totalExpense)} subtext="Salary, utilities & ops" icon={TrendingDown} tone="rose" />
        <StatCard label="Net Profit / Loss" value={formatCurrencyBDT(s.netProfit)} subtext="Selected period P&L" icon={Wallet} tone={s.netProfit >= 0 ? 'teal' : 'rose'} />
        <StatCard label="Yearly Net Profit" value={formatCurrencyBDT(s.yearlyProfit)} subtext={`YTD Income: ${formatCurrencyBDT(s.yearlyIncome)}`} icon={DollarSign} tone="navy" />
      </div>

      {/* Breakdown by Hospital Department/Stream */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Doctor Consultation', val: s.consultationRevenue, cls: 'border-teal-200 bg-teal-50/40' },
          { label: 'Pathology & Lab', val: s.pathologyRevenue, cls: 'border-sky-200 bg-sky-50/40' },
          { label: 'Pharmacy Revenue', val: s.pharmacyRevenue, cls: 'border-emerald-200 bg-emerald-50/40' },
          { label: 'Admission & Bed Charges', val: s.admissionBedRevenue, cls: 'border-indigo-200 bg-indigo-50/40' },
          { label: 'Staff Salary Expense', val: s.salaryExpense, cls: 'border-rose-200 bg-rose-50/40' },
        ].map((box) => (
          <div key={box.label} className={`rounded-xl border p-3.5 ${box.cls}`}>
            <div className="text-[11px] font-semibold text-slate-600">{box.label}</div>
            <div className="text-lg font-bold text-[#0B2545] mt-1 font-mono-tabular">{formatCurrencyBDT(box.val)}</div>
          </div>
        ))}
      </div>

      <SectionCard
        title="Billing, Income & Expense Ledger"
        subtitle="Audit-tracked hospital financial transactions"
        actions={
          <div className="flex gap-1.5">
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  typeFilter === t ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        }
      >
        {txns.length === 0 ? (
          <EmptyState title="No financial transactions in this range" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Code / Date</th>
                  <th className="pb-2.5">Description</th>
                  <th className="pb-2.5">Category</th>
                  <th className="pb-2.5">Method</th>
                  <th className="pb-2.5">Type / Status</th>
                  <th className="pb-2.5 text-right">Amount</th>
                  {canManage && <th className="pb-2.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txns.map((t: any) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-2.5 font-mono-tabular text-xs">
                      <div className="font-bold text-[#0B2545]">{t.txnCode}</div>
                      <div className="text-slate-500">{t.txnDate}</div>
                    </td>
                    <td className="py-2.5">
                      <div className="font-medium text-slate-900">{t.title}</div>
                      {t.patientName && <div className="text-[11px] text-slate-500">Patient: {t.patientName}</div>}
                    </td>
                    <td className="py-2.5 text-xs capitalize text-slate-600">{t.category.replace('_', ' ')}</td>
                    <td className="py-2.5 text-xs uppercase font-mono-tabular">{t.paymentMethod}</td>
                    <td className="py-2.5 space-x-1">
                      <StatusBadge status={t.type} />
                      <StatusBadge status={t.status} />
                    </td>
                    <td className={`py-2.5 text-right font-mono-tabular font-bold ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {t.type === 'income' ? '+' : '-'}{formatCurrencyBDT(t.amount)}
                    </td>
                    {canManage && (
                      <td className="py-2.5 text-right">
                        <button type="button" onClick={() => handleDelete(t.id)} className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <ModalDialog open={showModal} title="New Financial Entry" onClose={() => setShowModal(false)}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="consultation">Consultation</option>
                <option value="pathology">Pathology</option>
                <option value="pharmacy">Pharmacy</option>
                <option value="admission_bed">Admission & Bed</option>
                <option value="salary">Staff Salary</option>
                <option value="equipment">Equipment & Supplies</option>
                <option value="utilities">Utilities & Maintenance</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">Title / Particulars *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Amount (BDT) *</label>
              <input type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Payment Method</label>
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="bank">Bank Transfer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date</label>
              <input type="date" value={form.txnDate} onChange={(e) => setForm({ ...form, txnDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Patient Name (Optional)</label>
              <input value={form.patientName} onChange={(e) => setForm({ ...form, patientName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Save Transaction</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
