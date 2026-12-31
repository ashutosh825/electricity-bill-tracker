import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { exportFilename } from './exportReport.js';

function arrayBufferToBase64(buffer) {
 const bytes = new Uint8Array(buffer);
 let binary = '';
 const chunk = 0x8000;
 for (let i = 0; i < bytes.length; i += chunk) {
  binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
 }
 return btoa(binary);
}

async function loadUnicodeFonts(doc) {
 try {
  const [regRes, boldRes] = await Promise.all([
   fetch('/fonts/DejaVuSans.ttf'),
   fetch('/fonts/DejaVuSans-Bold.ttf')
  ]);
  if (!regRes.ok || !boldRes.ok) return false;
  const [regBuf, boldBuf] = await Promise.all([regRes.arrayBuffer(), boldRes.arrayBuffer()]);
  doc.addFileToVFS('DejaVuSans.ttf', arrayBufferToBase64(regBuf));
  doc.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');
  doc.addFileToVFS('DejaVuSans-Bold.ttf', arrayBufferToBase64(boldBuf));
  doc.addFont('DejaVuSans-Bold.ttf', 'DejaVuSans', 'bold');
  return true;
 } catch {
  return false;
 }
}

function fmtNum(v) {
 if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
 return Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function fmtMoney(v, useRupeeSymbol) {
 if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—';
 const formatted = Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
 return useRupeeSymbol ? `₹${formatted}` : `Rs. ${formatted}`;
}

// Keep all subsetted Latin-1 + ₹ + report punctuation glyphs intact; replace unsupported
// scripts/emoji with readable placeholder '?' instead of crashing or silently dropping text.
const SAFE_CHAR_RE = /[^\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018-\u201D\u2022\u2026\u20B9\u2190-\u2193\u2212\u2264\u2265\u2713]/g;
function safePdfText(value, hasUnicode) {
 const s = String(value ?? '');
 if (!hasUnicode) return s.replaceAll('₹', 'Rs. ').replaceAll('—', '-').replaceAll('–', '-').replaceAll('•', '|').replace(/[^\x20-\x7E]/g, '?');
 return s.replace(SAFE_CHAR_RE, '?');
}

export async function downloadPdfReport(report, months) {
 return (await buildPdfDocument(report, months)).doc.save(exportFilename(months, 'pdf'));
}

export async function buildPdfDocument(report, months) {
 const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
 const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
 const hasUnicode = await loadUnicodeFonts(doc);
 const font = hasUnicode ? 'DejaVuSans' : 'helvetica';
 doc.setFont(font, 'normal');

 const pageW = doc.internal.pageSize.getWidth();
 const margin = 11;

 // Branded green header banner
 doc.setFillColor(21, 91, 67);
 doc.roundedRect(margin, 9, pageW - margin * 2, 20, 2.5, 2.5, 'F');
 doc.setTextColor(255, 255, 255);
 doc.setFont(font, 'bold');
 doc.setFontSize(14);
 doc.text(safePdfText(report.title, hasUnicode), margin + 5, 17);
 doc.setFont(font, 'normal');
 doc.setFontSize(9);
 doc.text(safePdfText(`${report.subtitle}  •  ${report.cycleLabel}`, hasUnicode), margin + 5, 23.5);
 doc.setFontSize(7.5);
 doc.text(
  safePdfText(`Generated: ${report.generatedAt}`, hasUnicode),
  pageW - margin - 5,
  16.5,
  { align: 'right' }
 );
 const label = `${report.distributor}  •  ${report.solarCapacity} kW`;
 const distMaxW = (pageW - margin * 2) * 0.44;
 const distLabel = safePdfText(label, hasUnicode);
 if (label.search(SAFE_CHAR_RE) !== -1 || doc.getTextWidth(distLabel) > distMaxW) {
  const {drawDistributor} = await import('./pdfLabel.js');
  await drawDistributor(doc, label, pageW-margin-5, 23.5, distMaxW);
 } else {
  doc.text(distLabel, pageW-margin-5, 23.5, {align:'right'});
 }

 // Compact summary strip
 const t = report.finalTotals;
 const summaryItems = [
  ['Final bills', `${report.recordedFinalCount}/12`],
  ['Total import', t.import === null ? '—' : `${fmtNum(t.import)} kWh`],
  ['Total export', t.export === null ? '—' : `${fmtNum(t.export)} kWh`],
  ['Consumption', t.consumption === null ? '—' : `${fmtNum(t.consumption)} kWh`],
  ['Actual bill total', fmtMoney(t.amount, hasUnicode)]
 ];
 if (report.showSavings) summaryItems.push(['Est. savings', fmtMoney(t.savings, hasUnicode)]);

 const boxGap = 2.5;
 const boxW = (pageW - margin * 2 - boxGap * (summaryItems.length - 1)) / summaryItems.length;
 summaryItems.forEach(([k, v], i) => {
  const x = margin + i * (boxW + boxGap);
  doc.setFillColor(242, 247, 242);
  doc.setDrawColor(213, 225, 214);
  doc.roundedRect(x, 32.5, boxW, 13.5, 1.5, 1.5, 'FD');
  doc.setTextColor(88, 108, 96);
  doc.setFont(font, 'normal');
  doc.setFontSize(7);
  doc.text(k, x + 2.8, 37.2);
  doc.setTextColor(21, 61, 45);
  doc.setFont(font, 'bold');
  doc.setFontSize(9);
  doc.text(v, x + 2.8, 43);
 });

 // Table headers
 const headRow = [
  'Month',
  'Import',
  'Export',
  'Gen.',
  'Cons.',
  'Net',
  'Open',
  'Close',
  'Billable',
  'Demand',
  'Subsidy',
  'Actual bill'
 ];
 if (report.showSavings) headRow.push('Savings');

 const body = report.rows.map(row => {
  const cells = [
   row.label,
   fmtNum(row.import),
   fmtNum(row.export),
   fmtNum(row.generation),
   fmtNum(row.consumption),
   fmtNum(row.net),
   fmtNum(row.opening),
   fmtNum(row.closing),
   fmtNum(row.billable),
   fmtMoney(row.demand, hasUnicode),
   fmtMoney(row.subsidy, hasUnicode),
   fmtMoney(row.amount, hasUnicode)
  ];
  if (report.showSavings) cells.push(fmtMoney(row.savings, hasUnicode));
  return cells;
 });

 const footRow = [
  `Total (${report.recordedFinalCount}/12)`,
  fmtNum(t.import),
  fmtNum(t.export),
  fmtNum(t.generation),
  fmtNum(t.consumption),
  fmtNum(t.net),
  '—',
  '—',
  fmtNum(t.billable),
  fmtMoney(t.demand, hasUnicode),
  fmtMoney(t.subsidy, hasUnicode),
  fmtMoney(t.amount, hasUnicode)
 ];
 if (report.showSavings) footRow.push(fmtMoney(t.savings, hasUnicode));

 const colStyles = { 0: { halign: 'left', cellWidth: 27 } };
 for (let i = 1; i < headRow.length; i++) colStyles[i] = { halign: 'right' };

 autoTable(doc, {
  startY: 50,
  margin: { left: margin, right: margin, bottom: 18 },
  head: [headRow],
  body,
  foot: [footRow],
  showHead: 'everyPage',
  showFoot: 'lastPage',
  styles: {
   font,
   fontSize: 7.2,
   cellPadding: 2.1,
   textColor: [35, 50, 43],
   lineColor: [222, 232, 223],
   lineWidth: 0.2,
   overflow: 'linebreak'
  },
  headStyles: {
   fillColor: [21, 91, 67],
   textColor: [255, 255, 255],
   fontStyle: 'bold',
   halign: 'right',
   fontSize: 7.2
  },
  footStyles: {
   fillColor: [232, 242, 234],
   textColor: [21, 61, 45],
   fontStyle: 'bold',
   halign: 'right',
   fontSize: 7.2
  },
  alternateRowStyles: { fillColor: [250, 252, 250] },
  columnStyles: colStyles,
  didParseCell(data) {
   if (data.section === 'head' && data.column.index === 0) data.cell.styles.halign = 'left';
   if (data.section === 'foot' && data.column.index === 0) data.cell.styles.halign = 'left';
   if (data.section === 'body') {
    const r = report.rows[data.row.index];
    if (r?.provisional) {
     data.cell.styles.fillColor = [255, 246, 227];
     data.cell.styles.textColor = [110, 72, 16];
    }
   }
  },
  didDrawPage() {
   const pageCount = doc.internal.getNumberOfPages();
   const pageNum = doc.internal.getCurrentPageInfo().pageNumber;
   doc.setFont(font, 'normal');
   doc.setFontSize(7);
   doc.setTextColor(115, 128, 118);
   doc.text(
    `Electricity Bill Tracker  •  All energy values in kWh; currency in ${hasUnicode ? '₹' : 'INR'}`,
    margin,
    doc.internal.pageSize.getHeight() - 8
   );
   doc.text(
    `Page ${pageNum} of ${pageCount}`,
    pageW - margin,
    doc.internal.pageSize.getHeight() - 8,
    { align: 'right' }
   );
  }
 });

 // Footnotes
 let y = (doc.lastAutoTable?.finalY || 140) + 6;
 const maxH = doc.internal.pageSize.getHeight() - 16;
 if (y > maxH - 18) {
  doc.addPage();
  y = 16;
 }
 doc.setFont(font, 'normal');
 doc.setFontSize(7.2);
 doc.setTextColor(90, 108, 96);
 const noteLines = [];
 for (const note of report.footnotes) {
  const safeNote = safePdfText(note, hasUnicode);
  noteLines.push(...doc.splitTextToSize(safeNote, pageW - margin * 2));
 }
 for (const line of noteLines) {
  if (y > maxH) {
   doc.addPage();
   y = 16;
  }
  doc.text(line, margin, y);
  y += 3.8;
 }

 const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
 return { doc, hasUnicode, durationMs: Math.round((endedAt - startedAt) * 10) / 10 };
}
