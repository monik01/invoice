import React, { useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { translations } from '../i18n';
import type { Invoice, Language, PaymentEntryType, PaymentMethod } from '../types';
import { formatINR, generateIdempotencyKey, todayISO, toPaise } from '../utils/format';

interface PaymentModalProps {
  invoice: Invoice;
  language: Language;
  onSubmit: (payload: {
    invoice: Invoice;
    amount: number;
    paymentDate: string;
    method: PaymentMethod;
    notes: string;
    entryType: PaymentEntryType;
    idempotencyKey: string;
  }) => Promise<void>;
  onClose: () => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  invoice,
  language,
  onSubmit,
  onClose,
}) => {
  const t = translations[language];
  const [entryType, setEntryType] = useState<PaymentEntryType>(
    invoice.balanceDue > 0 ? 'payment' : 'refund',
  );
  const [amount, setAmount] = useState(
    String(invoice.balanceDue > 0 ? invoice.balanceDue : invoice.amountPaid || ''),
  );
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Synchronous ref lock prevents rapid double-taps before React state re-renders.
  const submittingRef = useRef(false);
  // Stable idempotency key per modal session makes retries completely safe against duplicates.
  const idempotencyKeyRef = useRef(generateIdempotencyKey('pay'));

  const handleEntryTypeChange = (next: PaymentEntryType) => {
    setEntryType(next);
    setError('');
    setAmount(String(next === 'payment' ? invoice.balanceDue || '' : invoice.amountPaid || ''));
    idempotencyKeyRef.current = generateIdempotencyKey(next === 'refund' ? 'ref' : 'pay');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const num = Number(amount);
    const numPaise = toPaise(num);
    if (!Number.isFinite(num) || numPaise <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    if (entryType === 'payment' && numPaise > toPaise(invoice.balanceDue)) {
      setError(`Amount cannot exceed the balance due (${formatINR(invoice.balanceDue)}).`);
      return;
    }
    if (entryType === 'refund' && numPaise > toPaise(invoice.amountPaid)) {
      setError(`Refund cannot exceed the amount paid (${formatINR(invoice.amountPaid)}).`);
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        invoice,
        amount: num,
        paymentDate,
        method,
        notes,
        entryType,
        idempotencyKey: idempotencyKeyRef.current,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {entryType === 'refund' ? 'Record Refund' : t.payments.recordPayment}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Invoice {invoice.invoiceNumber} · {invoice.customerName}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-lg disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-center">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.total}</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                {formatINR(invoice.grandTotal)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.paid}</div>
              <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                {formatINR(invoice.amountPaid)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.balance}</div>
              <div className="text-sm font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
                {formatINR(invoice.balanceDue)}
              </div>
            </div>
          </div>

          {invoice.amountPaid > 0 && (
            <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                type="button"
                disabled={invoice.balanceDue <= 0 || invoice.status === 'cancelled'}
                onClick={() => handleEntryTypeChange('payment')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors disabled:opacity-40 ${
                  entryType === 'payment'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Payment
              </button>
              <button
                type="button"
                onClick={() => handleEntryTypeChange('refund')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  entryType === 'refund'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Refund
              </button>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {entryType === 'refund' ? 'Refund Amount (₹)' : t.payments.paymentAmount}
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={entryType === 'refund' ? invoice.amountPaid : invoice.balanceDue}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.payments.paymentDate}
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.payments.paymentMethod}
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 dark:focus:border-slate-400"
              >
                <option value="cash">{t.payments.methods.cash}</option>
                <option value="upi">{t.payments.methods.upi}</option>
                <option value="bank_transfer">{t.payments.methods.bank_transfer}</option>
                <option value="other">{t.payments.methods.other}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.common.notes} ({t.common.optional})
            </label>
            <input
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={entryType === 'refund' ? 'Reason for refund or UTR...' : 'Reference number or remark...'}
              className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{entryType === 'refund' ? 'Save Refund' : t.common.save}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
