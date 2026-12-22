import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import { translations } from '../i18n';
import { downloadBlob, generateInvoicePdfFromElement } from '../services/pdf';
import type { BusinessSettings, Invoice, Language } from '../types';
import { buildWhatsAppMessage, buildWhatsAppUrl } from '../utils/format';
import { InvoiceTemplate } from './InvoiceTemplate';

interface InvoicePreviewModalProps {
  invoice: Invoice;
  settings: BusinessSettings;
  language: Language;
  initialMode?: 'preview' | 'whatsapp';
  onClose: () => void;
}

export const InvoicePreviewModal: React.FC<InvoicePreviewModalProps> = ({
  invoice,
  settings,
  language,
  initialMode = 'preview',
  onClose,
}) => {
  const t = translations[language];
  const offscreenRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<'preview' | 'whatsapp'>(initialMode);
  const [scale, setScale] = useState(0.65);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pdfReady, setPdfReady] = useState<{ blob: Blob; file: File; filename: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const waMessage = buildWhatsAppMessage(invoice, settings.businessName);
  const waUrl = buildWhatsAppUrl(invoice.customerMobile, waMessage);

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    pdfReady !== null &&
    navigator.canShare({ files: [pdfReady.file] });

  useEffect(() => {
    const updateScale = () => {
      const w = previewContainerRef.current?.clientWidth || window.innerWidth - 48;
      const maxW = Math.min(w - 24, 794);
      setScale(Math.max(0.32, Math.min(1, maxW / 794)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [mode]);

  useEffect(() => {
    setPdfReady(null);
    setStatusNote('');
    setErrorMsg('');
  }, [invoice, settings, language]);

  const ensurePdf = async () => {
    if (pdfReady) return pdfReady;
    if (!offscreenRef.current) throw new Error('Invoice template is not ready');
    setBusy(true);
    setErrorMsg('');
    try {
      const result = await generateInvoicePdfFromElement(offscreenRef.current, invoice.invoiceNumber);
      const bundle = { blob: result.blob, file: result.file, filename: result.filename };
      setPdfReady(bundle);
      return bundle;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate PDF';
      setErrorMsg(message);
      throw err;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialMode === 'whatsapp' && !pdfReady && offscreenRef.current) {
      void ensurePdf().catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  const handleDownloadPdf = async () => {
    try {
      const result = await ensurePdf();
      downloadBlob(result.blob, result.filename);
      setStatusNote(`Saved ${result.filename}`);
    } catch {
      // handled in errorMsg
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleOpenWhatsAppTab = async () => {
    try {
      setMode('whatsapp');
      await ensurePdf();
    } catch {
      // handled
    }
  };

  const handleNativeShare = async () => {
    try {
      const result = await ensurePdf();
      if (navigator.canShare && navigator.canShare({ files: [result.file] })) {
        await navigator.share({
          files: [result.file],
          title: `Invoice ${invoice.invoiceNumber}`,
          text: waMessage,
        });
        setStatusNote('Opened device share sheet with PDF file.');
      } else {
        downloadBlob(result.blob, result.filename);
        setStatusNote('Direct file share not supported here. PDF downloaded for manual attachment.');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open share sheet.');
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(waMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusNote('Select and copy the message text manually.');
    }
  };

  return (
    <>
      {/* Hidden true-size A4 node mounted at origin for reliable PDF capture and window.print() */}
      <div
        className="print-only-sheet"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
          zIndex: -1,
          background: '#ffffff',
        }}
      >
        <InvoiceTemplate ref={offscreenRef} invoice={invoice} settings={settings} language={language} />
      </div>

      {/* Modal Overlay */}
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 no-print">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {mode === 'whatsapp' ? t.whatsapp.modalTitle : `Invoice ${invoice.invoiceNumber}`}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline truncate">
                {invoice.customerName}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setMode('preview')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'preview' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  A4 Preview
                </button>
                <button
                  type="button"
                  onClick={() => void handleOpenWhatsAppTab()}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mode === 'whatsapp' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.common.shareWhatsApp}
                </button>
              </div>

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t.common.print}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 whitespace-nowrap"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>{t.common.downloadPdf}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="px-6 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400">
              {errorMsg}
            </div>
          )}
          {statusNote && (
            <div className="px-6 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
              {statusNote}
            </div>
          )}

          {/* Body */}
          {mode === 'preview' ? (
            <div
              ref={previewContainerRef}
              className="flex-1 overflow-auto bg-slate-200/70 dark:bg-slate-800 p-4 sm:p-6 flex justify-center"
            >
              <div
                style={{
                  width: `${Math.round(794 * scale)}px`,
                  height: `${Math.round(1123 * scale)}px`,
                  flexShrink: 0,
                  boxShadow: '0 8px 30px rgba(15,23,42,0.14)',
                  background: '#ffffff',
                }}
              >
                <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: '794px', height: '1123px' }}>
                  <InvoiceTemplate invoice={invoice} settings={settings} language={language} />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: Message & Action Buttons */}
              <div className="space-y-4">
                <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <p className="font-medium text-slate-900 dark:text-slate-100 mb-1">{t.whatsapp.step1Hint}</p>
                  <p>{t.whatsapp.honestNote}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.whatsapp.messagePreview}
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleCopyMessage()}
                      className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy Text'}</span>
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={waMessage}
                    rows={12}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-200 font-sans focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    disabled={busy}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                    <span>{t.whatsapp.shareNativePdf}</span>
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleDownloadPdf()}
                      disabled={busy}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Download className="w-4 h-4" />
                      <span>{t.whatsapp.downloadPdfFirst}</span>
                    </button>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{t.whatsapp.openWhatsAppChat}</span>
                    </a>
                  </div>

                  {!canShareFiles && pdfReady && (
                    <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-lg px-3 py-2">
                      {t.whatsapp.nativeUnavailable}
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Compact A4 Visual Check */}
              <div className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col items-center justify-start gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {pdfReady ? `PDF Ready: ${pdfReady.filename} (${Math.max(1, Math.round(pdfReady.blob.size / 1024))} KB)` : 'Preparing A4 PDF...'}
                </span>
                <div
                  style={{
                    width: `${Math.round(794 * 0.42)}px`,
                    height: `${Math.round(1123 * 0.42)}px`,
                    boxShadow: '0 4px 16px rgba(15,23,42,0.12)',
                    background: '#fff',
                  }}
                >
                  <div style={{ transform: 'scale(0.42)', transformOrigin: 'top left', width: '794px', height: '1123px' }}>
                    <InvoiceTemplate invoice={invoice} settings={settings} language={language} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
