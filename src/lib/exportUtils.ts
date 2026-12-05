import { formatINR } from '../i18n/translations';
import { Lang, Order } from '../types/store';

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const bom = '\uFEFF';
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

function escapeXml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportToExcelXls(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const headerXml = `<Row>${headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('')}</Row>`;
  const bodyXml = rows
    .map(
      (row) =>
        `<Row>${row
          .map((cell) => {
            const type = typeof cell === 'number' && Number.isFinite(cell) ? 'Number' : 'String';
            return `<Cell><Data ss:Type="${type}">${escapeXml(cell)}</Data></Cell>`;
          })
          .join('')}</Row>`
    )
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${escapeXml(sheetName.slice(0, 31))}">
  <Table>${headerXml}${bodyXml}</Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadOrderInvoiceHtml(
  order: Order,
  lang: Lang,
  storeAddress?: string,
  storeDomain?: string
) {
  const activeDomain =
    storeDomain || (typeof window !== 'undefined' ? window.location.host : '');
  const esc = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const itemRows = order.items
    .map(
      (it) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;">${esc(lang === 'as' ? it.nameAs : it.nameEn)}<br/><small style="color:#64748b;">SKU: ${esc(it.sku)}</small></td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${esc(formatINR(it.unitPrice))}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${esc(formatINR(it.lineTotal))}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>Invoice ${esc(order.orderNumber)}</title>
<style>
  body { font-family: 'Plus Jakarta Sans', 'Noto Sans Bengali', Arial, sans-serif; color: #0B1936; margin: 40px; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0B1936; padding-bottom: 16px; margin-bottom: 24px; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px; font-size: 14px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { background: #EEF3FA; padding: 10px; text-align: left; border-bottom: 1px solid #cbd5e1; }
  .totals { width: 320px; margin-left: auto; margin-top: 20px; font-size: 14px; }
  .totals div { display: flex; justify-content: space-between; padding: 6px 0; }
  .grand { border-top: 2px solid #0B1936; font-weight: 700; font-size: 16px; margin-top: 6px; padding-top: 10px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1 style="margin:0;font-size:22px;">BLUEMOON CRYSTAL HEALING STORE</h1>
      <p style="margin:4px 0 0;color:#475569;font-size:13px;">BLUEMOON CK ENTERPRISES${activeDomain ? ` · ${esc(activeDomain)}` : ''}</p>
      ${storeAddress ? `<p style="margin:4px 0 0;color:#475569;font-size:12px;">${esc(storeAddress)}</p>` : ''}
    </div>
    <div style="text-align:right;">
      <div style="font-size:18px;font-weight:700;">ORDER INVOICE</div>
      <div style="font-size:14px;margin-top:4px;">#${esc(order.orderNumber)}</div>
    </div>
  </div>
  <div class="meta">
    <div>
      <strong>Billed &amp; Shipped To:</strong><br/>
      ${esc(order.shippingAddress.fullName)}<br/>
      ${esc(order.shippingAddress.line1)}${order.shippingAddress.line2 ? ', ' + esc(order.shippingAddress.line2) : ''}<br/>
      ${esc(order.shippingAddress.city)}, ${esc(order.shippingAddress.district)}, ${esc(order.shippingAddress.state)} - ${esc(order.shippingAddress.pinCode)}<br/>
      Phone: ${esc(order.shippingAddress.phone)}
    </div>
    <div style="text-align:right;">
      <strong>Payment Method:</strong> ${esc(order.paymentMethod)}<br/>
      <strong>Payment Status:</strong> ${esc(order.paymentStatus.toUpperCase())}<br/>
      <strong>Order Status:</strong> ${esc(order.orderStatus)}<br/>
      ${order.trackingNumber ? `<strong>Tracking:</strong> ${esc(order.courierName || '')} ${esc(order.trackingNumber)}<br/>` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Unit Price</th>
        <th style="text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${esc(formatINR(order.subtotal))}</span></div>
    <div><span>Discount</span><span>-${esc(formatINR(order.discountAmount))}</span></div>
    <div><span>Delivery Charge</span><span>${order.deliveryCharge === 0 ? 'Free' : esc(formatINR(order.deliveryCharge))}</span></div>
    <div class="grand"><span>Final Total</span><span>${esc(formatINR(order.finalTotal))}</span></div>
  </div>
  <p style="margin-top:40px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px;">
    Thank you for shopping with Bluemoon Crystal Healing Store (Bluemoon CK Enterprises).
  </p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  triggerDownload(blob, `Invoice-${order.orderNumber}.html`);
}
