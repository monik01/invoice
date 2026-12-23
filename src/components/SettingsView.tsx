import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Moon, RotateCcw, Sun, Upload } from 'lucide-react';
import { translations } from '../i18n';
import { uploadBusinessImage, type BackupBundle } from '../services/db';
import {
  DEFAULT_TEMPLATE_ASSETS,
  type BusinessSettings,
  type Customer,
  type Invoice,
  type Language,
  type Material,
  type PaymentRecord,
} from '../types';
import { downloadBlob } from '../services/pdf';

interface SettingsViewProps {
  settings: BusinessSettings;
  customers: Customer[];
  materials: Material[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  language: Language;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onChangeLanguage: (lang: Language) => void;
  onSaveSettings: (updates: Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onRestoreBackup: (bundle: BackupBundle) => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  customers,
  materials,
  invoices,
  payments,
  language,
  theme,
  onToggleTheme,
  onChangeLanguage,
  onSaveSettings,
  onRestoreBackup,
  onDirtyChange,
}) => {
  const t = translations[language];
  const [form, setForm] = useState<Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'>>({
    businessName: settings.businessName,
    headerMantra: settings.headerMantra,
    businessSubtitle: settings.businessSubtitle,
    tagline: settings.tagline,
    mobile: settings.mobile,
    address: settings.address,
    gstin: settings.gstin,
    signatureText: settings.signatureText,
    signatureImageUrl: settings.signatureImageUrl,
    logoLeftUrl: settings.logoLeftUrl,
    logoRightUrl: settings.logoRightUrl,
    invoicePrefix: settings.invoicePrefix,
    nextInvoiceNumber: settings.nextInvoiceNumber,
    defaultLanguage: settings.defaultLanguage,
    defaultPaymentTerms: settings.defaultPaymentTerms,
    defaultTaxPercent: settings.defaultTaxPercent,
  });

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pendingRestore, setPendingRestore] = useState<BackupBundle | null>(null);
  const [restoring, setRestoring] = useState(false);

  const savedSnapshotRef = useRef(JSON.stringify(form));
  const isDirty = useMemo(() => JSON.stringify(form) !== savedSnapshotRef.current, [form]);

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

  const handleUpload = async (file: File | undefined, kind: 'logoLeft' | 'logoRight' | 'signature') => {
    if (!file) return;
    setUploading(kind);
    setError('');
    try {
      const url = await uploadBusinessImage(file, kind);
      setForm((prev) => ({
        ...prev,
        ...(kind === 'logoLeft' ? { logoLeftUrl: url } : {}),
        ...(kind === 'logoRight' ? { logoRightUrl: url } : {}),
        ...(kind === 'signature' ? { signatureImageUrl: url } : {}),
      }));
      setMessage('Image uploaded. Click Save Settings to apply.');
    } catch (err) {
      setError(err instanceof Error ? `Upload failed: ${err.message}` : 'Upload failed.');
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await onSaveSettings(form);
      savedSnapshotRef.current = JSON.stringify(form);
      onDirtyChange?.(false);
      onChangeLanguage(form.defaultLanguage);
      setMessage(t.settings.savedMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    const bundle: BackupBundle = {
      exportedAt: new Date().toISOString(),
      version: 1,
      settings,
      customers,
      materials,
      invoices,
      payments,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `KCP_Billing_Backup_${new Date().toISOString().slice(0, 10)}.json`);
  };

  const handleRestoreFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupBundle;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.invoices)) {
        throw new Error('Invalid backup file format.');
      }
      setPendingRestore(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read backup file.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || restoring) return;
    setRestoring(true);
    setError('');
    setMessage('');
    try {
      await onRestoreBackup(pendingRestore);
      setPendingRestore(null);
      setMessage('Backup restored successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore backup.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl pb-8">
      <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.settings.title}</h1>

      {message && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 rounded-lg px-4 py-2.5 text-sm">
          {message}
        </div>
      )}
      {error && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 rounded-lg px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {/* Business Profile */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.settings.businessProfile}</h2>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  logoLeftUrl: DEFAULT_TEMPLATE_ASSETS.logoLeft,
                  logoRightUrl: DEFAULT_TEMPLATE_ASSETS.logoRight,
                  signatureImageUrl: '',
                }))
              }
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.settings.resetTemplateLogos}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.businessName}</label>
              <input type="text" required maxLength={120} value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.headerMantra}</label>
              <input type="text" maxLength={80} value={form.headerMantra} onChange={(e) => setForm({ ...form, headerMantra: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.businessSubtitle}</label>
              <input type="text" maxLength={120} value={form.businessSubtitle} onChange={(e) => setForm({ ...form, businessSubtitle: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.contactNumber}</label>
              <input type="text" maxLength={40} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.tagline}</label>
              <input type="text" maxLength={200} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.businessAddress}</label>
              <input type="text" maxLength={300} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.gstin}</label>
              <input type="text" maxLength={30} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.signatureText}</label>
              <input type="text" maxLength={80} value={form.signatureText} onChange={(e) => setForm({ ...form, signatureText: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>
          </div>

          {/* Branding Images */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">{t.settings.uploadLogoLeft}</span>
              <div className="flex items-center gap-3">
                <img src={form.logoLeftUrl || DEFAULT_TEMPLATE_ASSETS.logoLeft} alt="Left logo" className="w-12 h-12 object-contain border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 p-0.5" />
                <label className="cursor-pointer px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg">
                  {uploading === 'logoLeft' ? 'Uploading...' : 'Change'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0], 'logoLeft')} />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">{t.settings.uploadLogoRight}</span>
              <div className="flex items-center gap-3">
                <img src={form.logoRightUrl || DEFAULT_TEMPLATE_ASSETS.logoRight} alt="Right emblem" className="w-12 h-12 object-contain border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 p-0.5" />
                <label className="cursor-pointer px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg">
                  {uploading === 'logoRight' ? 'Uploading...' : 'Change'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0], 'logoRight')} />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">{t.settings.uploadSignature}</span>
              <div className="flex items-center gap-3">
                <div className="w-20 h-12 flex items-center justify-center border border-slate-200 dark:border-slate-800 rounded-lg bg-[#ffeed3] px-2 overflow-hidden">
                  {form.signatureImageUrl ? (
                    <img src={form.signatureImageUrl} alt="Signature" className="max-h-10 object-contain" />
                  ) : (
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">{form.signatureText || 'Signature'}</span>
                  )}
                </div>
                <label className="cursor-pointer px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg">
                  {uploading === 'signature' ? 'Uploading...' : 'Upload'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0], 'signature')} />
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* Invoice & Language Configuration */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.settings.invoiceConfiguration}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.invoicePrefix}</label>
              <input type="text" maxLength={20} value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} placeholder="e.g. KCP-" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-mono focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.nextInvoiceNumber}</label>
              <input type="number" min={1} value={form.nextInvoiceNumber} onChange={(e) => setForm({ ...form, nextInvoiceNumber: Number(e.target.value) || 1 })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.defaultTaxPercent}</label>
              <input type="number" min={0} max={100} step="0.01" value={form.defaultTaxPercent} onChange={(e) => setForm({ ...form, defaultTaxPercent: Number(e.target.value) || 0 })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.defaultLanguage}</label>
              <select
                value={form.defaultLanguage}
                onChange={(e) => {
                  const lang = e.target.value as Language;
                  setForm({ ...form, defaultLanguage: lang });
                  onChangeLanguage(lang);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              >
                <option value="en">English</option>
                <option value="gu">ગુજરાતી (Gujarati)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.settings.defaultPaymentTerms}</label>
            <input type="text" maxLength={300} value={form.defaultPaymentTerms} onChange={(e) => setForm({ ...form, defaultPaymentTerms: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-slate-900 dark:focus:border-slate-400" />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t.settings.saveSettings}</span>
            </button>
          </div>
        </section>
      </form>

      {/* Appearance / Theme Toggle */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {language === 'gu' ? 'થીમ (લાઇટ / ડાર્ક મોડ)' : 'Appearance'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'gu'
              ? 'આખા એપ માટે ડાર્ક અથવા લાઇટ થીમ પસંદ કરો. બિલ PDF હંમેશા સફેદ A4 કાગળ પર જ રહેશે.'
              : 'Switch the app between light and dark theme. Printable A4 PDF invoices always stay crisp white.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          <span>{theme === 'dark' ? (language === 'gu' ? 'લાઇટ મોડ' : 'Light Mode') : (language === 'gu' ? 'ડાર્ક મોડ' : 'Dark Mode')}</span>
        </button>
      </section>

      {/* Backup & Restore */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.settings.backupRestore}</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">{t.settings.restoreNote}</p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4" />
            <span>{t.settings.downloadBackup}</span>
          </button>

          <label className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{t.settings.restoreBackup}</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                void handleRestoreFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </section>

      {pendingRestore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Confirm Backup Restore</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              This will restore {pendingRestore.customers?.length || 0} customers, {pendingRestore.materials?.length || 0} materials, {pendingRestore.invoices?.length || 0} invoices, and {pendingRestore.payments?.length || 0} payment records. Download a fresh backup of your current data first if you have unsaved records.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={restoring}
                onClick={() => setPendingRestore(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleConfirmRestore()}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-60"
              >
                {restoring && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Restore Backup</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
