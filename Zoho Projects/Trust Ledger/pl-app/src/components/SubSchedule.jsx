import { formatINR } from '../utils/format';

// Schedule J / K detail: Particulars | FY25 Books · Signed · Diff | FY26 Books · Signed · Diff.
const r2 = (n) => Math.round(n * 100) / 100;

function Num({ value, cls = '', dot, onClick }) {
  if (value === undefined || value === null) return <td className={`num faint ${cls}`} onClick={onClick}>—</td>;
  return (
    <td className={`num ${Number(value) < 0 ? 'neg' : ''} ${onClick ? 'clickable' : ''} ${cls}`} onClick={onClick}>
      {dot !== undefined && dot !== null && <span className={`live-dot ${dot === 0 ? 'ok' : 'warn'}`} />}
      {formatINR(value)}
    </td>
  );
}
function DiffCell({ value }) {
  if (value === undefined || value === null) return <td className="num faint">—</td>;
  return <td className={`num ${value !== 0 ? 'warn-text' : 'faint'}`}>{formatINR(value)}</td>;
}

function YearCells({ it, year, onDrill }) {
  const s = String(year).slice(2);
  const click = it.drillable && it[`fy${s}`] !== undefined ? () => onDrill({ year, key: it.key }) : undefined;
  return (
    <>
      <Num value={it[`fy${s}`]} dot={it[`diff${s}`]} onClick={click} cls="yr-start" />
      <Num value={it[`signed${s}`]} />
      <DiffCell value={it[`diff${s}`]} />
    </>
  );
}

function ItemRow({ it, onDrill, bold }) {
  return (
    <tr className={bold ? 'grp' : ''}>
      <td className="item"><span className={bold ? 'g' : 's'}>{it.label}</span></td>
      <YearCells it={it} year={2025} onDrill={onDrill} />
      <YearCells it={it} year={2026} onDrill={onDrill} />
    </tr>
  );
}

export default function SubSchedule({ schedule, onDrill }) {
  const isK = schedule.id === 'K';
  const tot = (kind) => {
    const out = {};
    for (const y of [2025, 2026]) {
      const s = String(y).slice(2);
      const books = kind === 'sub' ? schedule[`subTotal${s}`] : schedule[`total${s}`];
      const signed = kind === 'sub' ? schedule.signedSubTotals[y] : schedule.signedTotals[y];
      out[`fy${s}`] = books;
      out[`signed${s}`] = signed;
      out[`diff${s}`] = signed === null || signed === undefined ? null : r2(books - signed);
    }
    return out;
  };
  return (
    <section className="sub-schedule">
      <h2 className="compare-title">{schedule.title}</h2>
      <div className="compare-wrap">
        <table className="compare-table sub-table">
          <thead>
            <tr>
              <th rowSpan={2}>Particulars</th>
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
            {schedule.groups.map((g) => (
              <GroupRows key={g.label} g={g} onDrill={onDrill} />
            ))}
          </tbody>
          <tfoot>
            {isK && (
              <>
                <ItemRow it={{ label: 'Sub Total', ...tot('sub') }} onDrill={onDrill} bold />
                <ItemRow it={schedule.less} onDrill={onDrill} />
              </>
            )}
            <tr className="total">
              <td className="item">Total Rs.</td>
              {[2025, 2026].map((y) => {
                const t = tot('total');
                const s = String(y).slice(2);
                return [
                  <Num key={`b${y}`} value={t[`fy${s}`]} dot={t[`diff${s}`]} />,
                  <Num key={`s${y}`} value={t[`signed${s}`]} />,
                  <DiffCell key={`d${y}`} value={t[`diff${s}`]} />,
                ];
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      {schedule.note && <p className="sub-note">{schedule.note}</p>}
    </section>
  );
}

function GroupRows({ g, onDrill }) {
  return (
    <>
      <tr className="grp">
        <td className="item"><span className="g">{g.label}</span></td>
        {[2025, 2026].map((y) => {
          const s = String(y).slice(2);
          return [
            <Num key={`b${y}`} value={g[`fy${s}`]} />,
            <Num key={`s${y}`} value={g[`signed${s}`]} />,
            <DiffCell key={`d${y}`} value={g[`diff${s}`]} />,
          ];
        })}
      </tr>
      {g.items.map((it) => (
        <ItemRow key={it.label} it={it} onDrill={onDrill} />
      ))}
    </>
  );
}
