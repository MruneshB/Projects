import Amount from './Amount';
import { groupTotal } from '../utils/format';

// One side of Schedule IX: five columns —
// prior inner | prior outer | particulars | current inner | current outer.
// Both years are Books figures; each carries its own diff dot and drill-down.
export default function SidePanel({ section, years, total, onDrill }) {
  const isExp = section.heading === 'EXPENDITURE';
  const t = (y) => (isExp ? total[y].expenditure : total[y].income);
  return (
    <section className="panel">
      <table>
        <thead>
          <tr>
            <th className="yr" colSpan={2}>{years.prior} (Amt. in ₹)</th>
            <th className="side">{section.heading}</th>
            <th className="yr" colSpan={2}>{years.current} (Amt. in ₹)</th>
          </tr>
        </thead>
        <tbody>
          {section.groups.map((g) => (
            <GroupRows key={g.label} group={g} onDrill={onDrill} />
          ))}
          {/* Absorbs any height difference so both "Total Rs." rows line up. */}
          <tr className="fill">
            <td />
            <td />
            <td className="item" />
            <td />
            <td />
          </tr>
        </tbody>
        <tfoot>
          <tr className="total">
            <Amount />
            <Amount value={t(2025)} tone="outer" />
            <td className="item">Total Rs.</td>
            <Amount />
            <Amount value={t(2026)} tone="outer" />
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

const drillOf = (year, line) => (line.drillable ? { year, key: line.key } : undefined);

function GroupRows({ group, onDrill }) {
  const has = Boolean(group.items);
  const outer = (y) => {
    const s = String(y).slice(2);
    if (!has) return group[`fy${s}`];
    return group.items.some((it) => it[`fy${s}`] !== undefined) ? groupTotal(group, `fy${s}`) : undefined;
  };
  return (
    <>
      <tr className="grp">
        <Amount />
        <Amount value={outer(2025)} tone="outer" diff={!has ? group.diff25 : undefined} drillKey={!has ? drillOf(2025, group) : undefined} onDrill={onDrill} />
        <td className="item">
          <span className="g">{group.label}</span>
          {group.note && <span className="note"> {group.note}</span>}
        </td>
        <Amount />
        <Amount value={outer(2026)} tone="outer" diff={!has ? group.diff26 : undefined} drillKey={!has ? drillOf(2026, group) : undefined} onDrill={onDrill} />
      </tr>
      {has &&
        group.items.map((it) => (
          <tr key={it.label}>
            <Amount value={it.fy25} tone="inner" diff={it.diff25} placeholder={it.key && it.fy25 === undefined ? 'n/a' : undefined} drillKey={drillOf(2025, it)} onDrill={onDrill} />
            <Amount />
            <td className="item">
              <span className="s">{it.label}</span>
            </td>
            <Amount value={it.fy26} tone="inner" diff={it.diff26} placeholder={it.key && it.fy26 === undefined ? 'n/a' : undefined} drillKey={drillOf(2026, it)} onDrill={onDrill} />
            <Amount />
          </tr>
        ))}
    </>
  );
}
