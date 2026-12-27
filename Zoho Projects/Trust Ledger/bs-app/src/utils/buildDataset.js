import mapping from '../data/mapping.js';
import { layout, signedTotals, IE_GROUP_LABEL } from '../data/layout.js';
import { IE_ACCOUNTS, IMMOVABLE_CODE_PREFIX } from '../data/balanceSheet.js';

// The Schedule VIII engine. Everything the page shows is computed here from
// raw Zoho Books pulls — the baked snapshot and an in-app Refresh go through
// exactly this code, so nothing is ever hand-transcribed.
//
// Input
//   bs: { 2024: leaves, 2025: leaves, 2026: leaves }  Books Balance Sheet at each
//       31 March (flattened leaves from functions/bs-refresh-api). The earlier
//       year is needed for the opening side of the fixed-asset schedules.
//   pl: { 2025: {income, expense}, 2026: {...} }       Books P&L totals per FY.
//
// Rules
//   Coded line   Σ Books closing balances of its account codes (mapping.js),
//                each code once. An account on the OTHER side of the balance
//                sheet from the line is subtracted (e.g. a liability such as
//                unallocated receipts mapped to an income-outstanding line).
//   Fixed assets Immovable (Sch. E-1) = the land & building accounts (codes
//                starting IMMOVABLE_CODE_PREFIX), cost and accumulated
//                depreciation alike; everything else in Books'
//                Fixed Assets / Accumulated Depreciation is Sch. E-2. For a
//                year: opening = prior 31-Mar net; additions / deductions =
//                per-account rises / falls in gross block; depreciation = the
//                year's change in accumulated depreciation.
//   I&E Account  Surplus = that year's Books P&L (income − expenditure) — the
//                same figure the Income & Expenditure report shows. "Balance
//                as per last Balance Sheet" = the balancing figure: total
//                Property & Assets − all other Funds & Liabilities − Surplus.
//                So the statement always balances, and checks[] proves the
//                balancing figure against Books' own I&E accounts.

export const YEARS = [2025, 2026];
const IE_CODES = new Set(IE_ACCOUNTS);

// ---- paise-exact arithmetic ------------------------------------------------
const P = (n) => Math.round((Number(n) || 0) * 100);
const R = (p) => p / 100;
const r2 = (n) => R(P(n));

// ---- normalising raw pulls -------------------------------------------------
// Books reports two different "System Default" rows (Retained Earnings and
// Opening Balance Adjustments) under the same code, so key those by name.
export function normalizeBs(leaves) {
  return leaves.map((l) => {
    const path = String(l.path || '');
    const side = l.side || (path.includes('Liabilities & Equities') ? 'L' : 'A');
    const cls = l.cls !== undefined ? l.cls
      : path.includes('Accumulated Depreciation') ? 'dep'
      : path.includes('Fixed Assets') ? 'gross' : null;
    const code = String(l.code);
    const id = code === 'System Default' ? `SD:${l.name}` : code;
    return { id, code, name: l.name, balance: Number(l.balance) || 0, accountId: l.accountId || null, side, cls };
  });
}

// P&L leaves -> { income, expense } (sections named "…Income" are income).
export function plTotals(leaves) {
  let inc = 0;
  let exp = 0;
  for (const l of leaves) {
    const section = l.kind || (String(l.path || '').split(' > ')[1] || '');
    if (/income/i.test(section)) inc += P(l.balance);
    else exp += P(l.balance);
  }
  return { income: R(inc), expense: R(exp) };
}

const faClass = (a) => (a.code.startsWith(IMMOVABLE_CODE_PREFIX) ? 'imm' : 'ff');

function indexYear(leaves) {
  const byId = new Map();
  for (const a of leaves) {
    const prev = byId.get(a.id);
    byId.set(a.id, prev ? { ...prev, balance: prev.balance + a.balance } : { ...a });
  }
  return byId;
}

// ---- line computations -----------------------------------------------------
function codedLine(key, lineSide, byId, used) {
  let p = 0;
  const rows = [];
  for (const code of mapping[key] || []) {
    const a = byId.get(code);
    used.add(code);
    if (!a) continue; // zero-balance accounts are omitted from Books' report
    const sign = a.side === lineSide ? 1 : -1;
    p += sign * P(a.balance);
    rows.push({ code, name: a.name, balance: r2(sign * a.balance), accountId: a.accountId, netted: sign < 0 });
  }
  return { value: R(p), rows };
}

