import { groupTotal, sectionTotal } from './format';

// Excel's built-in Indian numbering system format (2-2-3 grouping), with
// negatives in red parentheses to match the printed statement.
const INR_FMT = '[$-en-IN]#,##,##0.00;[RED]([$-en-IN]#,##,##0.00);"–"';

const BORDER = { style: 'thin', color: { argb: 'FFA9A294' } };
const THIN_BOX = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };

// Body rows for one side (Funds or Assets), NOT including the "Total Rs." row —
// that is added separately once both sides are padded to equal height, so the
// totals always land on the same worksheet row regardless of how many lines
// either side has.
function bodyRows(section) {
  const rows = [];
  for (const g of section.groups) {
    const label = g.note ? `${g.label} ${g.note}` : g.label;
    rows.push({ prior: '', priorOuter: groupTotal(g, 'fy25'), label, current: '', currentOuter: groupTotal(g, 'fy26'), bold: true });
    if (g.items) {
      for (const it of g.items) {
        rows.push({ prior: it.fy25, priorOuter: '', label: it.label, current: it.fy26, currentOuter: '', indent: true });
      }
    }
  }
  return rows;
}

function writeSide(ws, startCol, section, years, bodyLen) {
  const rows = bodyRows(section);
  while (rows.length < bodyLen) rows.push({ prior: '', priorOuter: '', label: '', current: '', currentOuter: '' });

  const headerRowIdx = 4;
  const header = ws.getRow(headerRowIdx);
  header.getCell(startCol).value = `${years.prior} (Amt. in ₹)`;
  header.getCell(startCol + 2).value = section.heading;
  header.getCell(startCol + 3).value = `${years.current} (Amt. in ₹)`;
  for (let c = startCol; c <= startCol + 4; c++) {
    const cell = header.getCell(c);
    cell.font = { bold: true, size: 10 };
    cell.alignment = { horizontal: c === startCol + 2 ? 'center' : 'right', vertical: 'middle' };
    cell.border = THIN_BOX;
  }
  header.getCell(startCol + 1).value = '';

  rows.forEach((r, i) => {
    const row = ws.getRow(headerRowIdx + 1 + i);
    const cPrior = row.getCell(startCol);
    const cPriorOuter = row.getCell(startCol + 1);
    const cLabel = row.getCell(startCol + 2);
    const cCurrent = row.getCell(startCol + 3);
    const cCurrentOuter = row.getCell(startCol + 4);

    if (r.prior !== '') { cPrior.value = r.prior; cPrior.numFmt = INR_FMT; }
    if (r.priorOuter !== '') { cPriorOuter.value = r.priorOuter; cPriorOuter.numFmt = INR_FMT; }
    if (r.current !== '') { cCurrent.value = r.current; cCurrent.numFmt = INR_FMT; }
    if (r.currentOuter !== '') { cCurrentOuter.value = r.currentOuter; cCurrentOuter.numFmt = INR_FMT; }
    cLabel.value = r.label;

    [cPrior, cPriorOuter, cCurrent, cCurrentOuter].forEach((c) => {
      c.alignment = { horizontal: 'right' };
      c.font = { bold: Boolean(r.bold), size: 10, color: r.indent ? { argb: 'FF5F5B52' } : undefined };
    });
    cLabel.alignment = { horizontal: 'left', wrapText: true, indent: r.indent ? 1 : 0 };
    cLabel.font = { bold: Boolean(r.bold), size: 10 };
    [cPrior, cPriorOuter, cLabel, cCurrent, cCurrentOuter].forEach((c) => { c.border = THIN_BOX; });
  });

  const totalRowIdx = headerRowIdx + 1 + bodyLen;
  const totalRow = ws.getRow(totalRowIdx);
  const tLabel = totalRow.getCell(startCol + 2);
  const tPriorOuter = totalRow.getCell(startCol + 1);
  const tCurrentOuter = totalRow.getCell(startCol + 4);
  tLabel.value = 'Total Rs.';
  tPriorOuter.value = sectionTotal(section, 'fy25');
  tCurrentOuter.value = sectionTotal(section, 'fy26');
  [tPriorOuter, tCurrentOuter].forEach((c) => { c.numFmt = INR_FMT; c.alignment = { horizontal: 'right' }; });
  for (let c = startCol; c <= startCol + 4; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { bold: true, size: 10 };
    cell.border = { ...THIN_BOX, top: { style: 'thin', color: { argb: 'FF1B1915' } }, bottom: { style: 'double', color: { argb: 'FF1B1915' } } };
  }

  return { headerRowIdx, totalRowIdx };
}

function writeComparisonSheet(wb, rows) {
  const ws = wb.addWorksheet('Books vs Actuals');
  const header = ['Section', 'Group', 'Item', 'Books 31-Mar-2025', 'Signed 31-Mar-2025', 'Difference 2025', 'Books 31-Mar-2026', 'Signed 31-Mar-2026', 'Difference 2026'];
  const headerRow = ws.addRow(header);
  headerRow.font = { bold: true, size: 10 };
  headerRow.eachCell((c) => { c.border = THIN_BOX; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDF2EF' } }; });

  const val = (n) => (n === null || n === undefined ? '' : n);
  for (const r of rows) {
    const row = ws.addRow([
      r.section, r.group, r.item,
      val(r.y25.books), val(r.y25.signed), val(r.y25.diff),
      val(r.y26.books), val(r.y26.signed), val(r.y26.diff),
    ]);
    row.eachCell((c, colNumber) => {
      c.border = THIN_BOX;
      if (colNumber >= 4 && typeof c.value === 'number') c.numFmt = INR_FMT;
      if (colNumber >= 4) c.alignment = { horizontal: 'right' };
    });
    if (r.y25.diff) row.getCell(6).font = { color: { argb: 'FF9E3324' }, bold: true };
    if (r.y26.diff) row.getCell(9).font = { color: { argb: 'FF9E3324' }, bold: true };
  }
  ws.columns = [{ width: 20 }, { width: 42 }, { width: 42 }, ...Array(6).fill({ width: 19 })];
}

export async function downloadBalanceSheetExcel({ meta, funds, assets, comparisonRows }) {
  // Loaded on demand: the Excel library is far larger than the rest of the page.
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Balance Sheet', { pageSetup: { orientation: 'landscape', fitToPage: true } });

  ws.getCell('A1').value = meta.entity;
  ws.getCell('A1').font = { bold: true, size: 12 };
  ws.getCell('A2').value = meta.title;
  ws.getCell('A2').font = { bold: true, size: 14 };

  const bodyLen = Math.max(bodyRows(funds).length, bodyRows(assets).length);
  writeSide(ws, 1, funds, meta.years, bodyLen);
  writeSide(ws, 7, assets, meta.years, bodyLen);

  ws.columns = [
    { width: 18 }, { width: 18 }, { width: 46 }, { width: 18 }, { width: 18 },
    { width: 3 },
    { width: 18 }, { width: 18 }, { width: 46 }, { width: 18 }, { width: 18 },
  ];

  if (comparisonRows) writeComparisonSheet(wb, comparisonRows);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${meta.entity} - Schedule VIII - ${meta.years.current.replace(/,\s*/, ' ')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
