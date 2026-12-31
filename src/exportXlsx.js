import { zipSync, strToU8 } from 'fflate';
import { exportFilename, sanitizeSpreadsheetText } from './exportReport.js';

function xmlEscape(value) {
 return String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');
}

function colLetter(index) {
 let n = index + 1;
 let out = '';
 while (n > 0) {
  const rem = (n - 1) % 26;
  out = String.fromCharCode(65 + rem) + out;
  n = Math.floor((n - 1) / 26);
 }
 return out;
}

function strCell(r, c, value, style = 0) {
 const safe = sanitizeSpreadsheetText(value);
 return `<c r="${colLetter(c)}${r}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(safe)}</t></is></c>`;
}

function numCell(r, c, value, style = 3) {
 if (value === null || value === undefined || !Number.isFinite(Number(value))) {
  return strCell(r, c, '—', style === 4 ? 7 : 6);
 }
 return `<c r="${colLetter(c)}${r}" s="${style}" t="n"><v>${Number(value)}</v></c>`;
}

function buildRowXml(rowNum, cells, height) {
 const ht = height ? ` ht="${height}" customHeight="1"` : '';
 return `<row r="${rowNum}"${ht}>${cells.join('')}</row>`;
}

/**
 * Generate a genuine OOXML .xlsx file locally in the browser.
 * Includes formatted green headers, numeric & INR currency cell types,
 * column widths, frozen header row, annual summary section, and
 * formula-injection protection.
 */
