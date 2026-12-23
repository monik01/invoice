import React, { useMemo, useState } from 'react';
import {
  Ban,
  Eye,
  Pencil,
  Plus,
  Search,
  Share2,
  Wallet,
} from 'lucide-react';
import { translations } from '../i18n';
import type { Customer, Invoice, Language, PaymentStatus } from '../types';
import { formatDateDisplay, formatINR, toPaise } from '../utils/format';

interface InvoicesListViewProps {
  invoices: Invoice[];
  customers: Customer[];
  language: Language;
  onCreateNew: () => void;
  onEditInvoice: (invoice: Invoice) => void;
  onPreviewInvoice: (invoice: Invoice, mode?: 'preview' | 'whatsapp') => void;
  onRecordPayment: (invoice: Invoice) => void;
  onCancelInvoice: (invoice: Invoice, reason: string) => Promise<void>;
}

export const InvoicesListView: React.FC<InvoicesListViewProps> = ({
  invoices,
  customers,
  language,
  onCreateNew,
  onEditInvoice,
  onPreviewInvoice,
  onRecordPayment,
  onCancelInvoice,
}) => {
  const t = translations[language];
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'number_desc' | 'total_desc' | 'balance_desc'>('date_desc');
  const [cancelTarget, setCancelTarget] = useState<Invoice | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState(false);

  const hasFilters = Boolean(search || statusFilter !== 'all' || customerFilter !== 'all' || fromDate || toDate || sortBy !== 'date_desc');

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCustomerFilter('all');
    setFromDate('');
    setToDate('');
    setSortBy('date_desc');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...invoices]
      .filter((inv) => {
        if (statusFilter !== 'all' && inv.paymentStatus !== statusFilter) return false;
        if (customerFilter !== 'all' && inv.customerId !== customerFilter) return false;
        if (fromDate && inv.invoiceDate < fromDate) return false;
        if (toDate && inv.invoiceDate > toDate) return false;
        if (q) {
          return (
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.customerName.toLowerCase().includes(q) ||
            inv.vehicleNumber.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'date_asc':
            return (a.invoiceDate || '').localeCompare(b.invoiceDate || '') || a.invoiceNumberNumeric - b.invoiceNumberNumeric;
          case 'number_desc':
            return b.invoiceNumberNumeric - a.invoiceNumberNumeric;
          case 'total_desc':
            return toPaise(b.grandTotal) - toPaise(a.grandTotal);
          case 'balance_desc':
            return toPaise(b.balanceDue) - toPaise(a.balanceDue);
          case 'date_desc':
          default:
            return (b.invoiceDate || '').localeCompare(a.invoiceDate || '') || b.invoiceNumberNumeric - a.invoiceNumberNumeric;
        }
      });
  }, [invoices, search, statusFilter, customerFilter, fromDate, toDate, sortBy]);

  const statusTextClass = (s: PaymentStatus) => {
    if (s === 'paid') return 'text-emerald-700 dark:text-emerald-400';
    if (s === 'partially_paid') return 'text-amber-700 dark:text-amber-400';
    if (s === 'cancelled') return 'text-slate-400';
    return 'text-red-700 dark:text-red-400';
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await onCancelInvoice(cancelTarget, cancelReason);
      setCancelTarget(null);
      setCancelReason('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.invoices.title}</h1>
        <button
          type="button"
          onClick={onCreateNew}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{t.dashboard.createNewInvoice}</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.invoices.searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          />
        </div>

        <select
          value={customerFilter}
          onChange={(e) => setCustomerFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
        >
          <option value="all">{t.invoices.allCustomers}</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | PaymentStatus)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
        >
          <option value="all">{t.invoices.allStatuses}</option>
          <option value="paid">{t.payments.statuses.paid}</option>
          <option value="partially_paid">{t.payments.statuses.partially_paid}</option>
          <option value="unpaid">{t.payments.statuses.unpaid}</option>
          <option value="cancelled">{t.payments.statuses.cancelled}</option>
        </select>

        <div className="flex gap-2">
          <input
            type="date"
            aria-label={t.invoices.fromDate}
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-2 text-xs focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          />
          <input
            type="date"
            aria-label={t.invoices.toDate}
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-1/2 rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-2 text-xs focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
            >
              <option value="date_desc">Date (Newest first)</option>
              <option value="date_asc">Date (Oldest first)</option>
              <option value="number_desc">Invoice No. (Highest)</option>
              <option value="total_desc">Total Amount (Highest)</option>
              <option value="balance_desc">Balance Due (Highest)</option>
            </select>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-5 py-3">No.</th>
                  <th className="text-left font-medium px-4 py-3">Customer</th>
                  <th className="text-left font-medium px-4 py-3 hidden sm:table-cell">{t.common.date}</th>
                  <th className="text-right font-medium px-4 py-3">{t.common.total}</th>
                  <th className="text-right font-medium px-4 py-3 hidden md:table-cell">{t.common.paid}</th>
                  <th className="text-right font-medium px-4 py-3">{t.common.balance}</th>
                  <th className="text-left font-medium px-4 py-3">{t.common.status}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((inv) => (
                  <tr key={inv.id} className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors ${inv.status === 'cancelled' ? 'opacity-60' : ''}`}>
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-800 dark:text-slate-200 max-w-[200px] truncate">
                      {inv.customerName}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap hidden sm:table-cell">
                      {formatDateDisplay(inv.invoiceDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      {formatINR(inv.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap hidden md:table-cell">
                      {formatINR(inv.amountPaid)}
                    </td>
                    <td className={`px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap ${inv.balanceDue > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-400'}`}>
                      {formatINR(inv.balanceDue)}
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${statusTextClass(inv.paymentStatus)}`}>
                      {t.payments.statuses[inv.paymentStatus]}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onPreviewInvoice(inv, 'preview')}
                          title={t.common.view}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onPreviewInvoice(inv, 'whatsapp')}
                          title={t.common.shareWhatsApp}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        {inv.status === 'active' && inv.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => onRecordPayment(inv)}
                            title={t.invoices.recordPayment}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 rounded hover:bg-amber-50 dark:hover:bg-amber-950/50"
                          >
                            <Wallet className="w-4 h-4" />
                          </button>
                        )}
                        {inv.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => onEditInvoice(inv)}
                            title={t.common.edit}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {inv.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(inv);
                              setCancelReason('');
                            }}
                            title={t.invoices.cancelInvoice}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/50"
                          >
                            <Ban className="w-4 h-4" />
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
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.invoices.cancelInvoice} #{cancelTarget.invoiceNumber}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.invoices.cancelReasonPrompt}</p>
            <input
              type="text"
              maxLength={300}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Duplicate entry, order returned..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                {t.common.close}
              </button>
              <button type="button" disabled={busy} onClick={() => void handleConfirmCancel()} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60">
                {t.common.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
