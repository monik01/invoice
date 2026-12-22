import React, { useMemo, useState } from 'react';
import { Search, Share2, Trash2, Wallet } from 'lucide-react';
import { translations } from '../i18n';
import type { Invoice, Language, PaymentRecord } from '../types';
import { formatDateDisplay, formatINR } from '../utils/format';

interface PaymentsViewProps {
  mode: 'payments' | 'outstanding';
  invoices: Invoice[];
  payments: PaymentRecord[];
  language: Language;
  onRecordPayment: (invoice: Invoice) => void;
  onDeletePayment: (payment: PaymentRecord) => Promise<void>;
  onPreviewInvoice: (invoice: Invoice, mode?: 'preview' | 'whatsapp') => void;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  mode,
  invoices,
  payments,
  language,
  onRecordPayment,
  onDeletePayment,
  onPreviewInvoice,
}) => {
  const t = translations[language];
  const [search, setSearch] = useState('');

  const outstandingInvoices = useMemo(
    () =>
      invoices
        .filter((i) => i.status === 'active' && i.balanceDue > 0)
        .filter((i) => {
          const q = search.trim().toLowerCase();
          if (!q) return true;
          return (
            i.invoiceNumber.toLowerCase().includes(q) ||
            i.customerName.toLowerCase().includes(q) ||
            i.customerMobile.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => b.balanceDue - a.balanceDue),
    [invoices, search],
  );

  const filteredPayments = useMemo(
    () =>
      payments
        .filter((p) => {
          const q = search.trim().toLowerCase();
          if (!q) return true;
          return (
            p.invoiceNumber.toLowerCase().includes(q) ||
            p.customerName.toLowerCase().includes(q) ||
            p.notes.toLowerCase().includes(q)
          );
        })
        .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || '')),
    [payments, search],
  );

  const totalOutstanding = outstandingInvoices.reduce((s, i) => s + i.balanceDue, 0);
  const totalCollected = filteredPayments.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {mode === 'outstanding' ? t.payments.outstandingInvoices : t.payments.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {mode === 'outstanding'
              ? `${outstandingInvoices.length} invoices · ${formatINR(totalOutstanding)} due`
              : `${filteredPayments.length} receipts · ${formatINR(totalCollected)} collected`}
          </p>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.common.search}
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
        />
      </div>

      {mode === 'outstanding' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {outstandingInvoices.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-left font-medium px-5 py-3">Invoice</th>
                    <th className="text-left font-medium px-4 py-3">Customer</th>
                    <th className="text-left font-medium px-4 py-3 hidden sm:table-cell">{t.common.date}</th>
                    <th className="text-right font-medium px-4 py-3">{t.common.total}</th>
                    <th className="text-right font-medium px-4 py-3 hidden md:table-cell">{t.common.paid}</th>
                    <th className="text-right font-medium px-4 py-3">{t.common.balance}</th>
                    <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {outstandingInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100 tabular-nums">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900 dark:text-slate-100 font-medium">{inv.customerName}</div>
                        {inv.customerMobile && <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{inv.customerMobile}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 tabular-nums hidden sm:table-cell">
                        {formatDateDisplay(inv.invoiceDate)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-900 dark:text-slate-100 tabular-nums">{formatINR(inv.grandTotal)}</td>
                      <td className="px-4 py-3 text-right text-emerald-700 dark:text-emerald-400 tabular-nums hidden md:table-cell">{formatINR(inv.amountPaid)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-amber-700 dark:text-amber-400 tabular-nums">{formatINR(inv.balanceDue)}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onRecordPayment(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            <span>{t.payments.recordPayment}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv, 'whatsapp')}
                            title={t.common.shareWhatsApp}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quick list of unpaid invoices to record payment directly */}
          {outstandingInvoices.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.payments.outstandingInvoices}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {outstandingInvoices.slice(0, 5).map((inv) => (
                  <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">#{inv.invoiceNumber}</span>
                      <span className="text-sm text-slate-500 dark:text-slate-400 mx-2">·</span>
                      <span className="text-sm text-slate-700 dark:text-slate-300 truncate">{inv.customerName}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatINR(inv.balanceDue)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRecordPayment(inv)}
                        className="px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white"
                      >
                        {t.payments.recordPayment}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Complete Payment History */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {filteredPayments.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="text-left font-medium px-5 py-3">{t.common.date}</th>
                      <th className="text-left font-medium px-4 py-3">Invoice</th>
                      <th className="text-left font-medium px-4 py-3">Customer</th>
                      <th className="text-left font-medium px-4 py-3">{t.payments.paymentMethod}</th>
                      <th className="text-left font-medium px-4 py-3 hidden md:table-cell">{t.common.notes}</th>
                      <th className="text-right font-medium px-4 py-3">{t.common.amount}</th>
                      <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors">
                        <td className="px-5 py-3 text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {formatDateDisplay(p.paymentDate)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 tabular-nums">{p.invoiceNumber}</td>
                        <td className="px-4 py-3 text-slate-800 dark:text-slate-200">{p.customerName}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{t.payments.methods[p.method]}</td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400 hidden md:table-cell max-w-[200px] truncate">{p.notes || '—'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatINR(p.amount)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void onDeletePayment(p)}
                            title={t.common.delete}
                            className="p-1.5 text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