export function buildXlsxBytes(report) {
 const hasSavings = !!report.showSavings;
 const headers = [
  'Billing month',
  'Status',
  'Import (kWh)',
  'Export (kWh)',
  'Solar generation (kWh)',
  'Consumption (kWh)',
  'Net usage (kWh)',
  'Opening surplus (kWh)',
  'Closing surplus (kWh)',
  'Billable units (kWh)',
  'Demand charges (₹)',
  'Subsidy (₹)',
  'Actual bill (₹)'
 ];
 if (hasSavings) headers.push('Est. solar savings (₹)');

 const widths = [20, 22, 14, 14, 19, 17, 15, 19, 19, 17, 17, 14, 16];
 if (hasSavings) widths.push(19);

 const rowsXml = [];
 // Title rows (1-3)
 rowsXml.push(buildRowXml(1, [strCell(1, 0, `${report.title} — ${report.subtitle}`, 1)], 28));
 rowsXml.push(buildRowXml(2, [
  strCell(2, 0, `Annual cycle: ${report.cycleLabel} | Utility: ${report.distributor} | Capacity: ${report.solarCapacity} kW | Generated: ${report.generatedAt}`, 2)
 ], 20));
 rowsXml.push(buildRowXml(3, [], 8));

 // Header row (4) - frozen below this row
 const headerRowNum = 4;
 rowsXml.push(buildRowXml(headerRowNum, headers.map((h, i) => strCell(headerRowNum, i, h, 5)), 26));

 // Monthly rows
 let r = headerRowNum + 1;
 for (const row of report.rows) {
  const isProv = row.provisional;
  const nStyle = isProv ? 8 : 3;
  const cStyle = isProv ? 9 : 4;
  const tStyle = isProv ? 10 : 0;
  const cells = [
   strCell(r, 0, row.label, tStyle),
   strCell(r, 1, row.status, tStyle),
   numCell(r, 2, row.import, nStyle),
   numCell(r, 3, row.export, nStyle),
   numCell(r, 4, row.generation, nStyle),
   numCell(r, 5, row.consumption, nStyle),
   numCell(r, 6, row.net, nStyle),
   numCell(r, 7, row.opening, nStyle),
   numCell(r, 8, row.closing, nStyle),
   numCell(r, 9, row.billable, nStyle),
   numCell(r, 10, row.demand, cStyle),
   numCell(r, 11, row.subsidy, cStyle),
   numCell(r, 12, row.amount, cStyle)
  ];
  if (hasSavings) cells.push(numCell(r, 13, row.savings, cStyle));
  rowsXml.push(buildRowXml(r, cells, 20));
  r++;
 }

 // Final-bill annual totals row
 const t = report.finalTotals;
 const totalCells = [
  strCell(r, 0, `Final-bill total (${report.recordedFinalCount}/12)`, 11),
  strCell(r, 1, report.provisionalCount ? 'Excludes provisional*' : 'Final bills only', 11),
  numCell(r, 2, t.import, 12),
  numCell(r, 3, t.export, 12),
  numCell(r, 4, t.generation, 12),
  numCell(r, 5, t.consumption, 12),
  numCell(r, 6, t.net, 12),
  strCell(r, 7, '—', 14),
  strCell(r, 8, '—', 14),
  numCell(r, 9, t.billable, 12),
  numCell(r, 10, t.demand, 13),
  numCell(r, 11, t.subsidy, 13),
  numCell(r, 12, t.amount, 13)
 ];
 if (hasSavings) totalCells.push(numCell(r, 13, t.savings, 13));
 rowsXml.push(buildRowXml(r, totalCells, 24));
 r += 2;

 // Summary block
 rowsXml.push(buildRowXml(r, [strCell(r, 0, 'Annual summary', 5), strCell(r, 1, 'Value', 5)], 22));
 r++;
 const summaryPairs = [
  ['Recorded final bills', `${report.recordedFinalCount} / 12 months`],
  ['Provisional months (excluded from totals)', String(report.provisionalCount)],
  ['Earliest final opening surplus (kWh)', report.openingSurplusStart],
  ['Latest final closing surplus (kWh)', report.closingSurplusEnd],
  ['Location', report.location]
 ];
 for (const [k, v] of summaryPairs) {
  rowsXml.push(buildRowXml(r, [
   strCell(r, 0, k, 0),
   typeof v === 'number' ? numCell(r, 1, v, 3) : strCell(r, 1, v ?? '—', 6)
  ], 20));
  r++;
 }

 r += 1;
 for (const note of report.footnotes) {
  rowsXml.push(buildRowXml(r, [strCell(r, 0, note, 2)], 18));
  r++;
 }

 const lastCol = colLetter(headers.length - 1);
 const colsXml = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');

 const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
 <sheetViews>
  <sheetView workbookViewId="0">
   <pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/>
  </sheetView>
 </sheetViews>
 <cols>${colsXml}</cols>
 <sheetData>${rowsXml.join('')}</sheetData>
 <mergeCells count="2">
  <mergeCell ref="A1:${lastCol}1"/>
  <mergeCell ref="A2:${lastCol}2"/>
 </mergeCells>
 <pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

 const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
 <numFmts count="2">
  <numFmt numFmtId="164" formatCode="#,##0.00"/>
  <numFmt numFmtId="165" formatCode="&quot;₹&quot;#,##0.00"/>
 </numFmts>
 <fonts count="5">
  <font><sz val="10"/><color rgb="FF23322B"/><name val="Calibri"/></font>
  <font><b/><sz val="15"/><color rgb="FF153D2D"/><name val="Calibri"/></font>
  <font><i/><sz val="9"/><color rgb="FF5A6B60"/><name val="Calibri"/></font>
  <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  <font><b/><sz val="10"/><color rgb="FF153D2D"/><name val="Calibri"/></font>
 </fonts>
 <fills count="5">
  <fill><patternFill patternType="none"/></fill>
  <fill><patternFill patternType="gray125"/></fill>
  <fill><patternFill patternType="solid"><fgColor rgb="FF155B43"/></patternFill></fill>
  <fill><patternFill patternType="solid"><fgColor rgb="FFFFF6E3"/></patternFill></fill>
  <fill><patternFill patternType="solid"><fgColor rgb="FFEAF3EB"/></patternFill></fill>
 </fills>
 <borders count="2">
  <border><left/><right/><top/><bottom/><diagonal/></border>
  <border>
   <left style="thin"><color rgb="FFD9E2D9"/></left>
   <right style="thin"><color rgb="FFD9E2D9"/></right>
   <top style="thin"><color rgb="FFD9E2D9"/></top>
   <bottom style="thin"><color rgb="FFD9E2D9"/></bottom>
   <diagonal/>
  </border>
 </borders>
 <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
 <cellXfs count="15">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
  <xf numFmtId="0" fontId="1" fillId="0" borderId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
  <xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
  <xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  <xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  <xf numFmtId="0" fontId="3" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  <xf numFmtId="164" fontId="0" fillId="3" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  <xf numFmtId="165" fontId="0" fillId="3" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  <xf numFmtId="0" fontId="0" fillId="3" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
  <xf numFmtId="0" fontId="4" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
  <xf numFmtId="164" fontId="4" fillId="4" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  <xf numFmtId="165" fontId="4" fillId="4" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  <xf numFmtId="0" fontId="4" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
 </cellXfs>
 <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

 const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="xml" ContentType="application/xml"/>
 <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
 <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
 <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

 const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

 const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
 <sheets><sheet name="Annual Summary" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

 const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
 <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

 return zipSync({
  '[Content_Types].xml': strToU8(contentTypesXml),
  '_rels/.rels': strToU8(rootRelsXml),
  'xl/workbook.xml': strToU8(workbookXml),
  'xl/_rels/workbook.xml.rels': strToU8(workbookRelsXml),
  'xl/styles.xml': strToU8(stylesXml),
  'xl/worksheets/sheet1.xml': strToU8(sheetXml)
 }, { level: 6 });
}

export async function downloadExcelReport(report, months) {
 const bytes = buildXlsxBytes(report);
 const blob = new Blob([bytes], {
  type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
 });
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a');
 a.href = url;
 a.download = exportFilename(months, 'xlsx');
 a.click();
 setTimeout(() => URL.revokeObjectURL(url), 1500);
}
