import React from 'react';
import { ArrowRight, Plus, Share2, Eye, Wallet } from 'lucide-react';
import { translations } from '../i18n';
import {
  DEFAULT_TEMPLATE_ASSETS,
  type BusinessSettings,
  type Customer,
  type Invoice,
  type Language,
  type NavPage,
} from '../types';
import { formatDateDisplay, formatINR } from '../utils/format';

interface DashboardViewProps {
  settings: BusinessSettings;
  invoices: Invoice[];
  customers: Customer[];
  language: Language;
  loading: boolean;
  onNavigate: (page: NavPage) => void;
  onPreviewInvoice: (invoice: Invoice, mode?: 'preview' | 'whatsapp') => void;
  onRecordPayment: (invoice: Invoice) => void;
  onViewCustomer: (customerId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  settings,
  invoices,
  customers,
  language,
  loading,
  onNavigate,
  onPreviewInvoice,
  onRecordPayment,
  onViewCustomer,
}) => {
  const t = translations[language];
  const activeInvoices = invoices.filter((i) => i.status === 'active');

  const totalInvoices = activeInvoices.length;
  const totalSales = activeInvoices.reduce((s, i) => s + (Number(i.grandTotal) || 0), 0);
  const totalPaid = activeInvoices.reduce((s, i) => s + (Number(i.amountPaid) || 0), 0);
  const totalPending = activeInvoices.reduce((s, i) => s + (Number(i.balanceDue) || 0), 0);

  const recentInvoices = [...invoices]
    .sort((a, b) => (b.invoiceDate || '').localeCompare(a.invoiceDate || '') || b.invoiceNumberNumeric - a.invoiceNumberNumeric)
    .slice(0, 6);

  const recentCustomers = [...customers].slice(0, 6);

  const todayFormatted = new Intl.DateTimeFormat(language === 'gu' ? 'gu-IN' : 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const statusColor = (status: Invoice['paymentStatus']) => {
    if (status === 'paid') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'partially_paid') return 'text-amber-700 dark:text-amber-400';
    if (status === 'cancelled') return 'text-slate-400 dark:text-slate-500';
    return 'text-red-700 dark:text-red-400';
  };

  return (
    <div className="space-y-6">
      {/* Header Identity Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src={settings.logoRightUrl || DEFAULT_TEMPLATE_ASSETS.logoRight}
            alt={settings.businessName}
            className="w-12 h-12 rounded-full object-contain border border-slate-200 dark:border-slate-700 bg-white shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
              {settings.businessName}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
              <span>{settings.businessSubtitle || t.appTagline}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{todayFormatted}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('create-invoice')}
          className="flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t.dashboard.createNewInvoice}</span>
        </button>
      </div>

      {/* Full-width 4-Column KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.dashboard.totalInvoices}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-2">
            {loading ? '—' : totalInvoices}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.dashboard.totalSales}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-2">
            {loading ? '—' : formatINR(totalSales)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.dashboard.totalPaid}</div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-2">
            {loading ? '—' : formatINR(totalPaid)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.dashboard.totalPending}</div>
          <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-2">
            {loading ? '—' : formatINR(totalPending)}
          </div>
        </div>
      </div>

      {/* Two-column Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Invoices (2/3 width on desktop) */}
        <section className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.dashboard.recentInvoices}</h2>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
            >
              <span>{t.dashboard.viewAll}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.dashboard.noInvoicesYet}</p>
              <button
                type="button"
                onClick={() => onNavigate('create-invoice')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white"
              >
                <Plus className="w-4 h-4" />
                <span>{t.dashboard.createFirstInvoice}</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Invoice</th>
                    <th className="text-left font-medium px-4 py-2.5">Customer</th>
                    <th className="text-left font-medium px-4 py-2.5 hidden sm:table-cell">{t.common.date}</th>
                    <th className="text-right font-medium px-4 py-2.5">{t.common.total}</th>
                    <th className="text-left font-medium px-4 py-2.5">{t.common.status}</th>
                    <th className="text-right font-medium px-5 py-2.5">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300 max-w-[180px] truncate">
                        {inv.customerName}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap hidden sm:table-cell">
                        {formatDateDisplay(inv.invoiceDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {formatINR(inv.grandTotal)}
                      </td>
                      <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${statusColor(inv.paymentStatus)}`}>
                        {t.payments.statuses[inv.paymentStatus]}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv, 'preview')}
                            title={t.common.view}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv, 'whatsapp')}
                            title={t.common.shareWhatsApp}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          {inv.status === 'active' && inv.balanceDue > 0 && (
                            <button
                              type="button"
                              onClick={() => onRecordPayment(inv)}
                              title={t.payments.recordPayment}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 rounded-md hover:bg-amber-50 dark:hover:bg-amber-950/50"
                            >
                              <Wallet className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Customers (1/3 width on desktop) */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.dashboard.recentCustomers}</h2>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
            >
              <span>{t.dashboard.viewAll}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentCustomers.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.dashboard.noCustomersYet}</p>
              <button
                type="button"
                onClick={() => onNavigate('customers')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <Plus className="w-4 h-4" />
                <span>{t.dashboard.addFirstCustomer}</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentCustomers.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onViewCustomer(c.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{c.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                        {[c.villageOrCity, c.mobile].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatINR(c.totalPurchases)}
                      </div>
                      {c.balanceDue > 0 && (
                        <div className="text-xs text-amber-700 dark:text-amber-400 tabular-nums">
                          Due {formatINR(c.balanceDue)}
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
