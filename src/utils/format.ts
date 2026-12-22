import type { Invoice, InvoiceLineItem, PaymentStatus } from '../types';

export function formatINR(value: number, showDecimals = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatNumberIN(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateDisplay(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function computeInvoiceTotals(params: {
  items: InvoiceLineItem[];
  discount: number;
  additionalCharges: number;
  transportCharges: number;
  taxPercent: number;
  amountPaid: number;
}) {
  const subtotal = round2(
    params.items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0), 0),
  );
  const discount = Math.max(0, round2(Number(params.discount) || 0));
  const additionalCharges = Math.max(0, round2(Number(params.additionalCharges) || 0));
  const transportCharges = Math.max(0, round2(Number(params.transportCharges) || 0));
  const taxable = Math.max(0, subtotal - discount + additionalCharges + transportCharges);
  const taxPercent = Math.min(100, Math.max(0, round2(Number(params.taxPercent) || 0)));
  const taxAmount = round2((taxable * taxPercent) / 100);
  const grandTotal = round2(taxable + taxAmount);
  const amountPaid = Math.max(0, round2(Number(params.amountPaid) || 0));
  const balanceDue = Math.max(0, round2(grandTotal - amountPaid));

  let paymentStatus: PaymentStatus = 'unpaid';
  if (grandTotal > 0 && balanceDue <= 0.01) {
    paymentStatus = 'paid';
  } else if (amountPaid > 0) {
    paymentStatus = 'partially_paid';
  }

  return {
    subtotal,
    discount,
    additionalCharges,
    transportCharges,
    taxPercent,
    taxAmount,
    grandTotal,
    amountPaid,
    balanceDue,
    paymentStatus,
  };
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function sanitizeIdSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
}

export function normalizePhoneForWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppMessage(invoice: Invoice, businessName: string): string {
  return [
    `Hello ${invoice.customerName},`,
    '',
    `Your invoice from ${businessName} is ready.`,
    '',
    `Invoice No: ${invoice.invoiceNumber}`,
    `Date: ${formatDateDisplay(invoice.invoiceDate)}`,
    `Total Amount: ₹${formatNumberIN(invoice.grandTotal)}`,
    `Paid: ₹${formatNumberIN(invoice.amountPaid)}`,
    `Balance Due: ₹${formatNumberIN(invoice.balanceDue)}`,
    '',
    'Please find your invoice PDF attached.',
    '',
    'Thank you for your business!',
  ].join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = normalizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function clampString(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}