function fixedAssets(byNow, byPrev, used) {
  const out = { imm: {}, ff: {} };
  for (const k of ['imm', 'ff']) {
    out[k] = { opening: 0, additions: 0, deductions: 0, depreciation: 0, rows: { opening: [], additions: [], deductions: [], depreciation: [] } };
  }
  const ids = new Set([...byNow.keys(), ...byPrev.keys()]);
  for (const id of ids) {
    const now = byNow.get(id);
    const prev = byPrev.get(id);
    const a = now || prev;
    if (!a.cls) continue;
    used.add(id);
    const k = faClass(a);
    const bNow = now ? now.balance : 0;
    const bPrev = prev ? prev.balance : 0;
    const f = out[k];
    const row = (balance) => ({ code: a.code, name: a.name, balance: r2(balance), accountId: a.accountId });
    if (Math.abs(bPrev) >= 0.005) { f.opening += P(bPrev); f.rows.opening.push(row(bPrev)); }
    const delta = bNow - bPrev;
    if (Math.abs(delta) < 0.005) continue;
    if (a.cls === 'dep') { f.depreciation += P(delta); f.rows.depreciation.push(row(delta)); }
    else if (delta > 0) { f.additions += P(delta); f.rows.additions.push(row(delta)); }
    else { f.deductions += P(delta); f.rows.deductions.push(row(delta)); }
  }
  for (const k of ['imm', 'ff']) for (const part of ['opening', 'additions', 'deductions', 'depreciation']) out[k][part] = R(out[k][part]);
  return out;
}

const sumItems = (items, pick) => R(items.reduce((acc, it) => acc + P(pick(it)), 0));

