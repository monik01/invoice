import type { Invoice, InvoiceLineItem, PaymentStatus } from '../types';

/**
 * Exact integer-paise arithmetic helpers to avoid IEEE-754 floating-point drift
 * (e.g. 0.1 + 0.2 === 0.30000000000000004, 1.005 * 100 === 100.49999999999999).
 */
export function roundDecimal(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  // Shift via exponential notation to round half-away-from-zero reliably without binary float bias.
  const shifted = Number(`${abs}e${decimals}`);
  if (!Number.isFinite(shifted)) {
    return Math.round(value * factor) / factor;
  }
  const rounded = Math.round(shifted);
  return sign * Number(`${rounded}e-${decimals}`);
}

export function toPaise(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = roundDecimal(value, 2);
  const shifted = Number(`${Math.abs(rounded)}e2`);
  const sign = rounded < 0 ? -1 : 1;
  return sign * Math.round(shifted);
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return roundDecimal(paise / 100, 2);
}

export function round2(n: number): number {
  return roundDecimal(n, 2);
}

export function addMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) + toPaise(b));
}

export function subMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export function mulQtyRate(quantity: number, rate: number): number {
  const q = Number.isFinite(quantity) ? roundDecimal(quantity, 4) : 0;
  const r = Number.isFinite(rate) ? toPaise(rate) : 0;
  // Scale quantity to 1e4 integer units so (qtyScaled * ratePaise) stays exact integer math.
  const qScaled = Math.round(Number(`${Math.abs(q)}e4`)) * (q < 0 ? -1 : 1);
  const paise = Math.round((qScaled * r) / 10000);
  return fromPaise(paise);
}

export function percentOfMoney(amount: number, percent: number): number {
  const basePaise = toPaise(amount);
  const pct = Number.isFinite(percent) ? roundDecimal(percent, 4) : 0;
  const pctScaled = Math.round(Number(`${Math.abs(pct)}e4`)) * (pct < 0 ? -1 : 1);
  // amount * (percent / 100) => basePaise * pctScaled / 1_000_000
  const taxPaise = Math.round((basePaise * pctScaled) / 1_000_000);
  return fromPaise(taxPaise);
}

export function formatINR(value: number, showDecimals = false): string {
  const safe = Number.isFinite(value) ? fromPaise(toPaise(value)) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatNumberIN(value: number): string {
  const safe = Number.isFinite(value) ? fromPaise(toPaise(value)) : 0;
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
  const subtotalPaise = params.items.reduce((sumPaise, item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    return sumPaise + toPaise(mulQtyRate(qty, rate));
  }, 0);

  const discountPaise = Math.max(0, toPaise(Number(params.discount) || 0));
  const additionalPaise = Math.max(0, toPaise(Number(params.additionalCharges) || 0));
  const transportPaise = Math.max(0, toPaise(Number(params.transportCharges) || 0));
  const taxablePaise = Math.max(0, subtotalPaise - discountPaise + additionalPaise + transportPaise);

  const taxPercent = Math.min(100, Math.max(0, round2(Number(params.taxPercent) || 0)));
  const taxPaise = toPaise(percentOfMoney(fromPaise(taxablePaise), taxPercent));
  const grandTotalPaise = taxablePaise + taxPaise;
  const amountPaidPaise = Math.max(0, toPaise(Number(params.amountPaid) || 0));
  const balanceDuePaise = Math.max(0, grandTotalPaise - amountPaidPaise);

  let paymentStatus: PaymentStatus = 'unpaid';
  if (grandTotalPaise > 0 && balanceDuePaise === 0) {
    paymentStatus = 'paid';
  } else if (amountPaidPaise > 0) {
    paymentStatus = 'partially_paid';
  }

  return {
    subtotal: fromPaise(subtotalPaise),
    discount: fromPaise(discountPaise),
    additionalCharges: fromPaise(additionalPaise),
    transportCharges: fromPaise(transportPaise),
    taxPercent,
    taxAmount: fromPaise(taxPaise),
    grandTotal: fromPaise(grandTotalPaise),
    amountPaid: fromPaise(amountPaidPaise),
    balanceDue: fromPaise(balanceDuePaise),
    paymentStatus,
  };
}

export function sanitizeIdSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60);
}

export function generateSafeId(prefix: string): string {
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    rand = Math.random().toString(36).slice(2, 10);
  }
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
}

export function generateIdempotencyKey(prefix = 'req'): string {
  return generateSafeId(prefix).slice(0, 80);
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
