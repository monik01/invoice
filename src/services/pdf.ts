import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const dataUrlCache = new Map<string, string>();
let cachedFontEmbedCSS: string | null = null;
let fontEmbedPromise: Promise<string> | null = null;

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function urlToDataUrl(url: string): Promise<string> {
  if (!url || url.startsWith('data:')) return url;
  const cached = dataUrlCache.get(url);
  if (cached) return cached;

  const res = await fetch(url, { mode: 'cors', credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Failed to load image: ${url}`);
  const blob = await res.blob();
  const dataUrl = await blobToDataUrl(blob);
  dataUrlCache.set(url, dataUrl);
  return dataUrl;
}

/**
 * Fetches Google Fonts CSS directly and inlines every referenced .woff2 file as a
 * base64 data URL so SVG <foreignObject> inside html-to-image always renders the
 * exact Great Vibes, Playfair Display, Plus Jakarta Sans, DM Sans, Devanagari,
 * and Gujarati fonts — never falling back to wider system fonts.
 */
async function buildGoogleFontEmbedCSS(): Promise<string> {
  if (cachedFontEmbedCSS !== null) return cachedFontEmbedCSS;
  if (fontEmbedPromise) return fontEmbedPromise;

  fontEmbedPromise = (async () => {
    const link = document.querySelector<HTMLLinkElement>('link[href*="fonts.googleapis.com/css2"]');
    const href = link?.href;
    if (!href) return '';

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    try {
      const cssRes = await fetch(href, { mode: 'cors', signal: controller.signal });
      if (!cssRes.ok) return '';
      let cssText = await cssRes.text();

      // Keep only subsets needed for English, Devanagari, and Gujarati invoices for fast embedding
      const skippedSubsets = /\/\*\s*(cyrillic|cyrillic-ext|greek|greek-ext|vietnamese|math)\s*\*\//i;
      const keptBlocks: string[] = [];
      const blockRegex = /(\/\*[^*]*\*\/\s*)?@font-face\s*\{[^}]*\}/g;
      let match: RegExpExecArray | null;
      while ((match = blockRegex.exec(cssText)) !== null) {
        const comment = match[1] || '';
        if (comment && skippedSubsets.test(comment)) continue;
        keptBlocks.push(match[0]);
      }
      if (keptBlocks.length > 0) {
        cssText = keptBlocks.join('\n');
      }

      const matches = Array.from(
        new Set(
          Array.from(cssText.matchAll(/url\((['"]?)(https:\/\/fonts\.gstatic\.com\/[^'")]+)\1\)/g)).map(
            (m) => m[2],
          ),
        ),
      );

      const urlToData = new Map<string, string>();
      await Promise.allSettled(
        matches.map(async (fontUrl) => {
          const cached = dataUrlCache.get(fontUrl);
          if (cached) {
            urlToData.set(fontUrl, cached);
            return;
          }
          const fontRes = await fetch(fontUrl, { mode: 'cors', signal: controller.signal });
          if (!fontRes.ok) return;
          const fontBlob = await fontRes.blob();
          const dataUrl = await blobToDataUrl(fontBlob);
          dataUrlCache.set(fontUrl, dataUrl);
          urlToData.set(fontUrl, dataUrl);
        }),
      );

      cssText = cssText.replace(
        /url\((['"]?)(https:\/\/fonts\.gstatic\.com\/[^'")]+)\1\)/g,
        (full, _quote, url) => {
          const inlined = urlToData.get(url);
          return inlined ? `url("${inlined}")` : full;
        },
      );

      if (urlToData.size > 0) {
        cachedFontEmbedCSS = cssText;
      }
      return cssText;
    } catch {
      return '';
    } finally {
      window.clearTimeout(timer);
      fontEmbedPromise = null;
    }
  })();

  return fontEmbedPromise;
}

async function waitForImagesAndInline(element: HTMLElement): Promise<() => void> {
  const imgs = Array.from(element.querySelectorAll('img'));
  const originals: Array<{ img: HTMLImageElement; src: string }> = [];

  await Promise.all(
    imgs.map(async (img) => {
      const currentSrc = img.getAttribute('src') || '';
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        });
      }
      // Inline same-origin template/asset images as data URLs so SVG foreignObject never drops them
      const isSameOrigin =
        currentSrc.startsWith('/') ||
        currentSrc.startsWith(window.location.origin);
      if (currentSrc && !currentSrc.startsWith('data:') && isSameOrigin) {
        try {
          const inlined = await urlToDataUrl(currentSrc);
          originals.push({ img, src: currentSrc });
          img.src = inlined;
        } catch {
          // Leave original src if fetch fails
        }
      }
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => undefined);
      }
    }),
  );

  return () => {
    for (const entry of originals) {
      entry.img.src = entry.src;
    }
  };
}

/**
 * Renders the exact A4 HTML invoice template node (preserving Gujarati/Devanagari
 * HarfBuzz shaping, custom fonts, exact logos, watermarks, borders, and peach fills)
 * into a crisp print-ready A4 jsPDF File object.
 */
export async function generateInvoicePdfFromElement(
  element: HTMLElement,
  invoiceNumber: string,
): Promise<{ pdf: jsPDF; blob: Blob; file: File; filename: string }> {
  // Wait for web fonts (including Gujarati, Devanagari, Playfair Display, Great Vibes) to finish loading
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const [restoreImages, fontEmbedCSS] = await Promise.all([
    waitForImagesAndInline(element),
    buildGoogleFontEmbedCSS(),
  ]);

  const baseOptions = {
    cacheBust: false,
    pixelRatio: 2.5,
    backgroundColor: '#ffffff',
    width: 794,
    height: 1123,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
      opacity: '1',
      visibility: 'visible',
    },
  };

  let dataUrl: string;
  try {
    if (fontEmbedCSS) {
      dataUrl = await toPng(element, { ...baseOptions, fontEmbedCSS });
    } else {
      try {
        dataUrl = await toPng(element, baseOptions);
      } catch {
        dataUrl = await toPng(element, { ...baseOptions, skipFonts: true });
      }
    }
  } finally {
    restoreImages();
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297, undefined, 'FAST');

  const safeNo = invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_') || 'invoice';
  const filename = `Invoice_${safeNo}.pdf`;
  const blob = pdf.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  return { pdf, blob, file, filename };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportTableToExcel(
  title: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string,
): void {
  const aoa = [[title], [], headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(14, h.length + 6) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportTableToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string,
): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pdf.setFontSize(16);
  pdf.setTextColor(15, 23, 42);
  pdf.text(title, 14, 18);
  pdf.setFontSize(10);
  pdf.setTextColor(100, 116, 139);
  pdf.text(subtitle, 14, 24);

  autoTable(pdf, {
    startY: 30,
    head: [headers],
    body: rows,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
