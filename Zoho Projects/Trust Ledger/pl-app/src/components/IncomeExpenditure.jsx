import { useMemo, useState } from 'react';
import SidePanel from './SidePanel';
import SubSchedule from './SubSchedule';
import ExportMenu from './ExportMenu';
import ComparisonTable from './ComparisonTable';
import DrillDownModal from './DrillDownModal';
import RefreshButton from './RefreshButton';
import { buildDataset } from '../utils/buildDataset';
import DemoBar from './DemoBar';
import { KNOWN_DIFFERENCES, DEMO } from '../data/incomeExpenditure';
import * as snapshot from '../data/booksSnapshot';
import { formatINR, formatWhen } from '../utils/format';

// Both years from Zoho Books: on load from the baked snapshot, on Refresh
// from the live Catalyst function. Same engine either way.
const initial = buildDataset({ pl: snapshot.pl, asOf: snapshot.asOf });

export default function IncomeExpenditure() {
  const [data, setData] = useState(initial);
  const [showLimitations, setShowLimitations] = useState(false);
  const [showCompare, setShowCompare] = useState(true);
  const [drill, setDrill] = useState(null); // { year, key }

  const { meta, expenditure, income, scheduleJ, scheduleK, comparisonRows, checks } = data;

  const lines = useMemo(() => {
    const m = {};
    const add = (it) => { if (it.key) m[it.key] = it; };
    for (const sec of [expenditure, income, scheduleJ, scheduleK]) for (const g of sec.groups) (g.items || [g]).forEach(add);
    add(scheduleK.less);
    return m;
  }, [expenditure, income, scheduleJ, scheduleK]);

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
          <span className="eyebrow">{meta.entity} · Schedule IX [Vide rule 17(1)] · {meta.registration}</span>
          <h1>{meta.title}</h1>
        </div>
        <div className="masthead-controls">
          <RefreshButton onData={setData} />
          <ExportMenu data={data} />
        </div>
      </header>

      <p className="live-banner">
        <span className="live-dot ok" /> {DEMO ? 'Sample books, generated' : 'Live from Zoho Books, last pulled'} {formatWhen(meta.asOf)}. Both years — FY 2024-25 and
        FY 2025-26 — are Books&apos; own year totals for the accounts mapped to each line. Every Books account is
        mapped, so the Surplus equals Books&apos; net result for the year and is the same Surplus the Balance Sheet
        carries into its Income &amp; Expenditure Account (FY25 {formatINR(checks[2025].surplus)}, difference{' '}
        {formatINR(checks[2025].diff)}; FY26 {formatINR(checks[2026].surplus)}, difference {formatINR(checks[2026].diff)}).
        A dot shows whether a figure ties to the signed statement. Click any figure to see the accounts behind it.{' '}
        <button type="button" className="link-btn" onClick={() => setShowLimitations((v) => !v)}>
          {showLimitations ? 'Hide' : 'Show'} known differences ({KNOWN_DIFFERENCES.length})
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
        <SidePanel section={expenditure} years={meta.years} total={data.totals} onDrill={setDrill} />
        <SidePanel section={income} years={meta.years} total={data.totals} onDrill={setDrill} />
      </div>

      <p className="notes">{meta.notes}</p>

      <SubSchedule schedule={scheduleJ} onDrill={setDrill} />
      <SubSchedule schedule={scheduleK} onDrill={setDrill} />

      <DrillDownModal
        drill={drill}
        itemInfo={itemInfo}
        entry={drill ? data.drill[drill.year][drill.key] : null}
        onClose={() => setDrill(null)}
      />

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
