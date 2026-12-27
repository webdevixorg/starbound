import { LOGIVIS_BRAND } from '@/config/brand';

export interface PrintableOrderItem {
  id?: number | string;
  name: string;
  sku?: string;
  price: number;
  quantity: number;
}

export interface PrintableAddress {
  firstName?: string;
  lastName?: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  zipCode?: string;
  country?: string;
}

export interface PrintableOrder {
  id: number;
  order_number?: string;
  created_at: string;
  selected_payment_method?: string;
  payment_status?: string;
  fulfillment?: string;
  courier_provider?: string;
  tracking_number?: string;
  estimated_delivery?: string;
  coupon_code?: string | null;
  subtotal?: number;
  discount_amount?: number;
  discount_label?: string | null;
  total?: number;
  notes?: string;
  order_data: PrintableOrderItem[];
  billing_data?: PrintableAddress & {
    _pricing?: {
      subtotal?: number;
      discount_amount?: number;
      discount_label?: string | null;
      total?: number;
    };
  };
  shipping_data?: PrintableAddress | null;
  ship_to_different_address?: boolean;
}

export interface PrintInvoiceOptions {
  companyName?: string;
  logoUrl?: string;
  fulfillmentLabel?: string;
  formatPrice?: (amount: number) => string;
  origin?: string;
}

