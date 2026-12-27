import { groupTotal, sectionTotal } from './format';

// Excel's built-in Indian numbering system format (2-2-3 grouping), with
// negatives in red parentheses to match the printed statement.
const INR_FMT = '[$-en-IN]#,##,##0.00;[RED]([$-en-IN]#,##,##0.00);"–"';

const BORDER = { style: 'thin', color: { argb: 'FFA9A294' } };
const THIN_BOX = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };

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

    const set = (c, v) => { if (v !== '' && v !== undefined && v !== null) { c.value = v; c.numFmt = INR_FMT; } };
    set(cPrior, r.prior); set(cPriorOuter, r.priorOuter); set(cCurrent, r.current); set(cCurrentOuter, r.currentOuter);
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
  totalRow.getCell(startCol + 2).value = 'Total Rs.';
  const tPriorOuter = totalRow.getCell(startCol + 1);
  const tCurrentOuter = totalRow.getCell(startCol + 4);
  tPriorOuter.value = sectionTotal(section, 'fy25');
  tCurrentOuter.value = sectionTotal(section, 'fy26');
  [tPriorOuter, tCurrentOuter].forEach((c) => { c.numFmt = INR_FMT; c.alignment = { horizontal: 'right' }; });
  for (let c = startCol; c <= startCol + 4; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { bold: true, size: 10 };
    cell.border = { ...THIN_BOX, top: { style: 'thin', color: { argb: 'FF1B1915' } }, bottom: { style: 'double', color: { argb: 'FF1B1915' } } };
  }
}

function styleHeader(row) {
  row.font = { bold: true, size: 10 };
  row.eachCell((c) => { c.border = THIN_BOX; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDF2EF' } }; });
}
function styleNumRow(row, fromCol) {
  row.eachCell((c, n) => {
    c.border = THIN_BOX;
    if (n >= fromCol) { c.alignment = { horizontal: 'right' }; if (typeof c.value === 'number') c.numFmt = INR_FMT; }
  });
}

const YRS = [["25", "FY 2024-25"], ["26", "FY 2025-26"]];
const v = (n) => (n === undefined || n === null ? "" : n);
const yearCols = (o) => YRS.flatMap(([s]) => [v(o[`fy${s}`]), v(o[`signed${s}`]), v(o[`diff${s}`])]);
const yearHeads = () => YRS.flatMap(([, l]) => [`Books ${l}`, `Signed ${l}`, `Difference ${l}`]);
function redDiffs(row, first) {
  for (const c of [first + 2, first + 5]) if (typeof row.getCell(c).value === "number" && row.getCell(c).value !== 0) row.getCell(c).font = { color: { argb: "FF9E3324" }, bold: true };
}

function writeScheduleSheet(wb, schedule) {
  const ws = wb.addWorksheet(`Schedule ${schedule.id}`);
  ws.addRow([schedule.title]).font = { bold: true, size: 12 };
  ws.addRow([]);
  styleHeader(ws.addRow(["Particulars", ...yearHeads()]));
  const tot = (kind) => {
    const o = {};
    for (const [s, y] of [["25", 2025], ["26", 2026]]) {
      o[`fy${s}`] = kind === "sub" ? schedule[`subTotal${s}`] : schedule[`total${s}`];
      o[`signed${s}`] = kind === "sub" ? schedule.signedSubTotals[y] : schedule.signedTotals[y];
      o[`diff${s}`] = o[`signed${s}`] === null || o[`signed${s}`] === undefined ? null : Math.round((o[`fy${s}`] - o[`signed${s}`]) * 100) / 100;
    }
    return o;
  };
  const add = (label, o, bold) => {
    const r = ws.addRow([label, ...yearCols(o)]);
    if (bold) r.font = { bold: true, size: 10 };
    styleNumRow(r, 2);
    redDiffs(r, 2);
  };
  for (const g of schedule.groups) {
    add(g.label, g, true);
    for (const it of g.items) add(`    ${it.label}`, it);
  }
  if (schedule.id === "K") {
    add("Sub Total", tot("sub"), true);
    add(schedule.less.label, schedule.less);
  }
  add("Total Rs.", tot("total"), true);
  ws.columns = [{ width: 60 }, ...Array(6).fill({ width: 19 })];
}

function writeComparisonSheet(wb, rows) {
  const ws = wb.addWorksheet("Books vs Actuals");
  styleHeader(ws.addRow(["Section", "Group", "Item", ...yearHeads()]));
  for (const r of rows) {
    const o = { fy25: r.y25.books, signed25: r.y25.signed, diff25: r.y25.diff, fy26: r.y26.books, signed26: r.y26.signed, diff26: r.y26.diff };
    const row = ws.addRow([r.section, r.group, r.item, ...yearCols(o)]);
    styleNumRow(row, 4);
    redDiffs(row, 4);
  }
  ws.columns = [{ width: 14 }, { width: 46 }, { width: 46 }, ...Array(6).fill({ width: 19 })];
}

export async function downloadIncomeExpenditureExcel({ meta, expenditure, income, scheduleJ, scheduleK, comparisonRows }) {
  // Loaded on demand: the Excel library is far larger than the rest of the page.
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Schedule IX', { pageSetup: { orientation: 'landscape', fitToPage: true } });

  ws.getCell('A1').value = `${meta.entity} · ${meta.registration}`;
  ws.getCell('A1').font = { bold: true, size: 12 };
  ws.getCell('A2').value = meta.title;
  ws.getCell('A2').font = { bold: true, size: 14 };

  const bodyLen = Math.max(bodyRows(expenditure).length, bodyRows(income).length);
  writeSide(ws, 1, expenditure, meta.years, bodyLen);
  writeSide(ws, 7, income, meta.years, bodyLen);
  ws.columns = [
    { width: 18 }, { width: 18 }, { width: 46 }, { width: 18 }, { width: 18 },
    { width: 3 },
    { width: 18 }, { width: 18 }, { width: 46 }, { width: 18 }, { width: 18 },
  ];

  writeScheduleSheet(wb, scheduleJ);
  writeScheduleSheet(wb, scheduleK);
  if (comparisonRows) writeComparisonSheet(wb, comparisonRows);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${meta.entity} - Schedule IX - ${meta.years.current.replace(/,\s*/, ' ')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
