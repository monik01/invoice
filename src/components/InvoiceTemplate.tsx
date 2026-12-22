import React from 'react';
import { translations } from '../i18n';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATE_ASSETS,
  type BusinessSettings,
  type Invoice,
  type Language,
} from '../types';
import { formatDateDisplay, formatNumberIN } from '../utils/format';

interface InvoiceTemplateProps {
  invoice: Invoice;
  settings: BusinessSettings;
  language?: Language;
  id?: string;
}

function splitSubtitleLines(subtitle: string): string[] {
  const clean = (subtitle || 'Building Material Supply').trim();
  if (clean.includes('\n')) {
    return clean
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2);
  }
  if (clean.toLowerCase() === 'building material supply') {
    return ['Building', 'Material Supply'];
  }
  const words = clean.split(/\s+/);
  if (words.length >= 3) {
    return [words[0], words.slice(1).join(' ')];
  }
  return [clean];
}

function normalizeLegacyMantra(value?: string): string {
  const trimmed = (value ?? DEFAULT_SETTINGS.headerMantra).trim();
  if (trimmed === 'ॐ गणेशाय नम:' || trimmed === 'ॐ गणेशाय नमः') {
    return 'ॐ गणेशाय नमः:';
  }
  return trimmed;
}

function normalizeLegacyBusinessName(value?: string): string {
  const trimmed = (value || DEFAULT_SETTINGS.businessName).trim();
  if (trimmed === 'Kirit.C.Patel.' || trimmed === 'Kirit.C.Patel') {
    return 'Kirit C. Patel';
  }
  return trimmed;
}

function normalizeLegacyTagline(value?: string): string {
  const trimmed = (value ?? DEFAULT_SETTINGS.tagline).trim();
  return trimmed.replace(/\bMatels\b/g, 'Metals');
}

/**
 * Exact A4 (794 x 1123 px -> 210 x 297 mm) invoice built directly over the cleaned
 * master artwork (`/assets/template/invoice_base.png` derived from the uploaded PDF).
 *
 * Preserves both logos, Building / Material Supply heading, peach rounded header bar,
 * 4 vertical column dividers, faded tractor & dumper watermarks, bottom divider,
 * handwritten Thank you for visiting! script, peach Total pill, Mobile No:, Signature:,
 * and peach signature pill pixel-for-pixel while applying corrected text, punctuation,
 * individual typographic hierarchy, and dynamic invoice data.
 */
