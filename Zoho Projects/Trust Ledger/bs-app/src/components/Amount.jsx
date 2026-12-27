import { formatINR } from '../utils/format';

// A single amount cell. `tone` is 'inner' (sub-item column) or 'outer' (group column).
// An `undefined` value renders an empty cell — or, if `placeholder` is given,
// a faint "n/a" so it reads as "Books has no account for this line" rather
// than looking like a rendering bug.
// `diff` (books figure minus the signed figure), when not null/undefined,
// draws a small dot — green if it ties exactly, amber if it doesn't — whose
// tooltip states both figures and the difference.
// `drillKey` + `onDrill`, when both given, make the cell clickable — opens
// the account-level breakdown behind this figure.
export default function Amount({ value, tone = 'inner', diff, placeholder, drillKey, onDrill }) {
  if (value === undefined) {
    if (placeholder) return <td className={`amt ${tone} placeholder`}>{placeholder}</td>;
    return <td className={`amt ${tone}`} />;
  }
  const text = formatINR(value);
  const cls = ['amt', tone];
  if (text === '–') cls.push('dash');
  else if (Number(value) < 0) cls.push('neg');

  const hasDiff = diff !== undefined && diff !== null;
  const signed = hasDiff ? value - diff : undefined;
  const clickable = Boolean(drillKey && onDrill);
  if (clickable) cls.push('drillable');

  const titleParts = [];
  if (hasDiff) {
    titleParts.push(
      diff === 0
        ? `Ties with signed statement: ${formatINR(signed)}`
        : `Books: ${formatINR(value)} · Signed statement: ${formatINR(signed)} · Diff: ${formatINR(diff)}`
    );
  }
  if (clickable) titleParts.push('Click to see the Books accounts behind this figure');

  return (
    <td
      className={cls.join(' ')}
      title={titleParts.join(' — ') || undefined}
      onClick={clickable ? () => onDrill(drillKey) : undefined}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
    >
      {hasDiff && <span className={`live-dot ${diff === 0 ? 'ok' : 'warn'}`} />}
      {text}
    </td>
  );
}
