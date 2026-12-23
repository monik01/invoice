import React, { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, Eye, Loader2, Pencil, Plus, Search, Trash2, Wallet, X } from 'lucide-react';
import { translations } from '../i18n';
import type { Customer, Invoice, Language, PaymentRecord } from '../types';
import { formatDateDisplay, formatINR, fromPaise, toPaise } from '../utils/format';

interface CustomersViewProps {
  customers: Customer[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  language: Language;
  selectedCustomerId: string | null;
  onSelectCustomer: (id: string | null) => void;
  onSaveCustomer: (
    data: { name: string; mobile: string; address: string; villageOrCity: string; gstin: string },
    existingId?: string,
  ) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
  onArchiveCustomer: (id: string, isArchived: boolean) => Promise<void>;
  onPreviewInvoice: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  invoices,
  payments,
  language,
  selectedCustomerId,
  onSelectCustomer,
  onSaveCustomer,
  onDeleteCustomer,
  onArchiveCustomer,
  onPreviewInvoice,
  onRecordPayment,
}) => {
  const t = translations[language];
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'due' | 'settled'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'due_desc' | 'purchases_desc'>('name');
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [villageOrCity, setVillageOrCity] = useState('');
  const [gstin, setGstin] = useState('');
  const [formError, setFormError] = useState('');

  const customerTotalsMap = useMemo(() => {
    const map = new Map<string, { purchasesPaise: number; paidPaise: number; duePaise: number; invCount: number }>();
    for (const inv of invoices) {
      const cur = map.get(inv.customerId) || { purchasesPaise: 0, paidPaise: 0, duePaise: 0, invCount: 0 };
      cur.invCount += 1;
      if (inv.status === 'active') {
        cur.purchasesPaise += toPaise(inv.grandTotal);
        cur.paidPaise += toPaise(inv.amountPaid);
        cur.duePaise += toPaise(inv.balanceDue);
      }
      map.set(inv.customerId, cur);
    }
    return map;
  }, [invoices]);

  const archivedCount = useMemo(() => customers.filter((c) => c.isArchived).length, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (!showArchived && c.isArchived) return false;
        const stats = customerTotalsMap.get(c.id);
        const duePaise = stats?.duePaise ?? 0;
        if (balanceFilter === 'due' && duePaise <= 0) return false;
        if (balanceFilter === 'settled' && duePaise > 0) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.mobile.toLowerCase().includes(q) ||
          c.villageOrCity.toLowerCase().includes(q) ||
          c.gstin.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const sa = customerTotalsMap.get(a.id);
        const sb = customerTotalsMap.get(b.id);
        if (sortBy === 'due_desc') return (sb?.duePaise ?? 0) - (sa?.duePaise ?? 0);
        if (sortBy === 'purchases_desc') return (sb?.purchasesPaise ?? 0) - (sa?.purchasesPaise ?? 0);
        return a.name.localeCompare(b.name);
      });
  }, [customers, search, balanceFilter, sortBy, showArchived, customerTotalsMap]);

  const selected = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId],
  );

  const openAdd = () => {
    setEditing(null);
    setName('');
    setMobile('');
    setAddress('');
    setVillageOrCity('');
    setGstin('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setMobile(c.mobile);
    setAddress(c.address);
    setVillageOrCity(c.villageOrCity);
    setGstin(c.gstin);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSaveCustomer({ name, mobile, address, villageOrCity, gstin }, editing?.id);
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await onDeleteCustomer(deleteTarget.id);
      if (selectedCustomerId === deleteTarget.id) onSelectCustomer(null);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  if (selected) {
    const custInvoices = invoices.filter((i) => i.customerId === selected.id);
    const custPayments = payments.filter((p) => p.customerId === selected.id);
    const stats = customerTotalsMap.get(selected.id);
    const totalPurchases = fromPaise(stats?.purchasesPaise ?? 0);
    const totalPaid = fromPaise(stats?.paidPaise ?? 0);
    const totalDue = fromPaise(stats?.duePaise ?? 0);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectCustomer(null)}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.common.back}</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEdit(selected)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t.common.edit}</span>
            </button>
            <button
              type="button"
              onClick={() => void onArchiveCustomer(selected.id, !selected.isArchived)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {selected.isArchived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
              <span>{selected.isArchived ? 'Restore' : 'Archive'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(selected)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{custInvoices.length > 0 ? 'Archive' : t.common.delete}</span>
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{selected.name}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap gap-x-2">
              {selected.mobile && <span className="tabular-nums">{selected.mobile}</span>}
              {selected.villageOrCity && (
                <>
                  <span>·</span>
                  <span>{selected.villageOrCity}</span>
                </>
              )}
              {selected.address && (
                <>
                  <span>·</span>
                  <span>{selected.address}</span>
                </>
              )}
              {selected.gstin && (
                <>
                  <span>·</span>
                  <span className="font-mono">GSTIN: {selected.gstin}</span>
                </>
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.customers.totalPurchases}</div>
              <div className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">{formatINR(totalPurchases)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.paid}</div>
              <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">{formatINR(totalPaid)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.customers.outstandingAmount}</div>
              <div className="text-lg font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">{formatINR(totalDue)}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-slate-900 dark:text-slate-100">
              {t.customers.associatedInvoices} ({custInvoices.length})
            </div>
            {custInvoices.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {custInvoices.map((inv) => (
                  <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        #{inv.invoiceNumber}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatDateDisplay(inv.invoiceDate)} · {t.payments.statuses[inv.paymentStatus]}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right tabular-nums">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatINR(inv.grandTotal)}</div>
                        {inv.balanceDue > 0 && inv.status === 'active' && (
                          <div className="text-xs text-amber-700 dark:text-amber-400">Due {formatINR(inv.balanceDue)}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onPreviewInvoice(inv)}
                        className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {inv.status === 'active' && inv.balanceDue > 0 && (
                        <button
                          type="button"
                          onClick={() => onRecordPayment(inv)}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 rounded hover:bg-amber-50 dark:hover:bg-amber-950/50"
                        >
                          <Wallet className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-slate-900 dark:text-slate-100">
              {t.customers.paymentHistory} ({custPayments.length})
            </div>
            {custPayments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {custPayments.map((p) => (
                  <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        Invoice #{p.invoiceNumber}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDateDisplay(p.paymentDate)} · {t.payments.methods[p.method]}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      +{formatINR(p.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.customers.title}</h1>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{t.customers.addCustomer}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.customers.searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={balanceFilter}
            onChange={(e) => setBalanceFilter(e.target.value as typeof balanceFilter)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          >
            <option value="all">All balances</option>
            <option value="due">With balance due</option>
            <option value="settled">Settled</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          >
            <option value="name">Sort: Name (A–Z)</option>
            <option value="due_desc">Sort: Highest Due</option>
            <option value="purchases_desc">Sort: Highest Purchases</option>
          </select>
          {archivedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showArchived
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
              }`}
            >
              {showArchived ? 'Hide archived' : `Archived (${archivedCount})`}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">{t.common.noData}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Customer</th>
                  <th className="text-left font-medium px-4 py-3 hidden sm:table-cell">{t.invoiceForm.mobileNumber}</th>
                  <th className="text-left font-medium px-4 py-3 hidden md:table-cell">{t.invoiceForm.villageOrCity}</th>
                  <th className="text-right font-medium px-4 py-3">{t.customers.totalPurchases}</th>
                  <th className="text-right font-medium px-4 py-3">{t.customers.outstandingAmount}</th>
                  <th className="text-right font-medium px-5 py-3">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((c) => {
                  const stats = customerTotalsMap.get(c.id);
                  const purchases = fromPaise(stats?.purchasesPaise ?? 0);
                  const due = fromPaise(stats?.duePaise ?? 0);
                  return (
                    <tr key={c.id} className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/60 transition-colors ${c.isArchived ? 'opacity-60' : ''}`}>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(c.id)}
                          className="font-medium text-slate-900 dark:text-slate-100 hover:underline text-left"
                        >
                          {c.name}
                          {c.isArchived && <span className="ml-1.5 text-[11px] font-normal text-slate-500">(Archived)</span>}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400 tabular-nums hidden sm:table-cell">
                        {c.mobile || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400 hidden md:table-cell">
                        {c.villageOrCity || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatINR(purchases)}
                      </td>
                      <td className={`px-4 py-3 text-right font-medium tabular-nums ${due > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-400'}`}>
                        {formatINR(due)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectCustomer(c.id)}
                            title={t.common.view}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            title={t.common.edit}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            title={t.common.delete}
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? t.customers.editCustomer : t.customers.addCustomer}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="p-5 space-y-3.5">
              {formError && <div className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">{formError}</div>}
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.invoiceForm.customerName} *</label>
                <input type="text" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.invoiceForm.mobileNumber}</label>
                <input type="tel" maxLength={25} value={mobile} onChange={(e) => setMobile(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.invoiceForm.villageOrCity}</label>
                <input type="text" maxLength={100} value={villageOrCity} onChange={(e) => setVillageOrCity(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.invoiceForm.address}</label>
                <input type="text" maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.invoiceForm.gstin}</label>
                <input type="text" maxLength={30} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                  {t.common.cancel}
                </button>
                <button type="submit" disabled={saving} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{t.common.save}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive / Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{deleteTarget.name}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {(customerTotalsMap.get(deleteTarget.id)?.invCount ?? 0) > 0
                ? 'This customer has existing invoices, so they will be archived instead of permanently deleted to protect your billing history.'
                : t.customers.deleteConfirm}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                {t.common.cancel}
              </button>
              <button type="button" disabled={saving} onClick={() => void handleConfirmDelete()} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60">
                {(customerTotalsMap.get(deleteTarget.id)?.invCount ?? 0) > 0 ? 'Archive Customer' : t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