export const InvoiceTemplate = React.forwardRef<HTMLDivElement, InvoiceTemplateProps>(
  ({ invoice, settings, language = 'en', id }, ref) => {
    const t = translations[language].template;
    const isGu = language === 'gu';

    const customLogoLeft =
      settings.logoLeftUrl && settings.logoLeftUrl !== DEFAULT_TEMPLATE_ASSETS.logoLeft
        ? settings.logoLeftUrl
        : null;
    const customLogoRight =
      settings.logoRightUrl && settings.logoRightUrl !== DEFAULT_TEMPLATE_ASSETS.logoRight
        ? settings.logoRightUrl
        : null;

    const mantraText = normalizeLegacyMantra(settings.headerMantra);
    const businessNameText = normalizeLegacyBusinessName(settings.businessName);
    const subtitleText = (settings.businessSubtitle || DEFAULT_SETTINGS.businessSubtitle).trim();
    const isCustomSubtitle =
      subtitleText.toLowerCase() !== DEFAULT_SETTINGS.businessSubtitle.toLowerCase();
    const taglineText = normalizeLegacyTagline(settings.tagline);

    const invoiceNo = String(invoice.invoiceNumber || '')
      .replace(/\s+/g, ' ')
      .trim();

    const invoiceFontSize = invoiceNo.length > 12 ? '21px' : invoiceNo.length > 8 ? '25px' : '30px';
    const invoiceLetterSpacing = invoiceNo.length > 12 ? '0.09em' : invoiceNo.length > 8 ? '0.15em' : '0.24em';

    const hasExtras =
      invoice.discount > 0 ||
      invoice.additionalCharges > 0 ||
      invoice.transportCharges > 0 ||
      invoice.taxAmount > 0;

    const isCompactRows = invoice.items.length > 9;
    const rowMinHeight = isCompactRows ? '28px' : '36px';
    const descFontSize = isCompactRows ? '13px' : '15px';
    const metaFontSize = isCompactRows ? '12.5px' : '15px';

    return (
      <div
        ref={ref}
        id={id}
        data-invoice-sheet="true"
        style={{
          position: 'relative',
          width: '794px',
          height: '1123px',
          backgroundColor: '#ffffff',
          color: '#111827',
          fontFamily: '"DM Sans", "Noto Sans Gujarati", Arial, sans-serif',
          overflow: 'hidden',
          boxSizing: 'border-box',
          userSelect: 'none',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
          textAlign: 'left',
          lineHeight: 1.25,
        }}
      >
        {/* EXACT ORIGINAL TEMPLATE BASE ARTWORK (1654x2340 scaled crisply to 794x1123) */}
        <img
          src={DEFAULT_TEMPLATE_ASSETS.base}
          alt="Original invoice template"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '794px',
            height: '1123px',
            objectFit: 'fill',
            display: 'block',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />

        {/* OPTIONAL OVERRIDE: Custom Left Logo */}
        {customLogoLeft && (
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '26px',
              width: '180px',
              height: '182px',
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2,
            }}
          >
            <img
              src={customLogoLeft}
              alt="Custom left logo"
              style={{ maxWidth: '172px', maxHeight: '174px', objectFit: 'contain', display: 'block' }}
            />
          </div>
        )}

        {/* OPTIONAL OVERRIDE: Custom Right Logo */}
        {customLogoRight && (
          <div
            style={{
              position: 'absolute',
              top: '4px',
              left: '578px',
              width: '202px',
              height: '194px',
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2,
            }}
          >
            <img
              src={customLogoRight}
              alt="Custom right logo"
              style={{ maxWidth: '192px', maxHeight: '187px', objectFit: 'contain', display: 'block' }}
            />
          </div>
        )}

        {/* HEADER MANTRA: ॐ गणेशाय नमः: (single line, bold black with underline) */}
        {mantraText && (
          <div
            style={{
              position: 'absolute',
              top: '20px',
              left: '198px',
              right: '208px',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              zIndex: 2,
            }}
          >
            <span
              style={{
                display: 'inline-block',
                fontFamily: '"Noto Sans Devanagari", "Noto Sans Gujarati", serif',
                fontSize: mantraText.length > 18 ? '23px' : '28.5px',
                fontWeight: 700,
                color: '#000000',
                lineHeight: 1.2,
                borderBottom: '2.5px solid #000000',
                paddingBottom: '2px',
                whiteSpace: 'nowrap',
              }}
            >
              {mantraText}
            </span>
          </div>
        )}

        {/* PINK BUSINESS NAME: Kirit C. Patel (exact #df506b classic serif, ref midY=102.7) */}
        <div
          style={{
            position: 'absolute',
            top: '75px',
            left: '202px',
            right: '212px',
            textAlign: 'center',
            fontFamily: '"Playfair Display", "Noto Sans Gujarati", Georgia, serif',
            fontSize: businessNameText.length > 18 ? '32px' : '43px',
            fontWeight: 400,
            color: '#df506b',
            lineHeight: 1.12,
            letterSpacing: '0em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            zIndex: 2,
          }}
        >
          {businessNameText}
        </div>

        {/* OPTIONAL OVERRIDE: Custom Subtitle (default preserves exact original Building / Material Supply) */}
        {isCustomSubtitle && (
          <div
            style={{
              position: 'absolute',
              top: '126px',
              left: '210px',
              right: '216px',
              height: '86px',
              backgroundColor: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 2,
            }}
          >
            {splitSubtitleLines(subtitleText).map((line, i) => (
              <div
                key={i}
                style={{
                  fontFamily: '"Plus Jakarta Sans", "Noto Sans Gujarati", sans-serif',
                  fontSize: '25px',
                  fontWeight: 700,
                  fontStyle: 'italic',
                  color: '#000000',
                  lineHeight: '36px',
                  whiteSpace: 'nowrap',
                }}
              >
                {line}
              </div>
            ))}
          </div>
        )}

        {/* BUSINESS DESCRIPTION / TAGLINE: White & Black Sand, Bricks, Metals, Waste and Carting */}
        <div
          style={{
            position: 'absolute',
            top: '216px',
            left: '24px',
            right: '24px',
            textAlign: 'center',
            fontFamily: '"Playfair Display", "Noto Sans Gujarati", Georgia, serif',
            fontSize: taglineText.length > 56 ? '18.5px' : '21px',
            fontWeight: 500,
            color: '#000000',
            lineHeight: 1.2,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            zIndex: 2,
          }}
        >
          {taglineText}
        </div>

        {/* INVOICE NUMBER: original large, bold, wide-spaced uppercase (ref cap_h=24, midY=277.4) */}
        <div
          style={{
            position: 'absolute',
            top: '260px',
            left: '54px',
            right: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: invoice.status === 'cancelled' ? 'space-between' : 'flex-start',
            flexWrap: 'nowrap',
            gap: '12px',
            zIndex: 3,
          }}
        >
          <div
            style={{
              fontFamily: '"Plus Jakarta Sans", "Noto Sans Gujarati", "DM Sans", sans-serif',
              fontSize: invoiceFontSize,
              fontWeight: 700,
              color: '#3f3535',
              letterSpacing: invoiceLetterSpacing,
              lineHeight: '34px',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {`${t.invoice}: ${invoiceNo}`}
          </div>
          {invoice.status === 'cancelled' && (
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: '#b91c1c',
                border: '2px solid #b91c1c',
                padding: '2px 10px',
                letterSpacing: '0.1em',
                backgroundColor: '#fef2f2',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              CANCELLED
            </div>
          )}
        </div>

        {/* TO: LABEL (ref cap_h=21.6, midY=324.7) + CUSTOMER NAME (bold, matched scale) — no address/mobile printed */}
        <div
          style={{
            position: 'absolute',
            top: '309px',
            left: '36px',
            width: '430px',
            maxHeight: '62px',
            display: 'flex',
            alignItems: 'baseline',
            gap: '10px',
            overflow: 'hidden',
            boxSizing: 'border-box',
            zIndex: 3,
          }}
        >
          <span
            style={{
              fontFamily: '"DM Sans", "Noto Sans Gujarati", Arial, sans-serif',
              fontSize: '26px',
              fontWeight: 400,
              color: '#000000',
              lineHeight: '31px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {t.to}
          </span>
          <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
            <div
              style={{
                fontFamily: '"DM Sans", "Noto Sans Gujarati", Arial, sans-serif',
                fontSize: (invoice.customerName || '').length > 32 ? '17px' : '21px',
                fontWeight: 700,
                color: '#111827',
                lineHeight: '26px',
                wordBreak: 'break-word',
              }}
            >
              {invoice.customerName || ''}
            </div>
            {invoice.customerGstin?.trim() && (
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 400,
                  color: '#4b5563',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  marginTop: '1px',
                }}
              >
                GSTIN: {invoice.customerGstin.trim()}
              </div>
            )}
          </div>
        </div>

        {/* ISSUE DATE: bold label + matched bold date value (ref x=478.6, cap_h=16.3, midY=328.3) */}
        <div
          style={{
            position: 'absolute',
            top: '316px',
            left: '478px',
            right: '14px',
            maxHeight: '60px',
            overflow: 'hidden',
            zIndex: 3,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '7px',
              whiteSpace: 'nowrap',
            }}
          >
            <span
              style={{
                fontFamily: '"Plus Jakarta Sans", "Noto Sans Gujarati", sans-serif',
                fontSize: '19.5px',
                fontWeight: 700,
                color: '#3f3535',
                lineHeight: '24px',
              }}
            >
              {t.issueDate}
            </span>
            <span
              style={{
                fontFamily: '"Plus Jakarta Sans", "DM Sans", Arial, sans-serif',
                fontSize: '19.5px',
                fontWeight: 700,
                color: '#111827',
                lineHeight: '24px',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatDateDisplay(invoice.invoiceDate)}
            </span>
          </div>

          {(invoice.vehicleNumber?.trim() ||
            invoice.deliveryLocation?.trim() ||
            (invoice.deliveryDate && invoice.deliveryDate !== invoice.invoiceDate)) && (
            <div
              style={{
                fontSize: '10.5px',
                fontWeight: 400,
                color: '#4b5563',
                marginTop: '3px',
                lineHeight: 1.3,
              }}
            >
              {invoice.vehicleNumber?.trim() && <span>Vehicle: {invoice.vehicleNumber.trim()}</span>}
              {invoice.vehicleNumber?.trim() && invoice.deliveryLocation?.trim() && <span> &nbsp;|&nbsp; </span>}
              {invoice.deliveryLocation?.trim() && <span>Site: {invoice.deliveryLocation.trim()}</span>}
              {invoice.deliveryDate && invoice.deliveryDate !== invoice.invoiceDate && (
                <div>Delivery: {formatDateDisplay(invoice.deliveryDate)}</div>
              )}
            </div>
          )}
        </div>

        {/* TABLE HEADINGS inside exact preserved #ffe2b6 rounded pill (medium bold text) */}
        <div
          style={{
            position: 'absolute',
            top: '382px',
            left: '35px',
            right: '0px',
            height: '53px',
            zIndex: 2,
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '0px',
              width: '242px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: '"Plus Jakarta Sans", "Noto Sans Gujarati", sans-serif',
              fontSize: '15.5px',
              fontWeight: 700,
              color: '#3b322e',
            }}
          >
            {t.descriptions}
          </div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '324px',
              width: '104px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: '"Plus Jakarta Sans", "Noto Sans Gujarati", sans-serif',
              fontSize: '15.5px',
              fontWeight: 700,
              color: '#3b322e',
            }}
          >
            {t.price}
          </div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '443px',
              width: '110px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: '"Plus Jakarta Sans", "Noto Sans Gujarati", sans-serif',
              fontSize: '15.5px',
              fontWeight: 700,
              color: '#3b322e',
            }}
          >
            {t.qty}
          </div>
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '554px',
              width: '205px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: '"Plus Jakarta Sans", "Noto Sans Gujarati", sans-serif',
              fontSize: '15.5px',
              fontWeight: 700,
              color: '#3b322e',
            }}
          >
            {t.total}
          </div>
        </div>

        {/* DYNAMIC LINE ITEMS inside exact original 4-column table area (y=435..924px) */}
        <div
          style={{
            position: 'absolute',
            top: '435px',
            left: '0px',
            right: '0px',
            height: '489px',
            paddingTop: '14px',
            paddingBottom: '10px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            overflow: 'hidden',
            boxSizing: 'border-box',
            zIndex: 3,
          }}
        >
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-start',
              minHeight: 0,
            }}
          >
            <div>
              {invoice.items.map((item, idx) => (
                <div
                  key={item.id || idx}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'stretch',
                    minHeight: rowMinHeight,
                    paddingTop: '2px',
                    paddingBottom: '2px',
                    color: '#0f172a',
                    boxSizing: 'border-box',
                  }}
                >
                  {/* Material description: unchanged (0..362) */}
                  <div
                    style={{
                      width: '362px',
                      paddingLeft: '40px',
                      paddingRight: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      fontSize: descFontSize,
                      wordBreak: 'break-word',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span style={{ color: '#475569', marginRight: '7px', fontSize: metaFontSize, fontWeight: 500, flexShrink: 0 }}>
                      {idx + 1}.
                    </span>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>{item.name}</span>
                  </div>
                  {/* Price: centered directly beneath "Price" heading (left 35+324=359, width 104 -> center 411.0px) */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: '359px',
                      width: '104px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      fontFamily: '"DM Sans", "Noto Sans Gujarati", Arial, sans-serif',
                      fontSize: isCompactRows ? '14px' : '17px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      color: '#0f172a',
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                    }}
                  >
                    ₹{formatNumberIN(item.rate)}
                  </div>
                  {/* Quantity & unit: centered directly beneath "Qty" heading (left 35+443=478, width 110 -> center 533.0px) */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: '478px',
                      width: '110px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      fontFamily: '"DM Sans", "Noto Sans Gujarati", Arial, sans-serif',
                      fontSize: isCompactRows ? '13.5px' : '16px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      color: '#0f172a',
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                    }}
                  >
                    {formatNumberIN(item.quantity)} {item.unit}
                  </div>
                  {/* Item total: centered directly beneath "Total" heading (left 35+554=589, width 205 -> center 691.5px) */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: '589px',
                      width: '205px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      fontFamily: '"DM Sans", "Noto Sans Gujarati", Arial, sans-serif',
                      fontSize: isCompactRows ? '14px' : '17px',
                      fontWeight: 700,
                      lineHeight: 1.2,
                      color: '#0f172a',
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                      boxSizing: 'border-box',
                    }}
                  >
                    ₹{formatNumberIN(item.amount)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom inside-table charges breakdown & notes (only shown when present) */}
          {(hasExtras || invoice.description || invoice.amountPaid > 0 || settings.address || settings.gstin) && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  width: '362px',
                  paddingLeft: '40px',
                  paddingRight: '14px',
                  fontSize: '11px',
                  fontWeight: 400,
                  color: '#374151',
                  lineHeight: 1.38,
                  boxSizing: 'border-box',
                }}
              >
                {invoice.description && (
                  <div style={{ marginBottom: '3px' }}>
                    <strong>Note:</strong> {invoice.description}
                  </div>
                )}
                {(invoice.amountPaid > 0 || (hasExtras && invoice.balanceDue > 0)) && (
                  <div style={{ fontVariantNumeric: 'tabular-nums', color: '#111827', fontWeight: 600 }}>
                    Paid: ₹{formatNumberIN(invoice.amountPaid)} &nbsp;|&nbsp; Balance: ₹{formatNumberIN(invoice.balanceDue)}
                  </div>
                )}
                {settings.address && (
                  <div style={{ fontSize: '10.5px', color: '#4b5563', marginTop: '2px' }}>
                    {settings.address}
                  </div>
                )}
                {settings.gstin && (
                  <div style={{ fontSize: '10.5px', color: '#4b5563' }}>
                    GSTIN: {settings.gstin}
                  </div>
                )}
              </div>

              {hasExtras && (
                <div
                  style={{
                    width: '184px',
                    marginRight: '21px',
                    fontSize: '11px',
                    fontWeight: 400,
                    color: '#1f2937',
                    lineHeight: 1.45,
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                    paddingLeft: '10px',
                    paddingRight: '12px',
                    boxSizing: 'border-box',
                  }}
                >
                  <div>Subtotal: ₹{formatNumberIN(invoice.subtotal)}</div>
                  {invoice.discount > 0 && <div>Discount: -₹{formatNumberIN(invoice.discount)}</div>}
                  {invoice.transportCharges > 0 && <div>Transport: ₹{formatNumberIN(invoice.transportCharges)}</div>}
                  {invoice.additionalCharges > 0 && <div>Other: ₹{formatNumberIN(invoice.additionalCharges)}</div>}
                  {invoice.taxAmount > 0 && (
                    <div>Tax ({invoice.taxPercent}%): ₹{formatNumberIN(invoice.taxAmount)}</div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* GUJARATI FOOTER LABEL OVERRIDES (only shown when switching to Gujarati) */}
        {isGu && (
          <>
            <div
              style={{
                position: 'absolute',
                top: '930px',
                left: '34px',
                width: '345px',
                height: '88px',
                backgroundColor: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                fontFamily: '"Noto Sans Gujarati", sans-serif',
                fontSize: '28px',
                fontWeight: 600,
                color: '#3f3b3a',
                zIndex: 2,
              }}
            >
              {t.thankYou}
            </div>
            <div
              style={{
                position: 'absolute',
                top: '1030px',
                left: '12px',
                width: '124px',
                height: '32px',
                backgroundColor: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                fontFamily: '"Noto Sans Gujarati", sans-serif',
                fontSize: '17px',
                fontWeight: 600,
                color: '#111111',
                zIndex: 2,
              }}
            >
              {t.mobileNo}
            </div>
            <div
              style={{
                position: 'absolute',
                top: '946px',
                left: '544px',
                width: '84px',
                height: '48px',
                backgroundColor: '#ffe2b6',
                display: 'flex',
                alignItems: 'center',
                fontFamily: '"Noto Sans Gujarati", sans-serif',
                fontSize: '20px',
                fontWeight: 700,
                color: '#3b322e',
                zIndex: 2,
              }}
            >
              {t.total}
            </div>
            <div
              style={{
                position: 'absolute',
                top: '1040px',
                left: '400px',
                width: '126px',
                height: '38px',
                backgroundColor: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                fontFamily: '"Noto Sans Gujarati", sans-serif',
                fontSize: '20px',
                fontWeight: 600,
                color: '#111111',
                zIndex: 2,
              }}
            >
              {t.signature}
            </div>
          </>
        )}

        {/* BOTTOM TOTAL: large bold text matched to Total label (ref cap_h=23, midY=969.9) */}
        <div
          style={{
            position: 'absolute',
            top: '938px',
            left: '626px',
            right: '20px',
            height: '65px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            fontFamily: '"DM Sans", "Plus Jakarta Sans", Arial, sans-serif',
            fontSize: invoice.grandTotal >= 1000000 ? '21px' : '27px',
            fontWeight: 700,
            color: '#111827',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
            zIndex: 3,
          }}
        >
          ₹{formatNumberIN(invoice.grandTotal)}
        </div>

        {/* MOBILE NUMBER: exact cap-height & baseline match beside 'Mobile No:' (ref midY=1045.5, cap_h=20.2) */}
        <div
          style={{
            position: 'absolute',
            top: '1032px',
            left: '138px',
            fontFamily: '"DM Sans", "Plus Jakarta Sans", Arial, sans-serif',
            fontSize: '24px',
            fontWeight: 500,
            color: '#111827',
            lineHeight: '26px',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
            fontVariantNumeric: 'tabular-nums',
            zIndex: 3,
          }}
        >
          {settings.mobile || '9824061159'}
        </div>

        {/* SIGNATURE: exact cap-height match centered inside peach Signature pill (ref cap_h=25, midY=1061.6) */}
        <div
          style={{
            position: 'absolute',
            top: '1035px',
            left: '533px',
            width: '253px',
            height: '52px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            padding: '4px 16px',
            boxSizing: 'border-box',
            zIndex: 3,
          }}
        >
          {settings.signatureImageUrl ? (
            <img
              src={settings.signatureImageUrl}
              alt="Signature"
              style={{ maxHeight: '42px', maxWidth: '215px', objectFit: 'contain', display: 'block' }}
            />
          ) : (
            <span
              style={{
                fontFamily: '"DM Sans", "Plus Jakarta Sans", Arial, sans-serif',
                fontSize: '26px',
                fontWeight: 500,
                color: '#1f1d1b',
                letterSpacing: '0.01em',
                lineHeight: 1.1,
                whiteSpace: 'nowrap',
              }}
            >
              {settings.signatureText || 'K.C.Patel'}
            </span>
          )}
        </div>
      </div>
    );
  },
);

InvoiceTemplate.displayName = 'InvoiceTemplate';
