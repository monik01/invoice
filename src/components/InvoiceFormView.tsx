import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Loader2, Plus, Share2, Trash2 } from 'lucide-react';
import { translations } from '../i18n';
import type { CreateInvoiceInput } from '../services/db';
import {
  STANDARD_UNITS,
  type BusinessSettings,
  type Customer,
  type Invoice,
  type InvoiceLineItem,
  type Language,
  type Material,
  type PaymentMethod,
} from '../types';
import {
  computeInvoiceTotals,
  formatINR,
  generateIdempotencyKey,
  generateSafeId,
  mulQtyRate,
  todayISO,
  toPaise,
} from '../utils/format';

interface InvoiceFormViewProps {
  settings: BusinessSettings;
  customers: Customer[];
  materials: Material[];
  language: Language;
  editingInvoice: Invoice | null;
  onSaveCreate: (input: CreateInvoiceInput, openShareAfter: boolean) => Promise<void>;
  onSaveEdit: (
    existing: Invoice,
    input: Omit<CreateInvoiceInput, 'invoiceNumber' | 'invoiceNumberNumeric' | 'customerMode' | 'amountPaid'>,
    openShareAfter: boolean,
  ) => Promise<void>;
  onPreviewDraft: (draft: Invoice) => void;
  onCancelEdit: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const makeEmptyRow = (): InvoiceLineItem => ({
  id: generateSafeId('li'),
  name: '',
  quantity: 1,
  unit: 'Brass',
  rate: 0,
  amount: 0,
});

export const InvoiceFormView: React.FC<InvoiceFormViewProps> = ({
  settings,
  customers,
  materials,
  language,
  editingInvoice,
  onSaveCreate,
  onSaveEdit,
  onPreviewDraft,
  onCancelEdit,
  onDirtyChange,
}) => {
  const t = translations[language];
  const isEditing = Boolean(editingInvoice);
  const activeMaterials = useMemo(() => materials.filter((m) => m.isActive), [materials]);

  const defaultInvoiceNumber = editingInvoice
    ? editingInvoice.invoiceNumber
    : `${settings.invoicePrefix || ''}${settings.nextInvoiceNumber || 1}`;

  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>(
    editingInvoice ? 'existing' : customers.length > 0 ? 'existing' : 'new',
  );
  const [selectedCustomerId, setSelectedCustomerId] = useState(editingInvoice?.customerId || '');
  const [customerName, setCustomerName] = useState(editingInvoice?.customerName || '');
  const [customerMobile, setCustomerMobile] = useState(editingInvoice?.customerMobile || '');
  const [customerAddress, setCustomerAddress] = useState(editingInvoice?.customerAddress || '');
  const [customerVillage, setCustomerVillage] = useState(editingInvoice?.customerVillage || '');
  const [customerGstin, setCustomerGstin] = useState(editingInvoice?.customerGstin || '');

  const [invoiceNumber, setInvoiceNumber] = useState(defaultInvoiceNumber);
  const [invoiceDate, setInvoiceDate] = useState(editingInvoice?.invoiceDate || todayISO());
  const [deliveryDate, setDeliveryDate] = useState(editingInvoice?.deliveryDate || todayISO());
  const [deliveryLocation, setDeliveryLocation] = useState(editingInvoice?.deliveryLocation || '');
  const [vehicleNumber, setVehicleNumber] = useState(editingInvoice?.vehicleNumber || '');
  const [description, setDescription] = useState(editingInvoice?.description || '');

  const [items, setItems] = useState<InvoiceLineItem[]>(
    editingInvoice?.items?.length ? editingInvoice.items.map((x) => ({ ...x })) : [makeEmptyRow()],
  );
  const [discount, setDiscount] = useState(editingInvoice?.discount ?? 0);
  const [additionalCharges, setAdditionalCharges] = useState(editingInvoice?.additionalCharges ?? 0);
  const [transportCharges, setTransportCharges] = useState(editingInvoice?.transportCharges ?? 0);
  const [taxPercent, setTaxPercent] = useState(
    editingInvoice ? editingInvoice.taxPercent : settings.defaultTaxPercent || 0,
  );
  const [amountPaid, setAmountPaid] = useState(editingInvoice?.amountPaid ?? 0);
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<PaymentMethod>('cash');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef(generateIdempotencyKey('inv'));

  const initialSnapshotRef = useRef(
    JSON.stringify({
      customerName: editingInvoice?.customerName || '',
      customerMobile: editingInvoice?.customerMobile || '',
      customerAddress: editingInvoice?.customerAddress || '',
      customerVillage: editingInvoice?.customerVillage || '',
      customerGstin: editingInvoice?.customerGstin || '',
      deliveryLocation: editingInvoice?.deliveryLocation || '',
      vehicleNumber: editingInvoice?.vehicleNumber || '',
      description: editingInvoice?.description || '',
      items: (editingInvoice?.items?.length ? editingInvoice.items : []).map((x) => ({
        name: x.name,
        quantity: x.quantity,
        unit: x.unit,
        rate: x.rate,
      })),
      discount: editingInvoice?.discount ?? 0,
      additionalCharges: editingInvoice?.additionalCharges ?? 0,
      transportCharges: editingInvoice?.transportCharges ?? 0,
      taxPercent: editingInvoice ? editingInvoice.taxPercent : settings.defaultTaxPercent || 0,
      amountPaid: editingInvoice?.amountPaid ?? 0,
    }),
  );

  const isDirty = useMemo(() => {
    const currentItems = items
      .filter((x) => x.name.trim().length > 0 || x.rate > 0 || x.quantity !== 1)
      .map((x) => ({ name: x.name, quantity: x.quantity, unit: x.unit, rate: x.rate }));
    const currentSnapshot = JSON.stringify({
      customerName,
      customerMobile,
      customerAddress,
      customerVillage,
      customerGstin,
      deliveryLocation,
      vehicleNumber,
      description,
      items: currentItems,
      discount,
      additionalCharges,
      transportCharges,
      taxPercent,
      amountPaid,
    });
    return currentSnapshot !== initialSnapshotRef.current;
  }, [
    customerName,
    customerMobile,
    customerAddress,
    customerVillage,
    customerGstin,
    deliveryLocation,
    vehicleNumber,
    description,
    items,
    discount,
    additionalCharges,
    transportCharges,
    taxPercent,
    amountPaid,
  ]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const totals = useMemo(
    () =>
      computeInvoiceTotals({
        items,
        discount,
        additionalCharges,
        transportCharges,
        taxPercent,
        amountPaid,
      }),
    [items, discount, additionalCharges, transportCharges, taxPercent, amountPaid],
  );

  const handleSelectExistingCustomer = (id: string) => {
    setSelectedCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustomerName(c.name);
      setCustomerMobile(c.mobile);
      setCustomerAddress(c.address);
      setCustomerVillage(c.villageOrCity);
      setCustomerGstin(c.gstin);
    }
  };

  const handleSelectMaterial = (rowId: string, materialId: string) => {
    const mat = materials.find((m) => m.id === materialId);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (!mat) {
          return { ...row, materialId: undefined };
        }
        const rate = mat.defaultRate || 0;
        return {
          ...row,
          materialId: mat.id,
          name: language === 'gu' && mat.nameGu ? mat.nameGu : mat.name,
          unit: mat.defaultUnit || 'Brass',
          rate,
          amount: mulQtyRate(Number(row.quantity) || 0, rate),
        };
      }),
    );
  };

  const updateRow = (rowId: string, patch: Partial<InvoiceLineItem>) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const next = { ...row, ...patch };
        next.amount = mulQtyRate(Number(next.quantity) || 0, Number(next.rate) || 0);
        return next;
      }),
    );
  };

  const addRow = () => {
    if (items.length >= 30) return;
    setItems((prev) => [...prev, makeEmptyRow()]);
  };

  const removeRow = (rowId: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== rowId) : prev));
  };

  const buildDraftInvoice = (): Invoice => ({
    id: editingInvoice?.id || 'draft_preview',
    ownerId: settings.ownerId,
    invoiceNumber: invoiceNumber.trim() || defaultInvoiceNumber,
    invoiceNumberNumeric: parseInt(invoiceNumber.replace(/\D/g, ''), 10) || settings.nextInvoiceNumber || 1,
    customerId: selectedCustomerId || 'draft_customer',
    customerName: customerName.trim(),
    customerMobile: customerMobile.trim(),
    customerAddress: customerAddress.trim(),
    customerVillage: customerVillage.trim(),
    customerGstin: customerGstin.trim(),
    invoiceDate,
    deliveryDate,
    deliveryLocation: deliveryLocation.trim(),
    vehicleNumber: vehicleNumber.trim(),
    description: description.trim(),
    items: items.filter((i) => i.name.trim().length > 0),
    ...totals,
    status: editingInvoice?.status || 'active',
    cancelReason: editingInvoice?.cancelReason || '',
  });

  const handleSubmit = async (openShareAfter: boolean) => {
    if (submittingRef.current) return;
    setError('');
    if (!customerName.trim()) {
      setError('Please enter or select a customer name.');
      return;
    }
    const validItems = items.filter((i) => i.name.trim().length > 0);
    if (validItems.length === 0) {
      setError('Please add at least one material item.');
      return;
    }
    if (!invoiceNumber.trim()) {
      setError('Please enter an invoice number.');
      return;
    }
    if (!isEditing && toPaise(amountPaid) > toPaise(totals.grandTotal)) {
      setError(`Initial amount paid cannot exceed grand total (${formatINR(totals.grandTotal)}).`);
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    try {
      if (isEditing && editingInvoice) {
        await onSaveEdit(
          editingInvoice,
          {
            customerId: selectedCustomerId || editingInvoice.customerId,
            customerName,
            customerMobile,
            customerAddress,
            customerVillage,
            customerGstin,
            invoiceDate,
            deliveryDate,
            deliveryLocation,
            vehicleNumber,
            description,
            items: validItems,
            discount,
            additionalCharges,
            transportCharges,
            taxPercent,
          },
          openShareAfter,
        );
      } else {
        const numeric = parseInt(invoiceNumber.replace(/\D/g, ''), 10) || settings.nextInvoiceNumber || 1;
        await onSaveCreate(
          {
            idempotencyKey: idempotencyKeyRef.current,
            invoiceNumber,
            invoiceNumberNumeric: numeric,
            customerMode,
            customerId: customerMode === 'existing' ? selectedCustomerId : undefined,
            customerName,
            customerMobile,
            customerAddress,
            customerVillage,
            customerGstin,
            invoiceDate,
            deliveryDate,
            deliveryLocation,
            vehicleNumber,
            description,
            items: validItems,
            discount,
            additionalCharges,
            transportCharges,
            taxPercent,
            amountPaid,
            initialPaymentMethod,
          },
          openShareAfter,
        );
      }
      onDirtyChange?.(false);
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_INVOICE_NUMBER') {
        setError(t.invoiceForm.duplicateError);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to save invoice. Your entries have been kept.');
      }
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {isEditing ? `${t.invoiceForm.editTitle} · ${editingInvoice?.invoiceNumber}` : t.invoiceForm.title}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {isEditing && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t.common.cancel}
            </button>
          )}
          <button
            type="button"
            onClick={() => onPreviewDraft(buildDraftInvoice())}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Eye className="w-4 h-4" />
            <span>{t.invoiceForm.previewPdf}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* Customer & Invoice Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer Details Card */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.invoiceForm.customerDetails}</h2>
            {!isEditing && (
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCustomerMode('existing')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    customerMode === 'existing' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t.invoiceForm.existingCustomer}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerMode('new');
                    setSelectedCustomerId('');
                    setCustomerName('');
                    setCustomerMobile('');
                    setCustomerAddress('');
                    setCustomerVillage('');
                    setCustomerGstin('');
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    customerMode === 'new' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t.invoiceForm.newCustomer}
                </button>
              </div>
            )}
          </div>

          {customerMode === 'existing' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.selectCustomer}
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => handleSelectExistingCustomer(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              >
                <option value="">— {t.invoiceForm.selectCustomer} —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.villageOrCity ? `(${c.villageOrCity})` : ''} {c.mobile ? `· ${c.mobile}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.customerName} *
              </label>
              <input
                type="text"
                maxLength={120}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer or site name"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.mobileNumber}
              </label>
              <input
                type="tel"
                maxLength={25}
                value={customerMobile}
                onChange={(e) => setCustomerMobile(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.villageOrCity}
              </label>
              <input
                type="text"
                maxLength={100}
                value={customerVillage}
                onChange={(e) => setCustomerVillage(e.target.value)}
                placeholder="Village / City"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.address}
              </label>
              <input
                type="text"
                maxLength={300}
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Street, landmark, area"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.gstin} ({t.common.optional})
              </label>
              <input
                type="text"
                maxLength={30}
                value={customerGstin}
                onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                placeholder="Optional GSTIN"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>
          </div>
        </section>

        {/* Invoice Details Card */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.invoiceForm.invoiceDetails}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.invoiceNumber} *
              </label>
              <input
                type="text"
                maxLength={40}
                disabled={isEditing}
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono tabular-nums disabled:bg-slate-100 dark:disabled:bg-slate-800 dark:bg-slate-800 disabled:text-slate-500 dark:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.vehicleNumber}
              </label>
              <input
                type="text"
                maxLength={40}
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                placeholder="e.g. GJ-06-AB-1234"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.invoiceDate}
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.deliveryDate}
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.deliveryLocation}
              </label>
              <input
                type="text"
                maxLength={200}
                value={deliveryLocation}
                onChange={(e) => setDeliveryLocation(e.target.value)}
                placeholder="Site address or village"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.invoiceForm.description} ({t.common.optional})
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Delivery remarks, load notes, or instructions..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Material Line Items Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.invoiceForm.materialDetails}</h2>
          <button
            type="button"
            onClick={addRow}
            disabled={items.length >= 30}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.invoiceForm.addRow}</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {/* Desktop header labels */}
          <div className="hidden md:grid md:grid-cols-12 gap-3 px-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            <div className="col-span-4">{t.invoiceForm.materialName}</div>
            <div className="col-span-2">{t.invoiceForm.quantity}</div>
            <div className="col-span-2">{t.invoiceForm.unit}</div>
            <div className="col-span-2">{t.invoiceForm.rate} (₹)</div>
            <div className="col-span-2 text-right">{t.invoiceForm.lineTotal}</div>
          </div>

          {items.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start md:items-center pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0"
            >
              <div className="md:col-span-4 space-y-1.5">
                {activeMaterials.length > 0 && (
                  <select
                    value={row.materialId || ''}
                    onChange={(e) => handleSelectMaterial(row.id, e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                  >
                    <option value="">{t.invoiceForm.customMaterial}</option>
                    {activeMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.nameGu ? `/ ${m.nameGu}` : ''} — ₹{m.defaultRate}/{m.defaultUnit}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  maxLength={100}
                  value={row.name}
                  onChange={(e) => updateRow(row.id, { name: e.target.value })}
                  placeholder={t.invoiceForm.materialName}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                />
              </div>

              <div className="grid grid-cols-3 md:contents gap-2">
                <div className="md:col-span-2">
                  <label className="block md:hidden text-xs text-slate-500 dark:text-slate-400 mb-1">{t.invoiceForm.quantity}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.quantity}
                    onChange={(e) => updateRow(row.id, { quantity: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block md:hidden text-xs text-slate-500 dark:text-slate-400 mb-1">{t.invoiceForm.unit}</label>
                  <input
                    list={`units_${row.id}`}
                    maxLength={30}
                    value={row.unit}
                    onChange={(e) => updateRow(row.id, { unit: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                  />
                  <datalist id={`units_${row.id}`}>
                    {STANDARD_UNITS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>

                <div className="md:col-span-2">
                  <label className="block md:hidden text-xs text-slate-500 dark:text-slate-400 mb-1">{t.invoiceForm.rate}</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.rate}
                    onChange={(e) => updateRow(row.id, { rate: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatINR(row.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  disabled={items.length <= 1}
                  className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30 rounded-lg"
                  aria-label="Remove row"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Calculations & Action Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Additional Charges & Payment */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {t.invoiceForm.discount} (₹)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {t.invoiceForm.transportCharges} (₹)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={transportCharges}
              onChange={(e) => setTransportCharges(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {t.invoiceForm.additionalCharges} (₹)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={additionalCharges}
              onChange={(e) => setAdditionalCharges(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {t.invoiceForm.taxPercent}
            </label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={taxPercent}
              onChange={(e) => setTaxPercent(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          {!isEditing && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {t.invoiceForm.amountPaid} (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {t.payments.paymentMethod}
                </label>
                <select
                  value={initialPaymentMethod}
                  onChange={(e) => setInitialPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                >
                  <option value="cash">{t.payments.methods.cash}</option>
                  <option value="upi">{t.payments.methods.upi}</option>
                  <option value="bank_transfer">{t.payments.methods.bank_transfer}</option>
                  <option value="other">{t.payments.methods.other}</option>
                </select>
              </div>
            </>
          )}
        </section>

        {/* Live Totals Summary */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>{t.invoiceForm.subtotal}</span>
              <span className="tabular-nums font-medium">{formatINR(totals.subtotal)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.invoiceForm.discount}</span>
                <span className="tabular-nums">-{formatINR(totals.discount)}</span>
              </div>
            )}
            {totals.transportCharges > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.invoiceForm.transportCharges}</span>
                <span className="tabular-nums">{formatINR(totals.transportCharges)}</span>
              </div>
            )}
            {totals.additionalCharges > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.invoiceForm.additionalCharges}</span>
                <span className="tabular-nums">{formatINR(totals.additionalCharges)}</span>
              </div>
            )}
            {totals.taxAmount > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.invoiceForm.taxAmount} ({totals.taxPercent}%)</span>
                <span className="tabular-nums">{formatINR(totals.taxAmount)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between text-lg font-bold text-slate-900 dark:text-slate-100">
              <span>{t.invoiceForm.grandTotal}</span>
              <span className="tabular-nums">{formatINR(totals.grandTotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-emerald-700 dark:text-emerald-400">
              <span>{t.invoiceForm.amountPaid}</span>
              <span className="tabular-nums font-medium">{formatINR(totals.amountPaid)}</span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-amber-700 dark:text-amber-400">
              <span>{t.invoiceForm.balanceDue}</span>
              <span className="tabular-nums">{formatINR(totals.balanceDue)}</span>
            </div>
          </div>

          <div className="pt-3 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit(false)}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEditing ? t.invoiceForm.updateInvoice : t.invoiceForm.saveInvoice}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit(true)}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>{t.invoiceForm.saveAndShare}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
