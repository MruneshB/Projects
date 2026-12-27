// Builds the demo data for both report apps from chart.mjs.
//
//   node sample-data/generate.mjs
//
// It writes, for each app, the same three files a real deployment has:
//   src/data/mapping.js        statement line -> Books account codes
//   src/data/booksSnapshot.js  account balances in the shape the Catalyst
//                              functions return them from Zoho Books
//   src/data/signed.js         the "signed statement" figures each line is
//                              compared with
//
// The books it produces are internally consistent: assets equal funds and
// liabilities plus the year's surplus at every 31 March, depreciation in the
// Income & Expenditure Account equals the movement in accumulated
// depreciation, and retained earnings roll forward year to year. All of it is
// invented; a fixed seed keeps the output identical between runs.

import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { plAccounts, bsAccounts, depreciationLinks, BANK, IE_OPENING, lineSide } from './chart.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const AS_OF = '2026-12-27T06:30:00.000Z';
const CRORE = 1e9; // paise in one crore of rupees

// ---- seeded random numbers (mulberry32) -------------------------------------
let seed = 20261227;
function rand() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const around = (centre, spread) => centre * (1 + (rand() * 2 - 1) * spread);
const R = (paise) => paise / 100;
const isIncome = (a) => /income/i.test(a.kind);

// ---- Income & Expenditure: FY2025 and FY2026 totals per account -------------
const pl = plAccounts.map((a) => {
  const fy26 = Math.round(around(a.fy26, 0.03) * CRORE);
  const fy25 = Math.round(fy26 * around(0.9, 0.04));
  return { ...a, p: { 2025: fy25, 2026: fy26 } };
});
const plByCode = new Map(pl.map((a) => [a.code, a]));
const surplus = { 2024: Math.round(around(0.85, 0.02) * CRORE) };
const plTotals = {};
for (const y of [2025, 2026]) {
  let income = 0;
  let expense = 0;
  for (const a of pl) (isIncome(a) ? (income += a.p[y]) : (expense += a.p[y]));
  plTotals[y] = { income, expense };
  surplus[y] = income - expense;
}

// ---- Balance Sheet: balances at three year ends -----------------------------
const depByAccum = Object.fromEntries(Object.entries(depreciationLinks).map(([exp, acc]) => [acc, exp]));
const bs = bsAccounts.map((a) => {
  const scale = around(1, 0.015);
  const p = {};
  for (const y of [2024, 2025, 2026]) {
    if (a.cls === 'dep' && y > 2024) p[y] = p[y - 1] - plByCode.get(depByAccum[a.code]).p[y];
    else if (y > 2024 && a.base[y] === a.base[y - 1]) p[y] = p[y - 1];
    else p[y] = Math.round(a.base[y] * scale * CRORE);
  }
  return { ...a, p };
});

const sumSide = (y, side) => bs.filter((a) => a.side === side).reduce((t, a) => t + a.p[y], 0);
const retained = { 2024: 0, 2025: surplus[2024], 2026: surplus[2024] + surplus[2025] };
const bank = { 2024: Math.round(around(0.9, 0.02) * CRORE) };
// The opening Income & Expenditure balance is whatever makes 31 March 2024 balance...
const ieOpening = sumSide(2024, 'A') + bank[2024] - sumSide(2024, 'L') - retained[2024] - surplus[2024];
// ...and after that the operating bank account absorbs each year's cash movement.
for (const y of [2025, 2026]) {
  bank[y] = sumSide(y, 'L') + ieOpening + retained[y] + surplus[y] - sumSide(y, 'A');
  if (bank[y] < 0.2 * CRORE) throw new Error(`Bank balance for ${y} is implausibly low: ${R(bank[y])}`);
}

function bsLeaves(y) {
  const leaves = bs.filter((a) => a.p[y] !== 0)
    .map((a) => ({ code: a.code, name: a.name, balance: R(a.p[y]), accountId: null, side: a.side, cls: a.cls }));
  leaves.push({ code: BANK.code, name: BANK.name, balance: R(bank[y]), accountId: null, side: 'A', cls: null });
  leaves.push({ code: IE_OPENING.code, name: IE_OPENING.name, balance: R(ieOpening), accountId: null, side: 'L', cls: null });
  if (retained[y]) leaves.push({ code: 'System Default', name: 'Retained Earnings', balance: R(retained[y]), accountId: null, side: 'L', cls: null });
  return leaves.sort((a, b) => a.code.localeCompare(b.code));
}
const plLeaves = (y) => pl.map((a) => ({ code: a.code, name: a.name, balance: R(a.p[y]), accountId: null, kind: a.kind }));

