import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, Filter } from 'lucide-react';
import { exportReportToExcel, exportReportToPdf, mdFetch } from '../../lib/md-client.ts';
import { getTodayIsoDhaka } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, SectionCard } from './MdSharedUI.tsx';

const REPORT_TYPES = [
  { key: 'patients', label: 'Patient Statistics' },
  { key: 'doctors', label: 'Doctor Performance' },
  { key: 'attendance', label: 'Staff Attendance' },
  { key: 'leaves', label: 'Staff Leave' },
  { key: 'finance', label: 'Financial Reports' },
  { key: 'departments', label: 'Department Performance' },
  { key: 'appointments', label: 'Appointment Statistics' },
  { key: 'beds', label: 'Bed Occupancy' },
  { key: 'pharmacy', label: 'Pharmacy Reports' },
  { key: 'laboratory', label: 'Laboratory Reports' },
] as const;

export const MdReportsModule: React.FC = () => {
  const today = getTodayIsoDhaka();
  const [reportType, setReportType] = useState<string>('finance');
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<{ title: string; columns: string[]; rows: Array<Array<string | number>> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = async (type = reportType, f = from, t = to) => {
    setLoading(true);
    setError(null);
    try {
      const res = await mdFetch(`/api/md/reports/${type}?from=${f}&to=${t}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to generate report');
      setReport(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report generation failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  return (
    <div className="space-y-5">
      <SectionCard
        title="Executive Reports & Analytics Center"
        subtitle="Select report module & date range to preview, export Excel (.xlsx) or print/save PDF"
      >
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-5">
          {REPORT_TYPES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => {
                setReportType(r.key);
                loadReport(r.key, from, to);
              }}
              className={`px-3 py-2.5 rounded-xl text-xs font-semibold text-left border transition-colors cursor-pointer ${
                reportType === r.key
                  ? 'bg-[#0B2545] text-white border-[#0B2545]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-500'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500" />
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular" />
            <span className="text-xs text-slate-400">to</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular" />
            <button
              type="button"
              onClick={() => loadReport(reportType, from, to)}
              className="px-3.5 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              Generate
            </button>
          </div>

          {report && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportReportToExcel(
                    report.title,
                    report.columns,
                    report.rows,
                    `reliance-${reportType}-${from}-to-${to}.xlsx`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Download Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() =>
                  exportReportToPdf(
                    report.title,
                    `Date Range: ${from} to ${to} · Total Records: ${report.rows.length}`,
                    report.columns,
                    report.rows,
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#13315C] cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          )}
        </div>
      </SectionCard>

      {loading ? (
        <LoadingState label="Generating report preview..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadReport()} />
      ) : !report || report.rows.length === 0 ? (
        <EmptyState title="No records match this report filter" subtitle="Adjust the date range or select another report." />
      ) : (
        <SectionCard title={report.title} subtitle={`Period: ${from} to ${to} · ${report.rows.length} rows`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-white bg-[#0B2545]">
                  {report.columns.map((col) => (
                    <th key={col} className="px-3 py-2.5 font-semibold first:rounded-tl-lg last:rounded-tr-lg">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2.5 text-xs text-slate-700">
                        {String(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  );
};
