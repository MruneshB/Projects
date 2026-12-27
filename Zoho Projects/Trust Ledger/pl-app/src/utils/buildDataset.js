import mapping from '../data/mapping.js';
import * as spec from '../data/incomeExpenditure.js';

// The Schedule IX engine. Both years are computed here from raw Zoho Books
// Profit & Loss pulls — the baked snapshot (data/booksSnapshot.js) and the
// in-app Refresh go through exactly this code.
//
// Input   pl: { 2025: leaves, 2026: leaves }   Books P&L leaves per FY.
//
// Rules
//   Mapped line  Σ Books FY totals of its account codes (mapping.js, each code
//                once). A leaf whose Books type is on the other side of the
//                statement from the line (an income account in an expenditure
//                line, or vice versa) is subtracted.
//   Derived      Expenditure on Objects of the Trust = Sch. J total; Income
//                from Other Sources =
//                Sch. K sub-total − Concession; Surplus = income − expenditure.
//   Check        Every Books account is mapped, so Surplus equals Books' own
//                net result for the year — the same Surplus the Balance Sheet
//                carries into its Income & Expenditure Account.
//
// Spec figures: each spec line's `fy25` is the signed FY2025 figure and
// `signed` the signed FY2026 figure (data/signed.js).

export const YEARS = [2025, 2026];
const P = (n) => Math.round((Number(n) || 0) * 100);
const R = (p) => p / 100;
const r2 = (n) => R(P(n));
const s2 = (y) => String(y).slice(2);

const isIncome = (l) => /income/i.test(l.kind || String(l.path || '').split(' > ')[1] || '');

// Which side each mapped line sits on. Expenditure face + Sch. J + the
// Sch. K concession are 'E'; income face + Sch. K lines are 'I'.
function lineSides() {
  const side = {};
  const walk = (section, s) => {
    for (const g of section.groups) for (const it of g.items || [g]) if (it.key) side[it.key] = s;
  };
  walk(spec.expenditureSpec, 'E');
  walk(spec.scheduleJSpec, 'E');
  walk(spec.incomeSpec, 'I');
  walk(spec.scheduleKSpec, 'I');
  side[spec.scheduleKSpec.less.key] = 'E';
  return side;
}
const SIDE = lineSides();

// Books leaves -> { live: key -> value|null, drill: key -> rows, net, income, expense, unmapped }
export function aggregateLeaves(leaves) {
  const byCode = new Map();
  for (const l of leaves) {
    const prev = byCode.get(String(l.code));
    byCode.set(String(l.code), prev ? { ...prev, balance: prev.balance + Number(l.balance) } : { ...l, code: String(l.code), balance: Number(l.balance) || 0 });
  }
  const live = {};
  const drill = {};
  const used = new Set();
  for (const [key, codes] of Object.entries(mapping)) {
    let p = 0;
    const rows = [];
    for (const code of codes) {
      const a = byCode.get(code);
      used.add(code);
      if (!a) continue;
      const lineIsIncome = SIDE[key] === 'I';
      const sign = isIncome(a) === lineIsIncome ? 1 : -1;
      p += sign * P(a.balance);
      rows.push({ code, name: a.name, balance: r2(sign * a.balance), accountId: a.accountId || null, netted: sign < 0 });
    }
    live[key] = rows.length ? R(p) : null;
    if (rows.length) drill[key] = rows;
  }
  let inc = 0;
  let exp = 0;
  for (const a of byCode.values()) (isIncome(a) ? (inc += P(a.balance)) : (exp += P(a.balance)));
  const unmapped = [...byCode.values()].filter((a) => !used.has(a.code) && Math.abs(a.balance) >= 0.005)
    .map((a) => ({ code: a.code, name: a.name, balance: r2(a.balance), accountId: a.accountId || null, income: isIncome(a) }));
  return { live, drill, income: R(inc), expense: R(exp), net: R(inc - exp), unmapped };
}

const signedOf = (it, y) => {
  const v = y === 2025 ? it.fy25 : it.signed;
  return v === undefined || v === null ? null : r2(v);
};

// One statement line for both years.
function fillItem(it, agg) {
  const out = { label: it.label, key: it.key || null, derived: it.derived || null };
  for (const y of YEARS) {
    const s = s2(y);
    const signed = signedOf(it, y);
    const v = it.key ? agg[y].live[it.key] : null;
    out[`signed${s}`] = signed;
    out[`fy${s}`] = v === null || v === undefined ? undefined : v;
    out[`diff${s}`] = out[`fy${s}`] === undefined || signed === null ? null : r2(out[`fy${s}`] - signed);
  }
  out.drillable = Boolean(it.key) && (out.fy25 !== undefined || out.fy26 !== undefined);
  return out;
}

const sumKey = (items, k) => R(items.reduce((a, it) => a + P(it[k]), 0));
const sectionBooks = (section, k) => R(section.groups.reduce((a, g) => a + (g.items || [g]).reduce((b, it) => b + P(it[k]), 0), 0));

function fillSchedule(sch, agg) {
  const out = { id: sch.id, title: sch.title, note: sch.note || null };
  out.groups = sch.groups.map((g) => {
    const items = g.items.map((it) => fillItem(it, agg));
    const grp = { label: g.label, items };
    for (const y of YEARS) {
      const s = s2(y);
      const explicit = y === 2026 ? g.signed : undefined;
      grp[`signed${s}`] = explicit !== undefined ? r2(explicit)
        : items.every((it) => it[`signed${s}`] !== null) ? sumKey(items, `signed${s}`) : null;
      grp[`fy${s}`] = items.some((it) => it[`fy${s}`] !== undefined) ? sumKey(items, `fy${s}`) : undefined;
      grp[`diff${s}`] = grp[`fy${s}`] === undefined || grp[`signed${s}`] === null ? null : r2(grp[`fy${s}`] - grp[`signed${s}`]);
    }
    return grp;
  });
  return out;
}