// Proof that the generated books balance.
for (const y of [2024, 2025, 2026]) {
  const assets = sumSide(y, 'A') + bank[y];
  const liabilities = sumSide(y, 'L') + ieOpening + retained[y];
  if (assets - liabilities !== surplus[y]) throw new Error(`Books do not balance at 31 March ${y}`);
}

// ---- line totals, as the report engines compute them ------------------------
const plLineIsIncome = (key) => (key.startsWith('Sch. K|||') && !key.includes('Less:')) || key.startsWith('Income|||');
const plLine = {};
for (const a of pl) {
  plLine[a.line] ??= { 2025: 0, 2026: 0 };
  const sign = isIncome(a) === plLineIsIncome(a.line) ? 1 : -1;
  for (const y of [2025, 2026]) plLine[a.line][y] += sign * a.p[y];
}

const allBs = [...bs, { ...BANK, side: 'A', cls: null, p: bank }];
const bsLine = {};
for (const a of allBs) {
  if (!a.line || a.line === 'FA') continue;
  bsLine[a.line] ??= { 2025: 0, 2026: 0 };
  const sign = a.side === lineSide[a.line] ? 1 : -1;
  for (const y of [2025, 2026]) bsLine[a.line][y] += sign * a.p[y];
}
const fixed = {};
for (const cls of ['imm', 'ff']) {
  fixed[cls] = {};
  for (const y of [2025, 2026]) {
    const f = { opening: 0, additions: 0, deductions: 0, depreciation: 0 };
    for (const a of bs.filter((x) => x.cls && (x.code.startsWith('11') ? 'imm' : 'ff') === cls)) {
      f.opening += a.p[y - 1];
      const delta = a.p[y] - a.p[y - 1];
      if (a.cls === 'dep') f.depreciation += delta;
      else if (delta > 0) f.additions += delta;
      else f.deductions += delta;
    }
    fixed[cls][y] = f;
  }
}

// ---- the "signed statement" --------------------------------------------------
// It agrees with the books except for three differences, put in on purpose so
// the comparison columns have something to show:
//   1. FY2026: an audit-fee provision the auditors added after the books closed.
//   2. FY2025: telephone costs were grouped under miscellaneous expenses.
//   3. Both years: the unmapped suspense account is shown under sundry credit
//      balances; FY2025 retention money is shown under liabilities for expenses.
const PROVISION = 45000000; // Rs 4,50,000.00
const suspense = bs.find((a) => a.code === '33990').p;
const retention = bs.find((a) => a.code === '33320').p;
const tel = 'Sch. J|||Telephone and internet';
const misc = 'Sch. J|||Miscellaneous expenses';

const plSigned = Object.fromEntries(Object.entries(plLine).map(([k, v]) => [k, [v[2025], v[2026]]]));
plSigned['Face|||Audit Fees'][1] += PROVISION;
plSigned[misc][0] += plSigned[tel][0];
plSigned[tel][0] = 0;
const sumKeys = (test, i) => Object.entries(plSigned).filter(([k]) => test(k)).reduce((t, [, v]) => t + v[i], 0);
const lessKey = Object.keys(plSigned).find((k) => k.includes('Less:'));
const plSignedTotals = { J: [], Ksub: [], K: [], surplus: [surplus[2025], surplus[2026] - PROVISION] };
for (const i of [0, 1]) {
  plSignedTotals.J[i] = sumKeys((k) => k.startsWith('Sch. J|||'), i);
  plSignedTotals.Ksub[i] = sumKeys((k) => k.startsWith('Sch. K|||') && k !== lessKey, i);
  plSignedTotals.K[i] = plSignedTotals.Ksub[i] - plSigned[lessKey][i];
}

