import { useMemo, useState } from 'react';
import SidePanel from './SidePanel';
import ExportMenu from './ExportMenu';
import ComparisonTable from './ComparisonTable';
import DrillDownModal from './DrillDownModal';
import RefreshButton from './RefreshButton';
import IECheck from './IECheck';
import DemoBar from './DemoBar';
import { meta as baseMeta, KNOWN_DIFFERENCES, DEMO } from '../data/balanceSheet';
import * as snapshot from '../data/booksSnapshot';
import { buildDataset } from '../utils/buildDataset';
import { formatWhen } from '../utils/format';

// Both years are computed from Zoho Books: on load from the baked snapshot,
// on Refresh from the live Catalyst functions. Same engine either way.
const initial = buildDataset({ bs: snapshot.bs, pl: snapshot.pl, asOf: snapshot.asOf });

export default function BalanceSheet() {
  const [ds, setDs] = useState(initial);
  const [showLimitations, setShowLimitations] = useState(false);
  const [showCompare, setShowCompare] = useState(true);
  const [showCheck, setShowCheck] = useState(true);
  const [drill, setDrill] = useState(null); // { year, key }

  const meta = { ...baseMeta, asOf: ds.asOf };
  const { funds, assets, comparisonRows } = ds;

  // key -> line (item or standalone group), for the drill-down header
  const lines = useMemo(() => {
    const m = {};
    for (const sec of [funds, assets]) for (const g of sec.groups) for (const l of g.items || [g]) m[l.key] = l;
    return m;
  }, [funds, assets]);

  let itemInfo = null;
  if (drill) {
    const l = lines[drill.key];
    const s = String(drill.year).slice(2);
    itemInfo = l && { label: l.label, books: l[`fy${s}`], signed: l[`signed${s}`], diff: l[`diff${s}`] };
  }

  return (
    <div className="wrap">
      <DemoBar />
      <header className="masthead">
        <div>
          <span className="eyebrow">{meta.entity} · Schedule VIII [Vide rule 17(1)] · {meta.registration}</span>
          <h1>{meta.title}</h1>
        </div>
        <div className="masthead-controls">
          <RefreshButton onData={setDs} />
          <ExportMenu meta={meta} funds={funds} assets={assets} comparisonRows={comparisonRows} />
        </div>
      </header>

      <p className="live-banner">
        <span className="live-dot ok" /> {DEMO ? 'Sample books, generated' : 'Live from Zoho Books, last pulled'} {formatWhen(meta.asOf)}. Both years —
        31 Mar 2025 and 31 Mar 2026 — are Books&apos; own closing balances for the accounts mapped to each
        line. The Income &amp; Expenditure Account works like a real balance sheet: the Surplus is that
        year&apos;s Books Income &amp; Expenditure result, and &quot;Balance as per last Balance Sheet&quot; is the
        balancing figure (Assets − other Funds &amp; Liabilities − Surplus). A dot shows whether a
        figure ties to the signed statement. Click any figure to see the accounts behind it.{' '}
        <button type="button" className="link-btn" onClick={() => setShowLimitations((v) => !v)}>
          {showLimitations ? 'Hide' : 'Show'} known differences ({KNOWN_DIFFERENCES.length})
        </button>{' '}
        <button type="button" className="link-btn" onClick={() => setShowCheck((v) => !v)}>
          {showCheck ? 'Hide' : 'Show'} I&amp;E balance check
        </button>{' '}
        <button type="button" className="link-btn" onClick={() => setShowCompare((v) => !v)}>
          {showCompare ? 'Hide' : 'Show'} comparison to signed
        </button>
      </p>
      {showLimitations && (
        <ul className="gaps-list">
          {KNOWN_DIFFERENCES.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      )}

      <div className="sheet frame">
        <SidePanel section={funds} years={meta.years} total={ds.totals.L} signedTotal={ds.signedTotals.L} onDrill={setDrill} />
        <SidePanel section={assets} years={meta.years} total={ds.totals.A} signedTotal={ds.signedTotals.A} onDrill={setDrill} />
      </div>

      <DrillDownModal drill={drill} itemInfo={itemInfo} entry={drill ? ds.drill[drill.year][drill.key] : null} onClose={() => setDrill(null)} />

      <p className="notes">{meta.notes}</p>

      {showCheck && <IECheck checks={ds.checks} onDrill={setDrill} />}

      {showCompare && (
        <>
          <h2 className="compare-title">Books (live) vs signed actuals — every line, both years</h2>
          <ComparisonTable rows={comparisonRows} onDrill={setDrill} />
        </>
      )}

      <div className="signoff">
        <div>
          As per our report of even date
          <br />
          <strong>For {meta.auditor.firm}</strong>
          <br />
          {meta.auditor.designation}
          <br />
          <br />
          <br />
          <strong>{meta.auditor.partner}</strong>
          <br />
          Partner
          <br />
          <br />
          Place : {meta.auditor.place}
          <br />
          Date : {meta.auditor.date}
        </div>
        <div>
          The above balance sheet to the best of my / our belief contains a true account of the
          Funds and Liabilities and of the Property and Assets of the Trust.
          <br />
          <br />
          <br />
          <span className="trustees">Trustees &nbsp;·&nbsp; Trustees &nbsp;·&nbsp; Trustees</span>
          <br />
          <br />
          Place : {meta.trustees.place}
          <br />
          Date : {meta.trustees.date}
        </div>
      </div>
    </div>
  );
}
