import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '../firebase';
import {
  DEFAULT_SETTINGS,
  FIELD_LIMITS,
  STARTER_MATERIALS,
  type BusinessSettings,
  type Customer,
  type Invoice,
  type InvoiceLineItem,
  type Material,
  type PaymentMethod,
  type PaymentRecord,
} from '../types';
import {
  clampString,
  computeInvoiceTotals,
  generateSafeId,
  round2,
  sanitizeIdSegment,
} from '../utils/format';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('AUTH_REQUIRED');
  return uid;
}

export function buildLockId(uid: string, invoiceNumber: string): string {
  const cleaned = sanitizeIdSegment(invoiceNumber.toLowerCase());
  const base = `${uid}_${cleaned}`;
  return base.slice(0, 128);
}

export async function loadSettings(uid: string): Promise<BusinessSettings> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const d = snap.data() as Partial<BusinessSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...d,
        ownerId: uid,
      };
    }
    return { ...DEFAULT_SETTINGS, ownerId: uid };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveSettings(
  updates: Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const uid = requireUid();
  const docRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  const cleanPayload = {
    ownerId: uid,
    businessName: clampString(updates.businessName, FIELD_LIMITS.businessName) || DEFAULT_SETTINGS.businessName,
    headerMantra: clampString(updates.headerMantra, FIELD_LIMITS.headerMantra),
    businessSubtitle: clampString(updates.businessSubtitle, FIELD_LIMITS.businessSubtitle),
    tagline: clampString(updates.tagline, FIELD_LIMITS.tagline),
    mobile: clampString(updates.mobile, FIELD_LIMITS.businessMobile),
    address: clampString(updates.address, FIELD_LIMITS.address),
    gstin: clampString(updates.gstin, FIELD_LIMITS.gstin),
    signatureText: clampString(updates.signatureText, FIELD_LIMITS.signatureText),
    signatureImageUrl: clampString(updates.signatureImageUrl, FIELD_LIMITS.url),
    logoLeftUrl: clampString(updates.logoLeftUrl, FIELD_LIMITS.url),
    logoRightUrl: clampString(updates.logoRightUrl, FIELD_LIMITS.url),
    invoicePrefix: clampString(updates.invoicePrefix, FIELD_LIMITS.invoicePrefix),
    nextInvoiceNumber: Math.max(1, Math.min(9999999, Math.floor(Number(updates.nextInvoiceNumber) || 1))),
    defaultLanguage: updates.defaultLanguage === 'gu' ? 'gu' : 'en',
    defaultPaymentTerms: clampString(updates.defaultPaymentTerms, FIELD_LIMITS.notes),
    defaultTaxPercent: Math.max(0, Math.min(100, round2(Number(updates.defaultTaxPercent) || 0))),
  };
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        businessName: cleanPayload.businessName,
        headerMantra: cleanPayload.headerMantra,
        businessSubtitle: cleanPayload.businessSubtitle,
        tagline: cleanPayload.tagline,
        mobile: cleanPayload.mobile,
        address: cleanPayload.address,
        gstin: cleanPayload.gstin,
        signatureText: cleanPayload.signatureText,
        signatureImageUrl: cleanPayload.signatureImageUrl,
        logoLeftUrl: cleanPayload.logoLeftUrl,
        logoRightUrl: cleanPayload.logoRightUrl,
        invoicePrefix: cleanPayload.invoicePrefix,
        nextInvoiceNumber: cleanPayload.nextInvoiceNumber,
        defaultLanguage: cleanPayload.defaultLanguage,
        defaultPaymentTerms: cleanPayload.defaultPaymentTerms,
        defaultTaxPercent: cleanPayload.defaultTaxPercent,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function uploadBusinessImage(file: File, kind: 'logoLeft' | 'logoRight' | 'signature'): Promise<string> {
  const uid = requireUid();
  const safeName = `${kind}_${Date.now()}.${(file.name.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '')}`;
  const storageRef = ref(storage, `users/${uid}/branding/${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type || 'image/png' });
  return getDownloadURL(storageRef);
}

// Customers
export async function saveCustomer(
  data: {
    name: string;
    mobile: string;
    address: string;
    villageOrCity: string;
    gstin: string;
  },
  existingId?: string,
): Promise<string> {
  const uid = requireUid();
  const id = existingId || generateSafeId('cust');
  const docRef = doc(db, 'customers', id);
  const path = `customers/${id}`;
  const base = {
    name: clampString(data.name, FIELD_LIMITS.businessName),
    mobile: clampString(data.mobile, FIELD_LIMITS.mobile),
    address: clampString(data.address, FIELD_LIMITS.address),
    villageOrCity: clampString(data.villageOrCity, FIELD_LIMITS.villageOrCity),
    gstin: clampString(data.gstin, FIELD_LIMITS.gstin),
  };
  if (!base.name) throw new Error('Customer name is required');
  try {
    if (existingId) {
      await updateDoc(docRef, {
        ...base,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...base,
        totalPurchases: 0,
        totalPaid: 0,
        balanceDue: 0,
        invoiceCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCustomer(customerId: string): Promise<void> {
  requireUid();
  const path = `customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'customers', customerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Helper to recompute customer financial aggregates from their invoices
async function syncCustomerAggregates(uid: string, customerId: string): Promise<void> {
  try {
    const cRef = doc(db, 'customers', customerId);
    const cSnap = await getDoc(cRef);
    if (!cSnap.exists()) return;
    const invSnap = await getDocs(
      query(
        collection(db, 'invoices'),
        where('ownerId', '==', uid),
        where('customerId', '==', customerId),
        limit(500),
      ),
    );
    let totalPurchases = 0;
    let totalPaid = 0;
    let balanceDue = 0;
    let invoiceCount = 0;
    invSnap.forEach((s) => {
      const inv = s.data() as Invoice;
      if (inv.status === 'active') {
        totalPurchases += Number(inv.grandTotal) || 0;
        totalPaid += Number(inv.amountPaid) || 0;
        balanceDue += Number(inv.balanceDue) || 0;
        invoiceCount += 1;
      }
    });
    await updateDoc(cRef, {
      totalPurchases: Math.max(0, round2(totalPurchases)),
      totalPaid: Math.max(0, round2(totalPaid)),
      balanceDue: Math.max(0, round2(balanceDue)),
      invoiceCount,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customers/${customerId}`);
  }
}

// Materials
export async function saveMaterial(
  data: {
    name: string;
    nameGu: string;
    defaultUnit: string;
    defaultRate: number;
    isActive: boolean;
  },
  existingId?: string,
): Promise<string> {
  const uid = requireUid();
  const id = existingId || generateSafeId('mat');
  const docRef = doc(db, 'materials', id);
  const path = `materials/${id}`;
  const clean = {
    name: clampString(data.name, FIELD_LIMITS.materialName),
    nameGu: clampString(data.nameGu, FIELD_LIMITS.materialNameGu),
    defaultUnit: clampString(data.defaultUnit, FIELD_LIMITS.unit) || 'Brass',
    defaultRate: Math.max(0, round2(Number(data.defaultRate) || 0)),
    isActive: Boolean(data.isActive),
  };
  if (!clean.name) throw new Error('Material name is required');
  try {
    if (existingId) {
      await updateDoc(docRef, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeMaterial(materialId: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'materials', materialId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `materials/${materialId}`);
  }
}

export async function loadStarterMaterials(existingNames: string[]): Promise<number> {
  const uid = requireUid();
  const lowerSet = new Set(existingNames.map((n) => n.toLowerCase().trim()));
  const batch = writeBatch(db);
  let added = 0;
  for (const item of STARTER_MATERIALS) {
    if (lowerSet.has(item.name.toLowerCase())) continue;
    const id = generateSafeId('mat');
    batch.set(doc(db, 'materials', id), {
      ownerId: uid,
      name: item.name,
      nameGu: item.nameGu,
      defaultUnit: item.defaultUnit,
      defaultRate: item.defaultRate,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    added += 1;
  }
  if (added === 0) return 0;
  try {
    await batch.commit();
    return added;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'materials');
  }
}

// Invoices
export interface CreateInvoiceInput {
  invoiceNumber: string;
  invoiceNumberNumeric: number;
  customerMode: 'existing' | 'new';
  customerId?: string;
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
  discount: number;
  additionalCharges: number;
  transportCharges: number;
  taxPercent: number;
  amountPaid: number;
  initialPaymentMethod?: PaymentMethod;
  initialPaymentNotes?: string;
}

export async function createInvoiceAtomic(
  input: CreateInvoiceInput,
  currentSettings: BusinessSettings,
): Promise<{ invoiceId: string; customerId: string; invoice: Invoice }> {
  const uid = requireUid();
  const invoiceNumber = clampString(input.invoiceNumber, FIELD_LIMITS.invoiceNumber);
  if (!invoiceNumber) throw new Error('Invoice number is required');

  const sanitizedItems: InvoiceLineItem[] = input.items
    .filter((it) => it.name.trim().length > 0)
    .slice(0, FIELD_LIMITS.maxLineItems)
    .map((it) => {
      const qty = Math.max(0, round2(Number(it.quantity) || 0));
      const rate = Math.max(0, round2(Number(it.rate) || 0));
      return {
        id: it.id || generateSafeId('li'),
        ...(it.materialId ? { materialId: it.materialId } : {}),
        name: clampString(it.name, FIELD_LIMITS.materialName),
        quantity: qty,
        unit: clampString(it.unit, FIELD_LIMITS.unit) || 'Brass',
        rate,
        amount: round2(qty * rate),
      };
    });
  if (sanitizedItems.length === 0) {
    throw new Error('At least one material item is required');
  }

  const totals = computeInvoiceTotals({
    items: sanitizedItems,
    discount: input.discount,
    additionalCharges: input.additionalCharges,
    transportCharges: input.transportCharges,
    taxPercent: input.taxPercent,
    amountPaid: input.amountPaid,
  });

  const lockId = buildLockId(uid, invoiceNumber);
  const lockRef = doc(db, 'invoiceNumbers', lockId);
  const invoiceId = generateSafeId('inv');
  const invoiceRef = doc(db, 'invoices', invoiceId);
  const customerId =
    input.customerMode === 'existing' && input.customerId
      ? input.customerId
      : generateSafeId('cust');
  const customerRef = doc(db, 'customers', customerId);
  const settingsRef = doc(db, 'users', uid);

  const invoiceData = {
    ownerId: uid,
    invoiceNumber,
    invoiceNumberNumeric: Math.max(0, Math.floor(Number(input.invoiceNumberNumeric) || 0)),
    customerId,
    customerName: clampString(input.customerName, FIELD_LIMITS.businessName),
    customerMobile: clampString(input.customerMobile, FIELD_LIMITS.mobile),
    customerAddress: clampString(input.customerAddress, FIELD_LIMITS.address),
    customerVillage: clampString(input.customerVillage, FIELD_LIMITS.villageOrCity),
    customerGstin: clampString(input.customerGstin, FIELD_LIMITS.gstin),
    invoiceDate: clampString(input.invoiceDate, 20),
    deliveryDate: clampString(input.deliveryDate, 20),
    deliveryLocation: clampString(input.deliveryLocation, FIELD_LIMITS.deliveryLocation),
    vehicleNumber: clampString(input.vehicleNumber, FIELD_LIMITS.vehicleNumber),
    description: clampString(input.description, FIELD_LIMITS.description),
    items: sanitizedItems,
    subtotal: totals.subtotal,
    discount: totals.discount,
    additionalCharges: totals.additionalCharges,
    transportCharges: totals.transportCharges,
    taxPercent: totals.taxPercent,
    taxAmount: totals.taxAmount,
    grandTotal: totals.grandTotal,
    amountPaid: totals.amountPaid,
    balanceDue: totals.balanceDue,
    paymentStatus: totals.paymentStatus,
    status: 'active' as const,
    cancelReason: '',
  };

  try {
    await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        throw new Error('DUPLICATE_INVOICE_NUMBER');
      }
      const settingsSnap = await tx.get(settingsRef);
      const custSnap = await tx.get(customerRef);

      if (input.customerMode === 'new' || !custSnap.exists()) {
        tx.set(customerRef, {
          ownerId: uid,
          name: invoiceData.customerName,
          mobile: invoiceData.customerMobile,
          address: invoiceData.customerAddress,
          villageOrCity: invoiceData.customerVillage,
          gstin: invoiceData.customerGstin,
          totalPurchases: 0,
          totalPaid: 0,
          balanceDue: 0,
          invoiceCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(lockRef, {
        ownerId: uid,
        invoiceId,
        invoiceNumber,
        createdAt: serverTimestamp(),
      });

      tx.set(invoiceRef, {
        ...invoiceData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (totals.amountPaid > 0) {
        const payId = generateSafeId('pay');
        tx.set(doc(db, 'payments', payId), {
          ownerId: uid,
          invoiceId,
          invoiceNumber,
          customerId,
          customerName: invoiceData.customerName,
          amount: totals.amountPaid,
          paymentDate: invoiceData.invoiceDate,
          method: input.initialPaymentMethod || 'cash',
          notes: clampString(input.initialPaymentNotes || 'Initial payment on invoice', FIELD_LIMITS.notes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const nextNum = Math.max(
        (currentSettings.nextInvoiceNumber || 1) + (input.invoiceNumberNumeric >= (currentSettings.nextInvoiceNumber || 1) ? 1 : 0),
        input.invoiceNumberNumeric + 1,
      );

      if (settingsSnap.exists()) {
        tx.update(settingsRef, {
          nextInvoiceNumber: nextNum,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(settingsRef, {
          ...DEFAULT_SETTINGS,
          ...currentSettings,
          ownerId: uid,
          nextInvoiceNumber: nextNum,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    await syncCustomerAggregates(uid, customerId);
    return {
      invoiceId,
      customerId,
      invoice: { id: invoiceId, ...invoiceData },
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'DUPLICATE_INVOICE_NUMBER') {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `invoices/${invoiceId}`);
  }
}

export async function updateInvoiceDetails(
  existingInvoice: Invoice,
  input: Omit<CreateInvoiceInput, 'invoiceNumber' | 'invoiceNumberNumeric' | 'customerMode' | 'amountPaid'>,
): Promise<void> {
  const uid = requireUid();
  const sanitizedItems: InvoiceLineItem[] = input.items
    .filter((it) => it.name.trim().length > 0)
    .slice(0, FIELD_LIMITS.maxLineItems)
    .map((it) => {
      const qty = Math.max(0, round2(Number(it.quantity) || 0));
      const rate = Math.max(0, round2(Number(it.rate) || 0));
      return {
        id: it.id || generateSafeId('li'),
        ...(it.materialId ? { materialId: it.materialId } : {}),
        name: clampString(it.name, FIELD_LIMITS.materialName),
        quantity: qty,
        unit: clampString(it.unit, FIELD_LIMITS.unit) || 'Brass',
        rate,
        amount: round2(qty * rate),
      };
    });
  if (sanitizedItems.length === 0) {
    throw new Error('At least one material item is required');
  }

  const totals = computeInvoiceTotals({
    items: sanitizedItems,
    discount: input.discount,
    additionalCharges: input.additionalCharges,
    transportCharges: input.transportCharges,
    taxPercent: input.taxPercent,
    amountPaid: existingInvoice.amountPaid,
  });

  const nextCustomerId = input.customerId || existingInvoice.customerId;
  try {
    await updateDoc(doc(db, 'invoices', existingInvoice.id), {
      customerId: nextCustomerId,
      customerName: clampString(input.customerName, FIELD_LIMITS.businessName),
      customerMobile: clampString(input.customerMobile, FIELD_LIMITS.mobile),
      customerAddress: clampString(input.customerAddress, FIELD_LIMITS.address),
      customerVillage: clampString(input.customerVillage, FIELD_LIMITS.villageOrCity),
      customerGstin: clampString(input.customerGstin, FIELD_LIMITS.gstin),
      invoiceDate: clampString(input.invoiceDate, 20),
      deliveryDate: clampString(input.deliveryDate, 20),
      deliveryLocation: clampString(input.deliveryLocation, FIELD_LIMITS.deliveryLocation),
      vehicleNumber: clampString(input.vehicleNumber, FIELD_LIMITS.vehicleNumber),
      description: clampString(input.description, FIELD_LIMITS.description),
      items: sanitizedItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      additionalCharges: totals.additionalCharges,
      transportCharges: totals.transportCharges,
      taxPercent: totals.taxPercent,
      taxAmount: totals.taxAmount,
      grandTotal: totals.grandTotal,
      balanceDue: totals.balanceDue,
      paymentStatus: totals.paymentStatus,
      updatedAt: serverTimestamp(),
    });
    await syncCustomerAggregates(uid, existingInvoice.customerId);
    if (nextCustomerId !== existingInvoice.customerId) {
      await syncCustomerAggregates(uid, nextCustomerId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${existingInvoice.id}`);
  }
}

export async function cancelInvoiceRecord(invoice: Invoice, reason: string): Promise<void> {
  const uid = requireUid();
  try {
    await updateDoc(doc(db, 'invoices', invoice.id), {
      status: 'cancelled',
      paymentStatus: 'cancelled',
      cancelReason: clampString(reason || 'Cancelled by user', FIELD_LIMITS.cancelReason),
      balanceDue: 0,
      updatedAt: serverTimestamp(),
    });
    await syncCustomerAggregates(uid, invoice.customerId);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoice.id}`);
  }
}

// Payments
export async function recordPayment(params: {
  invoice: Invoice;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
}): Promise<string> {
  const uid = requireUid();
  const amount = round2(Number(params.amount) || 0);
  if (amount <= 0) throw new Error('Payment amount must be greater than zero');
  const payId = generateSafeId('pay');
  const newPaid = round2((Number(params.invoice.amountPaid) || 0) + amount);
  const newBalance = Math.max(0, round2((Number(params.invoice.grandTotal) || 0) - newPaid));
  const paymentStatus = newBalance <= 0.01 ? 'paid' : 'partially_paid';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', payId), {
      ownerId: uid,
      invoiceId: params.invoice.id,
      invoiceNumber: params.invoice.invoiceNumber,
      customerId: params.invoice.customerId,
      customerName: params.invoice.customerName,
      amount,
      paymentDate: clampString(params.paymentDate, 20),
      method: params.method,
      notes: clampString(params.notes, FIELD_LIMITS.notes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'invoices', params.invoice.id), {
      amountPaid: newPaid,
      balanceDue: newBalance,
      paymentStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await syncCustomerAggregates(uid, params.invoice.customerId);
    return payId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${payId}`);
  }
}

export async function removePayment(payment: PaymentRecord, invoice: Invoice | undefined): Promise<void> {
  const uid = requireUid();
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'payments', payment.id));
    if (invoice && invoice.status === 'active') {
      const nextPaid = Math.max(0, round2((Number(invoice.amountPaid) || 0) - (Number(payment.amount) || 0)));
      const nextBalance = Math.max(0, round2((Number(invoice.grandTotal) || 0) - nextPaid));
      const nextStatus =
        nextBalance <= 0.01 && invoice.grandTotal > 0
          ? 'paid'
          : nextPaid > 0
            ? 'partially_paid'
            : 'unpaid';
      batch.update(doc(db, 'invoices', invoice.id), {
        amountPaid: nextPaid,
        balanceDue: nextBalance,
        paymentStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await syncCustomerAggregates(uid, payment.customerId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `payments/${payment.id}`);
  }
}

// Backup & Restore
export interface BackupBundle {
  exportedAt: string;
  version: number;
  settings: BusinessSettings;
  customers: Customer[];
  materials: Material[];
  invoices: Invoice[];
  payments: PaymentRecord[];
}

export async function restoreFromBackup(bundle: BackupBundle): Promise<void> {
  const uid = requireUid();
  try {
    const chunkedWrite = async (ops: Array<(batch: ReturnType<typeof writeBatch>) => void>) => {
      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        ops.slice(i, i + 400).forEach((fn) => fn(batch));
        await batch.commit();
      }
    };

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    for (const c of bundle.customers || []) {
      const id = sanitizeIdSegment(c.id) || generateSafeId('cust');
      ops.push((b) =>
        b.set(doc(db, 'customers', id), {
          ownerId: uid,
          name: clampString(c.name, FIELD_LIMITS.businessName),
          mobile: clampString(c.mobile, FIELD_LIMITS.mobile),
          address: clampString(c.address, FIELD_LIMITS.address),
          villageOrCity: clampString(c.villageOrCity, FIELD_LIMITS.villageOrCity),
          gstin: clampString(c.gstin, FIELD_LIMITS.gstin),
          totalPurchases: Math.max(0, round2(Number(c.totalPurchases) || 0)),
          totalPaid: Math.max(0, round2(Number(c.totalPaid) || 0)),
          balanceDue: Math.max(0, round2(Number(c.balanceDue) || 0)),
          invoiceCount: Math.max(0, Math.floor(Number(c.invoiceCount) || 0)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }

    for (const m of bundle.materials || []) {
      const id = sanitizeIdSegment(m.id) || generateSafeId('mat');
      ops.push((b) =>
        b.set(doc(db, 'materials', id), {
          ownerId: uid,
          name: clampString(m.name, FIELD_LIMITS.materialName),
          nameGu: clampString(m.nameGu, FIELD_LIMITS.materialNameGu),
          defaultUnit: clampString(m.defaultUnit, FIELD_LIMITS.unit) || 'Brass',
          defaultRate: Math.max(0, round2(Number(m.defaultRate) || 0)),
          isActive: Boolean(m.isActive),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }

    await chunkedWrite(ops);

    const invOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const inv of bundle.invoices || []) {
      const id = sanitizeIdSegment(inv.id) || generateSafeId('inv');
      const lockId = buildLockId(uid, inv.invoiceNumber);
      invOps.push((b) =>
        b.set(doc(db, 'invoiceNumbers', lockId), {
          ownerId: uid,
          invoiceId: id,
          invoiceNumber: clampString(inv.invoiceNumber, FIELD_LIMITS.invoiceNumber),
          createdAt: serverTimestamp(),
        }),
      );
      invOps.push((b) =>
        b.set(doc(db, 'invoices', id), {
          ownerId: uid,
          invoiceNumber: clampString(inv.invoiceNumber, FIELD_LIMITS.invoiceNumber),
          invoiceNumberNumeric: Math.max(0, Math.floor(Number(inv.invoiceNumberNumeric) || 0)),
          customerId: sanitizeIdSegment(inv.customerId),
          customerName: clampString(inv.customerName, FIELD_LIMITS.businessName),
          customerMobile: clampString(inv.customerMobile, FIELD_LIMITS.mobile),
          customerAddress: clampString(inv.customerAddress, FIELD_LIMITS.address),
          customerVillage: clampString(inv.customerVillage, FIELD_LIMITS.villageOrCity),
          customerGstin: clampString(inv.customerGstin, FIELD_LIMITS.gstin),
          invoiceDate: clampString(inv.invoiceDate, 20),
          deliveryDate: clampString(inv.deliveryDate, 20),
          deliveryLocation: clampString(inv.deliveryLocation, FIELD_LIMITS.deliveryLocation),
          vehicleNumber: clampString(inv.vehicleNumber, FIELD_LIMITS.vehicleNumber),
          description: clampString(inv.description, FIELD_LIMITS.description),
          items: (inv.items || []).slice(0, FIELD_LIMITS.maxLineItems),
          subtotal: Math.max(0, round2(Number(inv.subtotal) || 0)),
          discount: Math.max(0, round2(Number(inv.discount) || 0)),
          additionalCharges: Math.max(0, round2(Number(inv.additionalCharges) || 0)),
          transportCharges: Math.max(0, round2(Number(inv.transportCharges) || 0)),
          taxPercent: Math.max(0, Math.min(100, round2(Number(inv.taxPercent) || 0))),
          taxAmount: Math.max(0, round2(Number(inv.taxAmount) || 0)),
          grandTotal: Math.max(0, round2(Number(inv.grandTotal) || 0)),
          amountPaid: Math.max(0, round2(Number(inv.amountPaid) || 0)),
          balanceDue: Math.max(0, round2(Number(inv.balanceDue) || 0)),
          paymentStatus: inv.paymentStatus || 'unpaid',
          status: inv.status || 'active',
          cancelReason: clampString(inv.cancelReason, FIELD_LIMITS.cancelReason),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }
    await chunkedWrite(invOps);

    const payOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const p of bundle.payments || []) {
      const id = sanitizeIdSegment(p.id) || generateSafeId('pay');
      payOps.push((b) =>
        b.set(doc(db, 'payments', id), {
          ownerId: uid,
          invoiceId: sanitizeIdSegment(p.invoiceId),
          invoiceNumber: clampString(p.invoiceNumber, FIELD_LIMITS.invoiceNumber),
          customerId: sanitizeIdSegment(p.customerId),
          customerName: clampString(p.customerName, FIELD_LIMITS.businessName),
          amount: Math.max(0.01, round2(Number(p.amount) || 0.01)),
          paymentDate: clampString(p.paymentDate, 20),
          method: p.method || 'cash',
          notes: clampString(p.notes, FIELD_LIMITS.notes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }
    await chunkedWrite(payOps);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'backup_restore');
  }
}