export function buildDataset({ pl, asOf }) {
  const agg = {};
  for (const y of YEARS) agg[y] = aggregateLeaves(pl[y] || []);

  const scheduleJ = fillSchedule(spec.scheduleJSpec, agg);
  const scheduleK = fillSchedule(spec.scheduleKSpec, agg);
  scheduleK.less = fillItem(spec.scheduleKSpec.less, agg);

  const signedTotals = {
    J: { 2025: r2(spec.scheduleJSpec.priorTotal), 2026: r2(spec.scheduleJSpec.signedTotal) },
    K: { 2025: r2(spec.scheduleKSpec.priorTotal), 2026: r2(spec.scheduleKSpec.signedTotal) },
    Ksub: { 2025: spec.scheduleKSpec.priorSubTotal === undefined ? null : r2(spec.scheduleKSpec.priorSubTotal), 2026: r2(spec.scheduleKSpec.signedSubTotal) },
  };
  const derivedVal = {};
  for (const y of YEARS) {
    const s = s2(y);
    const j = sectionBooks(scheduleJ, `fy${s}`);
    const kSub = sectionBooks(scheduleK, `fy${s}`);
    const k = r2(kSub - (scheduleK.less[`fy${s}`] || 0));
    scheduleJ[`total${s}`] = j;
    scheduleK[`subTotal${s}`] = kSub;
    scheduleK[`total${s}`] = k;
    derivedVal[y] = { schJ: j, schK: k };
  }
  scheduleJ.signedTotals = signedTotals.J;
  scheduleK.signedTotals = signedTotals.K;
  scheduleK.signedSubTotals = signedTotals.Ksub;

  const fillFace = (section) => ({
    heading: section.heading,
    groups: section.groups.map((g) => {
      const fill = (it) => {
        const line = fillItem(it, agg);
        if (it.derived && it.derived !== 'surplus') {
          for (const y of YEARS) {
            const s = s2(y);
            line[`fy${s}`] = derivedVal[y][it.derived];
            line[`diff${s}`] = line[`signed${s}`] === null ? null : r2(line[`fy${s}`] - line[`signed${s}`]);
          }
          line.drillable = true;
        }
        return line;
      };
      if (!g.items) return { ...fill(g), standalone: true };
      return { label: g.label, note: g.note, items: g.items.map(fill) };
    }),
  });
  const income = fillFace(spec.incomeSpec);
  const expenditure = fillFace(spec.expenditureSpec);

  const totals = {};
  const checks = {};
  const surplusParts = {};
  for (const y of YEARS) {
    const s = s2(y);
    const incomeTotal = sectionBooks(income, `fy${s}`);
    const expBefore = sectionBooks(expenditure, `fy${s}`); // surplus line not filled yet
    const surplus = r2(incomeTotal - expBefore);
    totals[y] = { income: incomeTotal, expenditure: r2(expBefore + surplus), surplus };
    surplusParts[y] = [
      { label: 'Total income (Books lines)', value: incomeTotal },
      { label: 'Less : Total expenditure before surplus (Books lines)', value: -expBefore },
    ];
    checks[y] = {
      surplus, booksNet: agg[y].net, booksIncome: agg[y].income, booksExpense: agg[y].expense,
      diff: r2(surplus - agg[y].net), unmapped: agg[y].unmapped,
    };
  }
  for (const g of expenditure.groups) {
    if (g.derived !== 'surplus') continue;
    for (const y of YEARS) {
      const s = s2(y);
      g[`fy${s}`] = totals[y].surplus;
      g[`diff${s}`] = g[`signed${s}`] === null ? null : r2(totals[y].surplus - g[`signed${s}`]);
    }
    g.drillable = true;
  }

  // Drill data per year and key.
  const drill = {};
  for (const y of YEARS) {
    const d = { ...agg[y].drill };
    const compose = (sch, less) => {
      const rows = [];
      for (const g of sch.groups) for (const it of g.items) for (const a of agg[y].drill[it.key] || []) rows.push({ ...a, line: it.label });
      if (less) for (const a of agg[y].drill[less.key] || []) rows.push({ ...a, balance: -a.balance, line: less.label });
      return rows;
    };
    d[spec.SCH_J_KEY] = compose(spec.scheduleJSpec);
    d[spec.SCH_K_KEY] = compose(spec.scheduleKSpec, spec.scheduleKSpec.less);
    d[spec.SURPLUS_KEY] = { parts: surplusParts[y], check: checks[y] };
    drill[y] = d;
  }

  // Comparison rows (both years).
  const comparisonRows = [];
  const push = (section, group, it) => comparisonRows.push({
    section, group, item: it.label, key: it.key, drillable: it.drillable,
    y25: { books: it.fy25 ?? null, signed: it.signed25, diff: it.diff25 },
    y26: { books: it.fy26 ?? null, signed: it.signed26, diff: it.diff26 },
  });
  const walk = (section, name) => {
    for (const g of section.groups) {
      if (g.items) g.items.forEach((it) => push(name, g.label, it));
      else push(name, '', g);
    }
  };
  walk(expenditure, 'Expenditure');
  walk(income, 'Income');
  walk(scheduleJ, 'Sch. J');
  walk(scheduleK, 'Sch. K');
  push('Sch. K', 'Less', scheduleK.less);

  return { meta: { ...spec.meta, asOf }, asOf, expenditure, income, scheduleJ, scheduleK, comparisonRows, drill, totals, checks };
}
