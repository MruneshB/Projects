'use strict';

// pl-refresh-api: Catalyst Advanced I/O function.
// GET /?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD  -> pulls the Profit & Loss
//           (Income & Expenditure) from Zoho Books for that period and returns
//           the flattened leaf accounts:
//           { asOf, fromDate, toDate, leaves: [{code, name, balance, accountId, path}] }
// The frontend (pl-app) does the Schedule IX aggregation itself
// (src/utils/buildDataset.js + src/data/mapping.js) so the mapping lives in
// exactly one place. Mirrors functions/bs-refresh-api.
//
// Configuration and auth: the same environment variables and Catalyst
// Connection (scope ZohoBooks.reports.READ) as the balance-sheet function.

const catalyst = require('zcatalyst-sdk-node');

const ORG_ID = process.env.BOOKS_ORG_ID || '';
const CONNECTION = process.env.BOOKS_CONNECTION || 'zoho_books';
// Books API base for your data centre, e.g. https://www.zohoapis.com/books/v3
const BOOKS_API = process.env.BOOKS_API_BASE || 'https://www.zohoapis.in/books/v3';
// Browser origins allowed to call this function (comma separated).
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5174,http://localhost:5175')
  .split(',').map((s) => s.trim()).filter(Boolean);

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

// The P&L tree: nodes with `accounts` are groups; a node with account_code is
// a leaf. Summary nodes (Gross Profit, Net Profit/Loss…) have values but
// neither, and are skipped — the frontend derives its own totals.
function flatten(node, path, out) {
  const label = node.name || node.node_name || '';
  const p = path.concat(label);
  if (Array.isArray(node.accounts) && node.accounts.length) {
    for (const c of node.accounts) flatten(c, p, out);
  } else if (node.account_code !== undefined || node.account_id) {
    out.push({
      code: String(node.account_code || ''),
      name: node.name,
      balance: Number(node.values?.[0]?.total ?? node.total ?? 0),
      accountId: node.account_id,
      path: p.join(' > '),
    });
  }
}

async function fetchProfitAndLoss(authHeaders, fromDate, toDate) {
  const qs = new URLSearchParams({
    organization_id: ORG_ID,
    is_new_flow: 'true',
    is_response_new_flow: 'true',
    filter_by: 'TransactionDate.CustomDate',
    from_date: fromDate,
    to_date: toDate,
    include_zero_balance: 'false',
    per_page: '1000',
  });
  const r = await fetch(`${BOOKS_API}/reports/profitandloss?${qs}`, { headers: authHeaders });
  const json = await r.json();
  if (!r.ok || json.code !== 0) throw new Error(json.message || `Books HTTP ${r.status}`);
  return json.profit_and_loss;
}

module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/' && url.pathname !== '/refresh') {
    return send(res, 404, { error: 'Use GET / or GET /refresh?to_date=YYYY-MM-DD' });
  }
  const toDate = url.searchParams.get('to_date') || '2026-03-31';
  const fy = Number(toDate.slice(0, 4));
  const fromDate = url.searchParams.get('from_date') || `${fy - 1}-04-01`;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(toDate) || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
    return send(res, 400, { error: 'from_date and to_date must be YYYY-MM-DD' });
  }
  if (!ORG_ID) {
    return send(res, 500, {
      error: 'not_configured',
      message: 'Set the BOOKS_ORG_ID environment variable of this function to your Zoho Books organisation id.',
    });
  }

  let authHeaders;
  try {
    const app = catalyst.initialize(req);
    const credentials = await app.connections().getConnectionCredentials(CONNECTION);
    authHeaders = credentials?.headers;
    if (!authHeaders || !Object.keys(authHeaders).length) {
      throw new Error(`connection returned no headers (keys: ${Object.keys(credentials || {}).join(',') || 'none'})`);
    }
  } catch (e) {
    return send(res, 503, {
      error: 'books_connection_not_ready',
      message: `Catalyst Connection "${CONNECTION}" is missing or not authorised for Zoho Books. ` +
               'Create it in Console → Connections (Zoho OAuth, scope ZohoBooks.reports.READ), then retry.',
      detail: String(e.message || e),
    });
  }

  try {
    const tree = await fetchProfitAndLoss(authHeaders, fromDate, toDate);
    const leaves = [];
    if (Array.isArray(tree)) tree.forEach((n) => flatten(n, [], leaves));
    else flatten(tree, [], leaves);
    return send(res, 200, { asOf: new Date().toISOString(), fromDate, toDate, leaves });
  } catch (e) {
    return send(res, 502, { error: 'books_fetch_failed', message: String(e.message || e) });
  }
};