const bsSigned = Object.fromEntries(Object.entries(bsLine).map(([k, v]) => [k, [v[2025], v[2026]]]));
bsSigned.LB_EXP[0] += retention[2025];
bsSigned.LB_SCB[0] += suspense[2025] - retention[2025];
bsSigned.LB_EXP[1] += PROVISION;
bsSigned.LB_SCB[1] += suspense[2026];
bsSigned.IE_OPEN = [ieOpening + retained[2025], ieOpening + retained[2026]];
bsSigned.IE_SURP = [surplus[2025], surplus[2026] - PROVISION];
const bsGroups = {};
for (const [cls, tag] of [['imm', 'FA_IMM'], ['ff', 'FA_FF']]) {
  const f = fixed[cls];
  const net = (y) => f[y].opening + f[y].additions + f[y].deductions + f[y].depreciation;
  // Comparatives are signed in total only, so the prior year has no line figures.
  bsSigned[`${tag}_OPEN`] = [null, f[2026].opening];
  bsSigned[`${tag}_ADD`] = [null, f[2026].additions];
  bsSigned[`${tag}_DED`] = [null, f[2026].deductions];
  bsSigned[`${tag}_DEP`] = [null, f[2026].depreciation];
  bsGroups[tag] = [net(2025), net(2026)];
}
const assetsTotal = (y) => sumSide(y, 'A') + bank[y] - bs.filter((a) => a.side === 'L' && lineSide[a.line] === 'A').reduce((t, a) => t + a.p[y], 0);
const bsSignedTotals = { L: {}, A: {} };
for (const y of [2025, 2026]) bsSignedTotals.L[y] = bsSignedTotals.A[y] = assetsTotal(y);

// ---- write the files ----------------------------------------------------------
const rupees = (v) => (v === null ? null : R(v));
const mapRupees = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(rupees)]));
const HEAD = '// GENERATED by sample-data/generate.mjs. Do not edit by hand.\n// Demo data for a fictional trust. No real organisation or figure is used.\n';
const js = (v) => JSON.stringify(v, null, 2);
function write(app, file, body) {
  const dir = join(ROOT, app, 'src', 'data');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, file), HEAD + body);
}
function mappingOf(accounts) {
  const m = {};
  for (const a of accounts) if (a.line && a.line !== 'FA') (m[a.line] ??= []).push(a.code);
  return m;
}

write('pl-app', 'mapping.js', `// Statement line -> Books account codes. Each code sits on exactly one line.\nexport default ${js(mappingOf(pl))};\n`);
write('pl-app', 'booksSnapshot.js',
  `// Profit & Loss leaves (year totals) per financial year.\nexport const asOf = ${js(AS_OF)};\nexport const pl = ${JSON.stringify({ 2025: plLeaves(2025), 2026: plLeaves(2026) })};\n`);
write('pl-app', 'signed.js',
  `// Signed-statement figure per line: [FY2025, FY2026].\nexport const lines = ${js(mapRupees(plSigned))};\nexport const totals = ${js(mapRupees(plSignedTotals))};\n`);

write('bs-app', 'mapping.js', `// Statement line -> Books account codes. Each code sits on exactly one line.\nexport default ${js(mappingOf(allBs))};\n`);
write('bs-app', 'booksSnapshot.js',
  `// Balance Sheet leaves at each 31 March, plus Profit & Loss totals per year.\nexport const asOf = ${js(AS_OF)};\n` +
  `export const bs = ${JSON.stringify({ 2024: bsLeaves(2024), 2025: bsLeaves(2025), 2026: bsLeaves(2026) })};\n` +
  `export const pl = ${JSON.stringify({ 2025: { income: R(plTotals[2025].income), expense: R(plTotals[2025].expense) }, 2026: { income: R(plTotals[2026].income), expense: R(plTotals[2026].expense) } })};\n`);
write('bs-app', 'signed.js',
  `// Signed-statement figure per line: [31 March 2025, 31 March 2026].\nexport const lines = ${js(mapRupees(bsSigned))};\nexport const groups = ${js(mapRupees(bsGroups))};\n` +
  `export const totals = ${js({ L: { 2025: R(bsSignedTotals.L[2025]), 2026: R(bsSignedTotals.L[2026]) }, A: { 2025: R(bsSignedTotals.A[2025]), 2026: R(bsSignedTotals.A[2026]) } })};\n`);

const cr = (p) => `${(p / CRORE).toFixed(2)} cr`;
console.log(`P&L accounts ${pl.length}, Balance Sheet accounts ${allBs.length + 2}`);
for (const y of [2025, 2026]) {
  console.log(`FY${y}: income ${cr(plTotals[y].income)}, expenditure ${cr(plTotals[y].expense)}, surplus ${cr(surplus[y])}, total assets ${cr(assetsTotal(y))}, operating bank ${cr(bank[y])}`);
}