// ---- the build -------------------------------------------------------------
export function buildDataset({ bs, pl, asOf }) {
  const norm = {};
  for (const y of Object.keys(bs)) norm[y] = normalizeBs(bs[y]);
  const idx = Object.fromEntries(Object.entries(norm).map(([y, l]) => [y, indexYear(l)]));

  const values = {}; // year -> key -> number
  const drill = {}; // year -> key -> { rows, parts? }
  const checks = {};

  for (const y of YEARS) {
    const byId = idx[y];
    const byPrev = idx[y - 1] || new Map();
    const used = new Set(IE_CODES);
    const v = {};
    const d = {};
    const fa = fixedAssets(byId, byPrev, used);

    for (const section of layout) {
      for (const g of section.groups) {
        for (const line of g.items || [g]) {
          const [kind, cls, part] = line.rule.split(':');
          if (kind === 'codes') {
            const res = codedLine(line.key, section.side, byId, used);
            v[line.key] = res.value;
            d[line.key] = { rows: res.rows };
          } else if (kind === 'fa') {
            v[line.key] = fa[cls][part];
            d[line.key] = { rows: fa[cls].rows[part], fa: { cls, part } };
          } else if (kind === 'nil') {
            v[line.key] = 0;
          }
        }
      }
    }

    // Totals excluding the I&E Account, then the I&E block.
    const [fundsSec, assetsSec] = layout;
    const totalOf = (section, skipIE) => R(section.groups.reduce((acc, g) => {
      if (skipIE && g.label === IE_GROUP_LABEL) return acc;
      return acc + (g.items || [g]).reduce((b, l) => b + P(v[l.key] ?? 0), 0);
    }, 0));
    const assetsTotal = totalOf(assetsSec, false);
    const fundsExIE = totalOf(fundsSec, true);
    const plY = pl[y] || { income: 0, expense: 0 };
    const surplus = r2(plY.income - plY.expense);
    const opening = r2(assetsTotal - fundsExIE - surplus);
    v.IE_SURP = surplus;
    v.IE_OPEN = opening;

    // Cross-checks against Books' own books.
    const booksIEparts = [...IE_CODES].map((id) => byId.get(id)).filter(Boolean)
      .map((a) => ({ code: a.code === 'System Default' ? a.name : a.code, name: a.name, balance: r2(a.balance), accountId: a.accountId }));
    const booksIE = sumItems(booksIEparts, (r) => r.balance);
    const unmapped = [...byId.values()]
      .filter((a) => !used.has(a.id) && Math.abs(a.balance) >= 0.005)
      .map((a) => ({ code: a.code === 'System Default' ? a.name : a.code, name: a.name, balance: r2(a.balance), side: a.side, accountId: a.accountId }))
      .sort((x, z) => Math.abs(z.balance) - Math.abs(x.balance));
    // opening − Books I&E = (unmapped liabilities) − (unmapped assets)
    const unmappedNet = R(unmapped.reduce((acc, a) => acc + (a.side === 'L' ? P(a.balance) : -P(a.balance)), 0));
    let aAll = 0;
    let lAll = 0;
    for (const a of byId.values()) (a.side === 'A' ? (aAll += P(a.balance)) : (lAll += P(a.balance)));
    const booksGap = R(aAll - lAll); // Books' own current-year earnings

    checks[y] = {
      assetsTotal, fundsExIE, surplus, plIncome: r2(plY.income), plExpense: r2(plY.expense), opening,
      booksIE, booksIEparts, unmapped, unmappedNet,
      openingVsBooks: r2(opening - booksIE),
      surplusVsBooksGap: r2(surplus - booksGap), booksGap,
    };
    d.IE_OPEN = {
      parts: [
        { label: 'Total Property and Assets (Books)', value: assetsTotal },
        { label: 'Less : Funds and Liabilities other than the I&E Account (Books)', value: -fundsExIE },
        { label: 'Less : Surplus for the year (Books Income & Expenditure)', value: -surplus },
      ],
      crossCheck: { booksIE, booksIEparts, unmapped, unmappedNet },
    };
    d.IE_SURP = {
      parts: [
        { label: 'Total income for the year (Books)', value: r2(plY.income) },
        { label: 'Less : Total expenditure for the year (Books)', value: -r2(plY.expense) },
      ],
      surplus: true,
    };
    values[y] = v;
    drill[y] = d;
  }

  // Roll-forward: this year's opening should equal last year's closing I&E.
  const closing25 = r2(values[2025].IE_OPEN + values[2025].IE_SURP);
  checks.rollForward = { closing25, opening26: values[2026].IE_OPEN, diff: r2(values[2026].IE_OPEN - closing25) };

  // ---- shape for the components ------------------------------------------
  const lineOut = (line) => {
    const out = { label: line.label, key: line.key, rule: line.rule, signed25: line.signed25, signed26: line.signed26 };
    if (line.schedule) out.schedule = line.schedule;
    for (const y of YEARS) {
      const val = values[y][line.key];
      const signed = line[`signed${String(y).slice(2)}`];
      out[`fy${String(y).slice(2)}`] = val;
      out[`diff${String(y).slice(2)}`] = signed === null || signed === undefined ? null : r2(val - signed);
    }
    out.drillable = line.rule !== 'nil';
    return out;
  };
  const sections = layout.map((section) => ({
    heading: section.heading,
    side: section.side,
    groups: section.groups.map((g) => {
      if (!g.items) return { ...lineOut(g), standalone: true };
      const items = g.items.map(lineOut);
      const grp = { label: g.label, items };
      if (g.schedule) grp.schedule = g.schedule;
      if (g.note) grp.note = g.note;
      for (const y of YEARS) {
        const s = String(y).slice(2);
        const explicit = g[`signedGroup${s}`];
        const signed = explicit !== undefined ? explicit
          : items.every((it) => it[`signed${s}`] !== null) ? sumItems(items, (it) => it[`signed${s}`]) : null;
        grp[`signedGroup${s}`] = signed;
        const books = sumItems(items, (it) => it[`fy${s}`]);
        grp[`groupDiff${s}`] = signed === null ? null : r2(books - signed);
      }
      return grp;
    }),
  }));
  const [funds, assets] = sections;

  const totals = {};
  for (const sec of sections) {
    totals[sec.side] = {};
    for (const y of YEARS) {
      const s = String(y).slice(2);
      totals[sec.side][y] = R(sec.groups.reduce((acc, g) => acc + (g.items || [g]).reduce((b, l) => b + P(l[`fy${s}`]), 0), 0));
    }
  }

  const comparisonRows = [];
  for (const sec of sections) {
    const name = sec.side === 'L' ? 'Funds & Liabilities' : 'Property & Assets';
    for (const g of sec.groups) {
      for (const l of g.items || [g]) {
        comparisonRows.push({
          section: name, group: g.standalone ? '' : g.label, item: l.label, key: l.key, drillable: l.drillable,
          y25: { books: l.fy25, signed: l.signed25, diff: l.diff25 },
          y26: { books: l.fy26, signed: l.signed26, diff: l.diff26 },
        });
      }
    }
  }

  return { asOf, funds, assets, totals, signedTotals, comparisonRows, drill, checks };
}
