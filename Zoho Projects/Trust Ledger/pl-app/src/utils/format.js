// Indian-style grouping: last three digits, then pairs. 123456789.5 -> 12,34,56,789.50
// Negatives render in parentheses, as on the signed statement. Zero renders as a dash.

export function formatINR(value) {
  if (value === null || value === undefined) return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  if (Math.abs(n) < 0.005) return '–';

  const abs = Math.abs(n).toFixed(2);
  const [intPart, dec] = abs.split('.');

  let grouped;
  if (intPart.length <= 3) {
    grouped = intPart;
  } else {
    const last3 = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
  }

  const out = `${grouped}.${dec}`;
  return n < 0 ? `(${out})` : out;
}

// Accumulate in integer paise so a long column of 2-dp amounts doesn't pick up
// floating-point drift (e.g. a total showing .09 where the inputs sum to .08).
export function sum(items, key) {
  const paise = items.reduce((acc, it) => acc + Math.round((Number(it[key]) || 0) * 100), 0);
  return paise / 100;
}

// A group's outer figure: sum of its sub-items, or its own value when standalone.
export function groupTotal(group, key) {
  return group.items ? sum(group.items, key) : Number(group[key]) || 0;
}

export function sectionTotal(section, key) {
  return section.groups.reduce((acc, g) => acc + groupTotal(g, key), 0);
}

// ISO timestamp -> "30 September 2026, 12:03 pm" (India time).
export function formatWhen(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso ?? '');
  return d.toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
}