function escapeHtml(value: unknown): string {
  const str = value == null ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function defaultFormatLkr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

function formatPaymentMethod(method?: string): string {
  if (!method) return 'Standard Payment';
  const normalized = method.trim().toLowerCase();
  const labels: Record<string, string> = {
    cod: 'Cash on Delivery (COD)',
    cash_on_delivery: 'Cash on Delivery (COD)',
    payhere: 'PayHere Online Payment',
    koko: 'Koko Pay (Installments)',
    mintpay: 'Mintpay',
    card: 'Credit / Debit Card',
    bank_transfer: 'Bank Transfer',
  };
  if (labels[normalized]) return labels[normalized];
  return method
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function resolveLogoSrc(logoUrl?: string, origin?: string): string {
  const raw = (logoUrl || '/logo.png').trim() || '/logo.png';
  if (/^(https?:|data:)/i.test(raw)) return raw;
  const resolvedOrigin =
    origin ?? (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  if (!resolvedOrigin) return raw;
  return `${resolvedOrigin.replace(/\/$/, '')}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

function renderAddressLines(addr?: PrintableAddress, showContact = false): string {
  if (!addr) {
    return '<p class="addr-muted">Not provided</p>';
  }
  const fullName = [addr.firstName, addr.lastName].filter(Boolean).join(' ').trim();
  const postal = addr.postalCode || addr.zipCode || '';
  const cityLine = [addr.city, addr.state].filter(Boolean).join(', ');
  const cityPostal = [cityLine, postal].filter(Boolean).join(' ').trim();

  const lines: string[] = [];
  if (fullName) lines.push(`<div class="addr-name">${escapeHtml(fullName)}</div>`);
  if (addr.companyName) lines.push(`<div class="addr-company">${escapeHtml(addr.companyName)}</div>`);
  if (addr.address1) lines.push(`<div>${escapeHtml(addr.address1)}</div>`);
  if (addr.address2) lines.push(`<div>${escapeHtml(addr.address2)}</div>`);
  if (cityPostal) lines.push(`<div>${escapeHtml(cityPostal)}</div>`);
  if (addr.country) lines.push(`<div>${escapeHtml(addr.country)}</div>`);

  if (showContact) {
    const contactParts: string[] = [];
    if (addr.phone) contactParts.push(`<div><span class="contact-label">Tel:</span> ${escapeHtml(addr.phone)}</div>`);
    if (addr.email) contactParts.push(`<div><span class="contact-label">Email:</span> ${escapeHtml(addr.email)}</div>`);
    if (contactParts.length > 0) {
      lines.push(`<div class="addr-contact">${contactParts.join('')}</div>`);
    }
  }

  return lines.length > 0 ? lines.join('') : '<p class="addr-muted">Not provided</p>';
}

function getStatusBadgeStyle(status: string): { bg: string; color: string; border: string } {
  const normalized = status.toLowerCase();
  if (normalized.includes('deliver') || normalized.includes('paid') || normalized.includes('complete')) {
    return { bg: '#ECFDF5', color: '#065F46', border: '#A7F3D0' };
  }
  if (normalized.includes('cancel') || normalized.includes('fail') || normalized.includes('refund')) {
    return { bg: '#FFF0F3', color: '#991B1B', border: '#FECDD3' };
  }
  if (normalized.includes('ship') || normalized.includes('confirm') || normalized.includes('process')) {
    return { bg: '#EFF6FF', color: '#1E40AF', border: '#BFDBFE' };
  }
  return { bg: '#FFFBEB', color: '#92400E', border: '#FDE68A' };
}

export function generateBrandedInvoiceHTML(
  order: PrintableOrder,
  options: PrintInvoiceOptions = {}
): string {
  const companyName = options.companyName?.trim() || LOGIVIS_BRAND.name;
  const logoSrc = resolveLogoSrc(options.logoUrl, options.origin);
  const fmt = options.formatPrice || defaultFormatLkr;

  const items = Array.isArray(order.order_data) ? order.order_data : [];
  const computedSubtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );

  const pricingSnap = order.billing_data?._pricing;
  const subtotal =
    typeof order.subtotal === 'number'
      ? order.subtotal
      : typeof pricingSnap?.subtotal === 'number'
        ? pricingSnap.subtotal
        : computedSubtotal;

  const discountAmount =
    typeof order.discount_amount === 'number'
      ? order.discount_amount
      : typeof pricingSnap?.discount_amount === 'number'
        ? pricingSnap.discount_amount
        : 0;

  const discountLabel =
    order.discount_label ||
    pricingSnap?.discount_label ||
    (order.coupon_code ? `Promo (${order.coupon_code})` : null);

  const grandTotal =
    typeof order.total === 'number'
      ? order.total
      : typeof pricingSnap?.total === 'number'
        ? pricingSnap.total
        : Math.max(0, subtotal - discountAmount);

  const orderCode = order.order_number || `LGV-${String(order.id).padStart(5, '0')}`;
  const invoiceNumber = `INV-${orderCode}`;
  const issueDate = new Date(order.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const statusLabel = (options.fulfillmentLabel || order.fulfillment || order.payment_status || 'Pending')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  const badgeStyle = getStatusBadgeStyle(statusLabel);

  const paymentLabel = formatPaymentMethod(order.selected_payment_method);
  const shippingAddr =
    order.ship_to_different_address && order.shipping_data
      ? order.shipping_data
      : order.billing_data;

  const itemRowsHtml =
    items.length > 0
      ? items
          .map((item, idx) => {
            const unitPrice = Number(item.price) || 0;
            const qty = Number(item.quantity) || 0;
            const lineTotal = unitPrice * qty;
            return `
              <tr>
                <td class="col-num">${idx + 1}</td>
                <td class="col-desc">
                  <div class="item-name">${escapeHtml(item.name)}</div>
                  ${item.sku ? `<div class="item-sku">SKU: ${escapeHtml(item.sku)}</div>` : ''}
                </td>
                <td class="col-qty">${qty}</td>
                <td class="col-money">${escapeHtml(fmt(unitPrice))}</td>
                <td class="col-money col-total">${escapeHtml(fmt(lineTotal))}</td>
              </tr>
            `;
          })
          .join('')
      : `
          <tr>
            <td class="col-num">1</td>
            <td class="col-desc"><div class="item-name">Order ${escapeHtml(orderCode)}</div></td>
            <td class="col-qty">1</td>
            <td class="col-money">${escapeHtml(fmt(grandTotal))}</td>
            <td class="col-money col-total">${escapeHtml(fmt(grandTotal))}</td>
          </tr>
        `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoice ${escapeHtml(invoiceNumber)} — ${escapeHtml(companyName)}</title>
  <style>
    @page {
      size: A4;
      margin: 12mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #F4F7FB;
      color: #0B1320;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 13px;
      line-height: 1.5;
    }

    .toolbar {
      max-width: 820px;
      margin: 20px auto 0;
      padding: 0 12px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }

    .toolbar-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
      padding: 9px 16px;
      cursor: pointer;
      border: 1px solid #CBD5E1;
      background: #FFFFFF;
      color: #0B192C;
    }

    .toolbar-btn.primary {
      background: #0B192C;
      border-color: #0B192C;
      color: #FFFFFF;
    }

    .sheet {
      max-width: 820px;
      margin: 16px auto 32px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 12px 32px -16px rgba(11, 25, 44, 0.14);
    }

    .accent-bar {
      height: 5px;
      background: linear-gradient(90deg, #0B192C 0%, #0B192C 68%, #C2002F 68%, #FF003E 100%);
    }

    .sheet-body {
      padding: 36px 40px 32px;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      padding-bottom: 24px;
      border-bottom: 1px solid #E2E8F0;
    }

    .brand-block {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .brand-logo {
      height: 46px;
      width: auto;
      max-width: 120px;
      object-fit: contain;
      display: block;
    }

    .brand-name {
      font-size: 18px;
      font-weight: 800;
      color: #0B192C;
      letter-spacing: -0.02em;
      margin: 0;
    }

    .brand-tagline {
      font-size: 11px;
      color: #64748B;
      margin: 2px 0 0;
    }

    .brand-contact {
      margin-top: 8px;
      font-size: 11.5px;
      color: #475569;
      line-height: 1.5;
    }

    .doc-meta {
      text-align: right;
      min-width: 220px;
    }

    .doc-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #C2002F;
      margin: 0 0 4px;
    }

    .doc-title {
      font-size: 24px;
      font-weight: 800;
      color: #0B192C;
      letter-spacing: -0.02em;
      margin: 0 0 10px;
    }

    .meta-grid {
      display: inline-grid;
      grid-template-columns: auto auto;
      gap: 3px 14px;
      font-size: 12px;
      text-align: right;
    }

    .meta-k {
      color: #64748B;
      font-weight: 500;
    }

    .meta-v {
      color: #0B1320;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .status-pill {
      display: inline-block;
      margin-top: 10px;
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: ${badgeStyle.bg};
      color: ${badgeStyle.color};
      border: 1px solid ${badgeStyle.border};
    }

    .parties {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin: 24px 0;
    }

    .party-card {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      padding: 16px 18px;
    }

    .party-title {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #64748B;
      margin: 0 0 8px;
    }

    .addr-name {
      font-size: 14px;
      font-weight: 700;
      color: #0B192C;
      margin-bottom: 2px;
    }

    .addr-company {
      font-weight: 600;
      color: #334155;
      margin-bottom: 2px;
    }

    .addr-contact {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px dashed #CBD5E1;
      font-size: 12px;
      color: #334155;
    }

    .contact-label {
      color: #64748B;
      font-weight: 600;
    }

    .addr-muted {
      margin: 0;
      color: #64748B;
      font-style: italic;
    }

    .payment-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      padding: 12px 16px;
      background: #F1F5F9;
      border-radius: 10px;
      margin-bottom: 24px;
      font-size: 12px;
    }

    .strip-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .strip-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748B;
    }

    .strip-value {
      font-weight: 600;
      color: #0B192C;
    }

    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
      border-radius: 10px;
      overflow: hidden;
    }

    .items-table thead th {
      background: #0B192C;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 11px 14px;
      text-align: left;
    }

    .items-table thead th.col-num { width: 38px; text-align: center; }
    .items-table thead th.col-qty { width: 64px; text-align: center; }
    .items-table thead th.col-money { width: 130px; text-align: right; }

    .items-table tbody td {
      padding: 12px 14px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: top;
      color: #1E293B;
    }

    .items-table tbody tr:nth-child(even) td {
      background: #F8FAFC;
    }

    .items-table tbody tr:last-child td {
      border-bottom: 1.5px solid #0B192C;
    }

    .col-num {
      text-align: center;
      color: #64748B;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .item-name {
      font-weight: 600;
      color: #0B1320;
    }

    .item-sku {
      font-size: 11px;
      color: #64748B;
      margin-top: 2px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .col-qty {
      text-align: center;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .col-money {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .col-total {
      font-weight: 700;
      color: #0B192C;
    }

    .summary-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
    }

    .notes-box {
      flex: 1;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 14px 16px;
      font-size: 12px;
      color: #475569;
    }

    .notes-title {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #0B192C;
      margin: 0 0 6px;
    }

    .totals-box {
      width: 290px;
      flex-shrink: 0;
    }

    .total-line {
      display: flex;
      justify-content: space-between;
      padding: 6px 2px;
      font-size: 13px;
      color: #475569;
      font-variant-numeric: tabular-nums;
    }

    .total-line.discount {
      color: #047857;
      font-weight: 600;
    }

    .total-grand {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 8px;
      padding: 12px 14px;
      background: #0B192C;
      color: #FFFFFF;
      border-radius: 10px;
      font-size: 15px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .total-grand-label {
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #CBD5E1;
    }

    .footer {
      margin-top: 32px;
      padding-top: 18px;
      border-top: 1px solid #E2E8F0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      font-size: 11px;
      color: #64748B;
    }

    .footer-badges {
      display: flex;
      gap: 12px;
      font-weight: 600;
      color: #334155;
      white-space: nowrap;
    }

    @media print {
      html, body {
        background: #FFFFFF !important;
      }
      .toolbar {
        display: none !important;
      }
      .sheet {
        margin: 0;
        border: none;
        border-radius: 0;
        box-shadow: none;
        max-width: none;
      }
      .sheet-body {
        padding: 14px 4px 0;
      }
      .items-table tr,
      .party-card,
      .summary-row {
        break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="toolbar-btn" onclick="window.close()">Close</button>
    <button type="button" class="toolbar-btn primary" onclick="window.print()">Print / Save PDF</button>
  </div>

  <div class="sheet">
    <div class="accent-bar"></div>
    <div class="sheet-body">
      <div class="header">
        <div>
          <div class="brand-block">
            <img
              src="${escapeHtml(logoSrc)}"
              alt="${escapeHtml(companyName)} Logo"
              class="brand-logo"
              onerror="this.style.display='none'"
            />
            <div>
              <h1 class="brand-name">${escapeHtml(companyName)}</h1>
              <p class="brand-tagline">Genuine OEM Parts &amp; Tier-1 Car Care · Sri Lanka</p>
            </div>
          </div>
          <div class="brand-contact">
            ${escapeHtml(LOGIVIS_BRAND.serviceArea)} &nbsp;·&nbsp; Tel: ${escapeHtml(LOGIVIS_BRAND.phoneDisplay)}<br />
            ${escapeHtml(LOGIVIS_BRAND.email)} &nbsp;·&nbsp; logivis.com
          </div>
        </div>

        <div class="doc-meta">
          <p class="doc-label">Official Order Invoice</p>
          <h2 class="doc-title">${escapeHtml(invoiceNumber)}</h2>
          <div class="meta-grid">
            <span class="meta-k">Order Ref:</span>
            <span class="meta-v">${escapeHtml(orderCode)}</span>
            <span class="meta-k">Issue Date:</span>
            <span class="meta-v">${escapeHtml(issueDate)}</span>
            <span class="meta-k">Currency:</span>
            <span class="meta-v">${escapeHtml(LOGIVIS_BRAND.currencyCode)}</span>
          </div>
          <div>
            <span class="status-pill">${escapeHtml(statusLabel)}</span>
          </div>
        </div>
      </div>

      <div class="parties">
        <div class="party-card">
          <h3 class="party-title">Billed To</h3>
          ${renderAddressLines(order.billing_data, true)}
        </div>
        <div class="party-card">
          <h3 class="party-title">Shipped To</h3>
          ${renderAddressLines(shippingAddr, false)}
        </div>
      </div>

      <div class="payment-strip">
        <div class="strip-item">
          <span class="strip-label">Payment Method</span>
          <span class="strip-value">${escapeHtml(paymentLabel)}</span>
        </div>
        ${
          order.coupon_code
            ? `<div class="strip-item">
                 <span class="strip-label">Promo Code</span>
                 <span class="strip-value">${escapeHtml(order.coupon_code)}</span>
               </div>`
            : ''
        }
        ${
          order.tracking_number
            ? `<div class="strip-item">
                 <span class="strip-label">Tracking Number</span>
                 <span class="strip-value">${escapeHtml(order.tracking_number)}</span>
               </div>`
            : ''
        }
        <div class="strip-item">
          <span class="strip-label">Dispatch</span>
          <span class="strip-value">1–2 Business Days Island-Wide Courier</span>
        </div>
      </div>

      <table class="items-table">
        <thead>
          <tr>
            <th class="col-num">#</th>
            <th>Item Description</th>
            <th class="col-qty">Qty</th>
            <th class="col-money">Unit Price</th>
            <th class="col-money">Line Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>

      <div class="summary-row">
        <div class="notes-box">
          <h4 class="notes-title">${order.notes ? 'Order Notes &amp; Warranty' : 'Warranty &amp; Support'}</h4>
          ${order.notes ? `<p style="margin: 0 0 8px; color: #0B1320;">${escapeHtml(order.notes)}</p>` : ''}
          <p style="margin: 0;">
            All parts supplied by ${escapeHtml(companyName)} are backed by our 100% genuine OEM &amp; Tier-1 guarantee.
            For fitment support, returns, or warranty inquiries, call ${escapeHtml(LOGIVIS_BRAND.phoneDisplay)} or email ${escapeHtml(LOGIVIS_BRAND.email)}.
          </p>
        </div>

        <div class="totals-box">
          <div class="total-line">
            <span>Subtotal</span>
            <span>${escapeHtml(fmt(subtotal))}</span>
          </div>
          ${
            discountAmount > 0
              ? `<div class="total-line discount">
                   <span>${escapeHtml(discountLabel || 'Discount')}</span>
                   <span>-${escapeHtml(fmt(discountAmount))}</span>
                 </div>`
              : ''
          }
          <div class="total-line">
            <span>Courier Delivery</span>
            <span>${grandTotal >= LOGIVIS_BRAND.freeShippingThresholdLkr ? 'Free' : 'Calculated at Dispatch'}</span>
          </div>
          <div class="total-grand">
            <span class="total-grand-label">Total (${escapeHtml(LOGIVIS_BRAND.currencyCode)})</span>
            <span>${escapeHtml(fmt(grandTotal))}</span>
          </div>
        </div>
      </div>

      <div class="footer">
        <div>Computer-generated invoice from ${escapeHtml(companyName)} — no signature required.</div>
        <div class="footer-badges">
          <span>100% Genuine Parts</span>
          <span>·</span>
          <span>logivis.com</span>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function () {
      var printed = false;
      function triggerPrint() {
        if (printed) return;
        printed = true;
        window.focus();
        window.print();
      }
      window.addEventListener('load', function () {
        var imgs = Array.prototype.slice.call(document.images || []);
        var pending = imgs.filter(function (img) { return !img.complete; });
        if (pending.length === 0) {
          setTimeout(triggerPrint, 250);
          return;
        }
        var remaining = pending.length;
        var done = function () {
          remaining -= 1;
          if (remaining <= 0) setTimeout(triggerPrint, 200);
        };
        pending.forEach(function (img) {
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        });
        setTimeout(triggerPrint, 1800);
      });
    })();
  </script>
</body>
</html>`;
}

export function openBrandedInvoicePrintWindow(
  order: PrintableOrder,
  options: PrintInvoiceOptions = {}
): boolean {
  if (typeof window === 'undefined') return false;
  const html = generateBrandedInvoiceHTML(order, options);
  const printWindow = window.open('', '_blank', 'width=920,height=820');
  if (!printWindow) return false;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  return true;
}

export function generateBrandedPackingSlipHTML(
  order: PrintableOrder,
  options: PrintInvoiceOptions = {}
): string {
  const companyName = options.companyName?.trim() || LOGIVIS_BRAND.name;
  const logoSrc = resolveLogoSrc(options.logoUrl, options.origin);
  const orderCode = order.order_number || `LGV-${String(order.id).padStart(5, '0')}`;
  const issueDate = new Date(order.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const items = Array.isArray(order.order_data) ? order.order_data : [];
  const totalUnits = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const shippingAddr =
    order.ship_to_different_address && order.shipping_data
      ? order.shipping_data
      : order.billing_data;
  const isCod = (order.selected_payment_method || '').toLowerCase().includes('cod');
  const fmt = options.formatPrice || defaultFormatLkr;
  const codTotal =
    typeof order.total === 'number'
      ? order.total
      : items.reduce((sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 0), 0);

  const itemRows = items
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;font-weight:600;color:#64748B;">${idx + 1}</td>
        <td>
          <div style="font-weight:700;color:#0B1320;">${escapeHtml(item.name)}</div>
          ${item.sku ? `<div style="font-size:11px;color:#64748B;font-family:monospace;">SKU: ${escapeHtml(item.sku)}</div>` : ''}
        </td>
        <td style="text-align:center;font-weight:800;font-size:15px;color:#0B192C;">${Number(item.quantity) || 0}</td>
        <td style="text-align:center;"><span style="display:inline-block;width:16px;height:16px;border:1.5px solid #94A3B8;border-radius:4px;"></span></td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Packing Slip ${escapeHtml(orderCode)} — ${escapeHtml(companyName)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; background: #F4F7FB; color: #0B1320; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; font-size: 13px; }
    .toolbar { max-width: 780px; margin: 18px auto 0; display: flex; justify-content: flex-end; gap: 10px; }
    .btn { padding: 9px 16px; border-radius: 10px; font-weight: 600; font-size: 13px; cursor: pointer; border: 1px solid #CBD5E1; background: #fff; color: #0B192C; }
    .btn.primary { background: #0B192C; border-color: #0B192C; color: #fff; }
    .sheet { max-width: 780px; margin: 14px auto 32px; background: #fff; border: 1px solid #E2E8F0; border-radius: 16px; overflow: hidden; }
    .bar { height: 5px; background: linear-gradient(90deg, #0B192C 0%, #0B192C 68%, #C2002F 68%, #FF003E 100%); }
    .body { padding: 32px 36px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 20px; border-bottom: 1.5px dashed #CBD5E1; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { height: 42px; width: auto; object-fit: contain; }
    .box-grid { display: grid; grid-template-columns: 1.3fr 1fr; gap: 18px; margin: 22px 0; }
    .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px; }
    .box-title { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #64748B; margin: 0 0 8px; }
    .cod-banner { margin-bottom: 20px; padding: 12px 16px; border-radius: 10px; background: #FFFBEB; border: 1.5px solid #F59E0B; display: flex; justify-content: space-between; align-items: center; font-weight: 700; color: #92400E; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 22px; }
    thead th { background: #0B192C; color: #fff; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; padding: 10px 12px; text-align: left; }
    tbody td { padding: 11px 12px; border-bottom: 1px solid #E2E8F0; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 28px; padding-top: 20px; border-top: 1px solid #E2E8F0; font-size: 11.5px; color: #475569; }
    .sign-line { margin-top: 28px; border-top: 1px solid #94A3B8; padding-top: 6px; }
    @media print { html, body { background: #fff !important; } .toolbar { display: none !important; } .sheet { margin: 0; border: none; border-radius: 0; max-width: none; } .body { padding: 10px 4px; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" class="btn" onclick="window.close()">Close</button>
    <button type="button" class="btn primary" onclick="window.print()">Print Packing Slip</button>
  </div>
  <div class="sheet">
    <div class="bar"></div>
    <div class="body">
      <div class="header">
        <div class="brand">
          <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(companyName)} Logo" onerror="this.style.display='none'" />
          <div>
            <div style="font-size:17px;font-weight:800;color:#0B192C;">${escapeHtml(companyName)}</div>
            <div style="font-size:11px;color:#64748B;">Dispatch Warehouse · Tel: ${escapeHtml(LOGIVIS_BRAND.phoneDisplay)}</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:10.5px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#C2002F;">Courier Packing Slip</div>
          <div style="font-size:22px;font-weight:800;color:#0B192C;font-family:monospace;">${escapeHtml(orderCode)}</div>
          <div style="font-size:11.5px;color:#64748B;">Order Date: ${escapeHtml(issueDate)} · ${totalUnits} unit${totalUnits === 1 ? '' : 's'}</div>
        </div>
      </div>

      <div class="box-grid">
        <div class="box">
          <div class="box-title">Deliver To (Recipient)</div>
          ${renderAddressLines(shippingAddr, true)}
        </div>
        <div class="box">
          <div class="box-title">Dispatch Details</div>
          <div style="margin-bottom:6px;"><span style="color:#64748B;">Courier:</span> <strong>${escapeHtml(order.courier_provider || 'Standard Island-Wide Courier')}</strong></div>
          <div style="margin-bottom:6px;"><span style="color:#64748B;">Tracking #:</span> <strong style="font-family:monospace;">${escapeHtml(order.tracking_number || 'Pending Assignment')}</strong></div>
          <div style="margin-bottom:6px;"><span style="color:#64748B;">ETA:</span> <strong>${escapeHtml(order.estimated_delivery || '1–2 Business Days')}</strong></div>
          <div><span style="color:#64748B;">Payment:</span> <strong>${escapeHtml(formatPaymentMethod(order.selected_payment_method))}</strong></div>
        </div>
      </div>

      ${
        isCod
          ? `<div class="cod-banner">
               <span>CASH ON DELIVERY — COLLECT FROM RECIPIENT</span>
               <span style="font-size:16px;font-family:monospace;">${escapeHtml(fmt(codTotal))}</span>
             </div>`
          : ''
      }

      <table>
        <thead>
          <tr>
            <th style="width:40px;text-align:center;">#</th>
            <th>Part Description &amp; SKU</th>
            <th style="width:80px;text-align:center;">Qty</th>
            <th style="width:80px;text-align:center;">Packed</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      ${
        order.notes
          ? `<div class="box" style="margin-bottom:16px;"><div class="box-title">Delivery Instructions</div><div>${escapeHtml(order.notes)}</div></div>`
          : ''
      }

      <div class="sign-grid">
        <div>
          <strong>Warehouse Verification</strong>
          <div class="sign-line">Packed &amp; QC Checked By / Date</div>
        </div>
        <div>
          <strong>Recipient Acknowledgement</strong>
          <div class="sign-line">Received in Good Condition — Signature / Date</div>
        </div>
      </div>
    </div>
  </div>
  <script>
    (function () {
      var printed = false;
      function triggerPrint() { if (printed) return; printed = true; window.focus(); window.print(); }
      window.addEventListener('load', function () {
        var imgs = Array.prototype.slice.call(document.images || []);
        var pending = imgs.filter(function (img) { return !img.complete; });
        if (pending.length === 0) { setTimeout(triggerPrint, 220); return; }
        var left = pending.length;
        var done = function () { left -= 1; if (left <= 0) setTimeout(triggerPrint, 180); };
        pending.forEach(function (img) { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); });
        setTimeout(triggerPrint, 1600);
      });
    })();
  </script>
</body>
</html>`;
}

export function openBrandedPackingSlipPrintWindow(
  order: PrintableOrder,
  options: PrintInvoiceOptions = {}
): boolean {
  if (typeof window === 'undefined') return false;
  const html = generateBrandedPackingSlipHTML(order, options);
  const printWindow = window.open('', '_blank', 'width=880,height=800');
  if (!printWindow) return false;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  return true;
}
