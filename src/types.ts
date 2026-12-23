import type { Timestamp } from 'firebase/firestore';

export type Language = 'en' | 'gu';

export type NavPage =
  | 'dashboard'
  | 'create-invoice'
  | 'customers'
  | 'materials'
  | 'invoices'
  | 'payments'
  | 'outstanding'
  | 'reports'
  | 'settings';

export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'other';
export type PaymentStatus = 'paid' | 'partially_paid' | 'unpaid' | 'cancelled';
export type InvoiceStatus = 'active' | 'cancelled';

export const STANDARD_UNITS = ['Brass', 'Ton', 'CFT', 'KG', 'Piece', 'Load'] as const;

export const DEFAULT_TEMPLATE_ASSETS = {
  base: '/assets/template/invoice_base.png',
  logoLeft: '/assets/template/ganesh_logo.png',
  logoRight: '/assets/template/kc_patel_badge.png',
  watermarks: '/assets/template/watermarks.png',
  thankYou: '/assets/template/thank_you.png',
} as const;

// Validation limits synced verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  businessName: 120,
  headerMantra: 80,
  businessSubtitle: 120,
  tagline: 200,
  mobile: 25,
  businessMobile: 40,
  address: 300,
  villageOrCity: 100,
  gstin: 30,
  signatureText: 80,
  invoicePrefix: 20,
  invoiceNumber: 40,
  deliveryLocation: 200,
  vehicleNumber: 40,
  description: 500,
  materialName: 100,
  materialNameGu: 120,
  unit: 30,
  notes: 300,
  cancelReason: 300,
  maxLineItems: 30,
  url: 500,
} as const;

export interface BusinessSettings {
  ownerId: string;
  businessName: string;
  headerMantra: string;
  businessSubtitle: string;
  tagline: string;
  mobile: string;
  address: string;
  gstin: string;
  signatureText: string;
  signatureImageUrl: string;
  logoLeftUrl: string;
  logoRightUrl: string;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  defaultLanguage: Language;
  defaultPaymentTerms: string;
  defaultTaxPercent: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  mobile: string;
  address: string;
  villageOrCity: string;
  gstin: string;
  totalPurchases: number;
  totalPaid: number;
  balanceDue: number;
  invoiceCount: number;
  isArchived?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Material {
  id: string;
  ownerId: string;
  name: string;
  nameGu: string;
  defaultUnit: string;
  defaultRate: number;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface InvoiceLineItem {
  id: string;
  materialId?: string;
  name: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  invoiceNumberNumeric: number;
  customerId: string;
  customerName: string;
  customerMobile: string;
  customerAddress: string;
  customerVillage: string;
  customerGstin: string;
  invoiceDate: string;
  deliveryDate: string;
  deliveryLocation: string;
  vehicleNumber: string;
  description: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  additionalCharges: number;
  transportCharges: number;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
  status: InvoiceStatus;
  cancelReason: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type PaymentEntryType = 'payment' | 'refund';
export type PaymentRecordStatus = 'active' | 'voided';

export interface PaymentRecord {
  id: string;
  ownerId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
  entryType?: PaymentEntryType;
  status?: PaymentRecordStatus;
  voidReason?: string;
  voidedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_SETTINGS: Omit<BusinessSettings, 'ownerId'> = {
  businessName: 'Kirit C. Patel',
  headerMantra: 'ॐ गणेशाय नमः:',
  businessSubtitle: 'Building Material Supply',
  tagline: 'White & Black Sand, Bricks, Metals, Waste and Carting',
  mobile: '9824061159',
  address: '',
  gstin: '',
  signatureText: 'K.C.Patel',
  signatureImageUrl: '',
  logoLeftUrl: DEFAULT_TEMPLATE_ASSETS.logoLeft,
  logoRightUrl: DEFAULT_TEMPLATE_ASSETS.logoRight,
  invoicePrefix: '',
  nextInvoiceNumber: 1,
  defaultLanguage: 'en',
  defaultPaymentTerms: 'Payment due on delivery.',
  defaultTaxPercent: 0,
};

export const STARTER_MATERIALS: Array<{
  name: string;
  nameGu: string;
  defaultUnit: string;
  defaultRate: number;
}> = [
  { name: 'White Sand', nameGu: 'સફેદ રેતી', defaultUnit: 'Brass', defaultRate: 0 },
  { name: 'Black Sand', nameGu: 'કાળી રેતી', defaultUnit: 'Brass', defaultRate: 0 },
  { name: 'Kapchi', nameGu: 'કપચી', defaultUnit: 'Brass', defaultRate: 0 },
  { name: 'Gravel', nameGu: 'ગ્રેવલ', defaultUnit: 'Ton', defaultRate: 0 },
  { name: 'Charu', nameGu: 'ચારુ', defaultUnit: 'Brass', defaultRate: 0 },
  { name: 'Bricks', nameGu: 'ઈંટો', defaultUnit: 'Piece', defaultRate: 0 },
];
