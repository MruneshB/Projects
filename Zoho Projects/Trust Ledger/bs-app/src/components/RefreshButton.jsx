import { useState } from 'react';
import { BS_ENDPOINT, PL_ENDPOINT, BS_DATES, FY_WINDOWS, DEMO } from '../data/balanceSheet';
import { buildDataset, plTotals } from '../utils/buildDataset';
import * as snapshot from '../data/booksSnapshot';

// "Refresh from Books": pulls the Books Balance Sheet at each 31 March and
// the Profit & Loss for each FY from the Catalyst functions (in parallel),
// then runs the same engine the baked snapshot uses. In demo mode there are
// no functions to call, so it re-runs the engine on the sample books instead.
async function getLeaves(url) {
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // No cookies: credentials would require Access-Control-Allow-Credentials.
      const res = await fetch(url, { mode: 'cors' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || `HTTP ${res.status}`);
      if (!Array.isArray(json.leaves) || !json.leaves.length) throw new Error(json.message || 'empty response');
      return json;
    } catch (e) {
      last = e; // the first call after an idle period can be a cold start: retry once
    }
  }
  throw last;
}

async function pull() {
  if (DEMO) {
    await new Promise((r) => setTimeout(r, 500));
    return { bs: snapshot.bs, pl: snapshot.pl, asOf: new Date().toISOString() };
  }
  const bsYears = Object.keys(BS_DATES);
  const plYears = Object.keys(FY_WINDOWS);
  const [bsRes, plRes] = await Promise.all([
    Promise.all(bsYears.map((y) => getLeaves(`${BS_ENDPOINT}?to_date=${BS_DATES[y]}`))),
    Promise.all(plYears.map((y) => getLeaves(`${PL_ENDPOINT}?from_date=${FY_WINDOWS[y][0]}&to_date=${FY_WINDOWS[y][1]}`))),
  ]);
  return {
    bs: Object.fromEntries(bsYears.map((y, i) => [y, bsRes[i].leaves])),
    pl: Object.fromEntries(plYears.map((y, i) => [y, plTotals(plRes[i].leaves)])),
    asOf: bsRes[bsRes.length - 1].asOf || new Date().toISOString(),
  };
}

export default function RefreshButton({ onData }) {
  const [state, setState] = useState('idle'); // idle | loading | ok | error
  const [msg, setMsg] = useState('');

  async function refresh() {
    setState('loading');
    setMsg('');
    try {
      onData(buildDataset(await pull()));
      setState('ok');
      setMsg(DEMO
        ? 'Demo: sample books reloaded. A deployed copy pulls live figures from Zoho Books here.'
        : `Refreshed from Books at ${new Date().toLocaleTimeString('en-IN')}`);
    } catch (e) {
      setState('error');
      setMsg(`Refresh failed: ${e.message}. Figures shown are from the last pull.`);
    }
  }

  return (
    <div className="refresh-wrap">
      <button type="button" className="export-btn refresh-btn" onClick={refresh} disabled={state === 'loading'}>
        {state === 'loading' ? 'Refreshing…' : '↻ Refresh from Books'}
      </button>
      {msg && <span className={`refresh-msg ${state}`}>{msg}</span>}
    </div>
  );
}
