import { formatINR } from '../utils/format';

// Every line, both years: Books vs the signed-statement figure.
// Click a year's figures to open the accounts behind them.
export default function ComparisonTable({ rows, onDrill }) {
  const cells = (r, year) => {
    const y = r[`y${String(year).slice(2)}`];
    const noSigned = y.signed === null || y.signed === undefined;
    const tone = noSigned ? 'muted' : y.diff === 0 ? 'ok' : 'bad';
    const base = `num ${r.drillable ? 'clickable' : ''}`;
    const onClick = r.drillable ? () => onDrill({ year, key: r.key }) : undefined;
    return [
      <td key={`b${year}`} className={base} onClick={onClick}>{formatINR(y.books)}</td>,
      <td key={`s${year}`} className={base} onClick={onClick}>{noSigned ? '—' : formatINR(y.signed)}</td>,
      <td key={`d${year}`} className={`${base} d-${tone}`} onClick={onClick}>{noSigned ? '—' : formatINR(y.diff)}</td>,
    ];
  };
  return (
    <div className="compare-wrap">
      <table className="compare-table two-year">
        <thead>
          <tr>
            <th rowSpan={2}>Section</th>
            <th rowSpan={2}>Group</th>
            <th rowSpan={2}>Item</th>
            <th className="num yr-head" colSpan={3}>FY 2024-25</th>
            <th className="num yr-head" colSpan={3}>FY 2025-26</th>
          </tr>
          <tr>
            <th className="num">Books</th>
            <th className="num">Signed</th>
            <th className="num">Difference</th>
            <th className="num">Books</th>
            <th className="num">Signed</th>
            <th className="num">Difference</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.section}|${r.group}|${r.item}`} className={r.drillable ? 'drillable' : 'no-books'} title={r.drillable ? 'Click a year to see the Books accounts behind it' : undefined}>
              <td>{r.section}</td>
              <td>{r.group}</td>
              <td>{r.item}</td>
              {cells(r, 2025)}
              {cells(r, 2026)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
