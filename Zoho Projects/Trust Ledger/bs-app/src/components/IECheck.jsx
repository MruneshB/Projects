import { formatINR } from '../utils/format';
import { IE_ACCOUNTS } from '../data/balanceSheet';

// How the Income & Expenditure Account is built for each year, and the proof
// that the balancing figure agrees with Books' own I&E accounts.
const YEARS = [2025, 2026];
const ROWS = [
  ['Total Property and Assets (Books)', (c) => c.assetsTotal],
  ['Less : Funds and Liabilities other than the I&E Account (Books)', (c) => -c.fundsExIE],
  ['Less : Surplus for the year (Books Income & Expenditure)', (c) => -c.surplus, 'IE_SURP'],
  ['= Add : Balance as per last Balance Sheet (balancing figure)', (c) => c.opening, 'IE_OPEN', true],
  [`Books' own I&E accounts (${IE_ACCOUNTS.map((c) => c.replace(/^SD:/, '')).join(', ')})`, (c) => c.booksIE],
  ['Difference', (c) => c.openingVsBooks, null, true],
  ['Explained by Books accounts that sit on no line (net)', (c) => c.unmappedNet],
];

export default function IECheck({ checks, onDrill }) {
  const rf = checks.rollForward;
  return (
    <div className="ie-check">
      <h2 className="compare-title">Income &amp; Expenditure Account — how it balances</h2>
      <div className="compare-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <th>Step</th>
              {YEARS.map((y) => <th key={y} className="num">31 Mar {y}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, pick, key, bold]) => (
              <tr key={label} className={bold ? 'strong-row' : ''}>
                <td>{label}</td>
                {YEARS.map((y) => (
                  <td key={y} className={`num ${key ? 'clickable' : ''}`} onClick={key ? () => onDrill({ year: y, key }) : undefined}>
                    {formatINR(pick(checks[y]))}
                  </td>
                ))}
              </tr>
            ))}
            {YEARS.flatMap((y) =>
              checks[y].unmapped.map((u) => (
                <tr key={`${y}-${u.code}-${u.name}`} className="faint-row">
                  <td>&nbsp;&nbsp;↳ {u.code} {u.name} ({u.side === 'L' ? 'liability' : 'asset'})</td>
                  <td className="num">{y === 2025 ? formatINR(u.balance) : ''}</td>
                  <td className="num">{y === 2026 ? formatINR(u.balance) : ''}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="ie-note">
        Roll-forward: the 31 Mar 2025 closing I&amp;E balance ({formatINR(rf.closing25)} = opening + surplus) is
        the 31 Mar 2026 &quot;Balance as per last Balance Sheet&quot; ({formatINR(rf.opening26)}) — difference{' '}
        <strong className={rf.diff ? 'neg' : ''}>{formatINR(rf.diff)}</strong>. Each year&apos;s Surplus is the Books
        Income &amp; Expenditure result for that year — the same figure the Income &amp; Expenditure report shows.
      </p>
    </div>
  );
}
