import Amount from './Amount';
import { groupTotal } from '../utils/format';

// One side of the balance sheet: five columns —
// prior inner | prior outer | particulars | current inner | current outer.
// Both years are Books figures; each carries its own diff dot and drill-down.
const r2 = (n) => Math.round(n * 100) / 100;

export default function SidePanel({ section, years, total, signedTotal, onDrill }) {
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
            <Amount value={total[2025]} tone="outer" diff={r2(total[2025] - signedTotal[2025])} />
            <td className="item">Total Rs.</td>
            <Amount />
            <Amount value={total[2026]} tone="outer" diff={r2(total[2026] - signedTotal[2026])} />
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

function GroupRows({ group, onDrill }) {
  const has = Boolean(group.items);
  const drillOf = (year, line) => (line.drillable ? { year, key: line.key } : undefined);
  return (
    <>
      <tr className="grp">
        <Amount />
        <Amount
          value={groupTotal(group, 'fy25')}
          tone="outer"
          diff={has ? group.groupDiff25 : group.diff25}
          drillKey={!has ? drillOf(2025, group) : undefined}
          onDrill={onDrill}
        />
        <td className="item">
          <span className="g">{group.label}</span>
          {group.note && <span className="note"> {group.note}</span>}
        </td>
        <Amount />
        <Amount
          value={groupTotal(group, 'fy26')}
          tone="outer"
          diff={has ? group.groupDiff26 : group.diff26}
          drillKey={!has ? drillOf(2026, group) : undefined}
          onDrill={onDrill}
        />
      </tr>
      {has &&
        group.items.map((it) => (
          <tr key={it.key}>
            <Amount value={it.fy25} tone="inner" diff={it.drillable ? it.diff25 : undefined} drillKey={drillOf(2025, it)} onDrill={onDrill} />
            <Amount />
            <td className="item">
              <span className="s">{it.label}</span>
            </td>
            <Amount value={it.fy26} tone="inner" diff={it.drillable ? it.diff26 : undefined} drillKey={drillOf(2026, it)} onDrill={onDrill} />
            <Amount />
          </tr>
        ))}
    </>
  );
}
