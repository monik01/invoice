import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { translations } from '../i18n';
import { exportTableToExcel, exportTableToPdf } from '../services/pdf';
import type { BusinessSettings, Invoice, Language } from '../types';
import { formatDateDisplay, formatINR, round2 } from '../utils/format';

type ReportTab =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'customer'
  | 'material'
  | 'pending'
  | 'paid';

interface ReportsViewProps {
  invoices: Invoice[];
  settings: BusinessSettings;
  language: Language;
  theme: 'light' | 'dark';
}

function getWeekKey(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const firstDay = new Date(d.getFullYear(), 0, 1);
  const diff = Math.floor((d.getTime() - firstDay.getTime()) / 86400000);
  const week = Math.ceil((diff + firstDay.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ invoices, settings, language, theme }) => {
  const t = translations[language];
  const isDark = theme === 'dark';
  const [tab, setTab] = useState<ReportTab>('daily');

  const activeInvoices = useMemo(() => invoices.filter((i) => i.status === 'active'), [invoices]);

  const report = useMemo(() => {
    const mapPeriod = (keyFn: (inv: Invoice) => string) => {
      const m = new Map<string, { label: string; count: number; sales: number; paid: number; due: number }>();
      for (const inv of activeInvoices) {
        const k = keyFn(inv) || 'Unknown';
        const cur = m.get(k) || { label: k, count: 0, sales: 0, paid: 0, due: 0 };
        cur.count += 1;
        cur.sales = round2(cur.sales + inv.grandTotal);
        cur.paid = round2(cur.paid + inv.amountPaid);
        cur.due = round2(cur.due + inv.balanceDue);
        m.set(k, cur);
      }
      return Array.from(m.values()).sort((a, b) => b.label.localeCompare(a.label));
    };

    if (tab === 'daily' || tab === 'weekly' || tab === 'monthly' || tab === 'yearly') {
      const rows =
        tab === 'daily'
          ? mapPeriod((i) => i.invoiceDate)
          : tab === 'weekly'
            ? mapPeriod((i) => getWeekKey(i.invoiceDate))
            : tab === 'monthly'
              ? mapPeriod((i) => (i.invoiceDate || '').slice(0, 7))
              : mapPeriod((i) => (i.invoiceDate || '').slice(0, 4));

      return {
        title: t.reports[tab],
        headers: ['Period', t.reports.invoiceCount, t.reports.salesAmount, t.common.paid, t.common.balance],
        rows: rows.map((r) => [r.label, r.count, r.sales, r.paid, r.due]),
        chartData: [...rows].reverse().slice(-12).map((r) => ({ name: r.label, sales: r.sales })),
      };
    }

    if (tab === 'customer') {
      const rows = mapPeriod((i) => i.customerName).sort((a, b) => b.sales - a.sales);
      return {
        title: t.reports.customerWise,
        headers: ['Customer', t.reports.invoiceCount, t.reports.salesAmount, t.common.paid, t.common.balance],
        rows: rows.map((r) => [r.label, r.count, r.sales, r.paid, r.due]),
        chartData: rows.slice(0, 10).map((r) => ({ name: r.label.slice(0, 14), sales: r.sales })),
      };
    }

    if (tab === 'material') {
      const m = new Map<string, { label: string; qty: number; unit: string; sales: number }>();
      for (const inv of activeInvoices) {
        for (const it of inv.items) {
          const key = `${it.name} (${it.unit})`;
          const cur = m.get(key) || { label: it.name, qty: 0, unit: it.unit, sales: 0 };
          cur.qty = round2(cur.qty + (Number(it.quantity) || 0));
          cur.sales = round2(cur.sales + (Number(it.amount) || 0));
          m.set(key, cur);
        }
      }
      const rows = Array.from(m.values()).sort((a, b) => b.sales - a.sales);
      return {
        title: t.reports.materialWise,
        headers: [t.invoiceForm.materialName, t.reports.totalQty, t.invoiceForm.unit, t.reports.salesAmount],
        rows: rows.map((r) => [r.label, r.qty, r.unit, r.sales]),
        chartData: rows.slice(0, 10).map((r) => ({ name: r.label.slice(0, 14), sales: r.sales })),
      };
    }

    if (tab === 'pending') {
      const list = activeInvoices.filter((i) => i.balanceDue > 0);
      return {
        title: t.reports.pendingPayments,
        headers: ['Invoice No', 'Customer', t.common.date, t.common.total, t.common.paid, t.common.balance],
        rows: list.map((i) => [i.invoiceNumber, i.customerName, formatDateDisplay(i.invoiceDate), i.grandTotal, i.amountPaid, i.balanceDue]),
        chartData: [],
      };
    }

    const paidList = activeInvoices.filter((i) => i.paymentStatus === 'paid');
    return {
      title: t.reports.paidInvoices,
      headers: ['Invoice No', 'Customer', t.common.date, t.common.total, t.common.paid],
      rows: paidList.map((i) => [i.invoiceNumber, i.customerName, formatDateDisplay(i.invoiceDate), i.grandTotal, i.amountPaid]),
      chartData: [],
    };
  }, [activeInvoices, tab, t]);

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'daily', label: t.reports.daily },
    { id: 'weekly', label: t.reports.weekly },
    { id: 'monthly', label: t.reports.monthly },
    { id: 'yearly', label: t.reports.yearly },
    { id: 'customer', label: t.reports.customerWise },
    { id: 'material', label: t.reports.materialWise },
    { id: 'pending', label: t.reports.pendingPayments },
    { id: 'paid', label: t.reports.paidInvoices },
  ];

  const handleExportPdf = () => {
    exportTableToPdf(
      `${settings.businessName} — ${report.title}`,
      `Generated on ${new Date().toLocaleDateString('en-IN')}`,
      report.headers,
      report.rows.map((r) => r.map((v) => (typeof v === 'number' ? String(v) : v))),
      `${report.title.replace(/\s+/g, '_')}.pdf`,
    );
  };

  const handleExportExcel = () => {
    exportTableToExcel(
      `${settings.businessName} — ${report.title}`,
      report.headers,
      report.rows,
      `${report.title.replace(/\s+/g, '_')}.xlsx`,
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.reports.title}</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>{t.reports.exportExcel}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t.reports.exportPdf}</span>
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-slate-200/60 dark:bg-slate-800 p-1 rounded-xl">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Chart */}
      {report.chartData.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">{report.title}</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.chartData} margin={{ top: 4, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }} />
                <Tooltip
                  formatter={(val) => formatINR(Number(val) || 0)}
                  cursor={{ fill: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.06)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    color: isDark ? '#f1f5f9' : '#0f172a',
                    borderRadius: '8px',
                  }}
                  labelStyle={{ color: isDark ? '#e2e8f0' : '#0f172a' }}
                  itemStyle={{ color: isDark ? '#f8fafc' : '#0f172a' }}
                />
                <Bar dataKey="sales" fill={isDark ? '#e2e8f0' : '#0f172a'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Report Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {report.rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  {report.headers.map((h, idx) => (
                    <th
                      key={h}
                      className={`font-medium px-5 py-3 ${idx >= 2 || h === t.reports.invoiceCount || h === t.reports.totalQty ? 'text-right' : 'text-left'}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.rows.map((row, ri) => (
                  <tr key={ri} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {row.map((cell, ci) => {
                      const header = report.headers[ci];
                      const isMoney =
                        typeof cell === 'number' &&
                        (header === t.reports.salesAmount ||
                          header === t.common.paid ||
                          header === t.common.balance ||
                          header === t.common.total);
                      return (
                        <td
                          key={ci}
                          className={`px-5 py-3 tabular-nums ${
                            typeof cell === 'number' ? 'text-right' : 'text-left'
                          } ${ci === 0 ? 'font-medium text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'}`}
                        >
                          {isMoney ? formatINR(cell) : cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
