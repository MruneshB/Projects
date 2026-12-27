'use strict';

// bs-refresh-api: Catalyst Advanced I/O function.
// GET /?to_date=YYYY-MM-DD  -> pulls the Balance Sheet from Zoho Books as at
//           that date and returns the flattened leaf accounts:
//           { asOf, toDate, leaves: [{code, name, balance, accountId, path}] }
// The frontend does the Schedule VIII aggregation itself (bs-app/src/utils/
// buildDataset.js) so the mapping lives in exactly one place.
//
// Configuration (function environment variables, see README):
//   BOOKS_ORG_ID      Zoho Books organisation id (required)
//   BOOKS_CONNECTION  name of the Catalyst Connection (default "zoho_books")
//   BOOKS_API_BASE    Books API base URL for your data centre
//   ALLOWED_ORIGINS   browser origins allowed to call this function
//
// Auth: the Catalyst Connection must exist in Console > Connections,
// authorised for Zoho Books with scope ZohoBooks.reports.READ. Until it does,
// this returns a 503 with a clear message rather than a stack trace.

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

function flatten(node, path, out) {
  const label = node.name || node.node_name;
  const p = path.concat(label);
  if (node.accounts) {
    for (const c of node.accounts) flatten(c, p, out);
  } else if (node.account_code) {
    out.push({
      code: String(node.account_code),
      name: node.name,
      balance: Number(node.values?.[0]?.total ?? 0),
      accountId: node.account_id,
      path: p.join(' > '),
    });
  }
}

async function fetchBalanceSheet(authHeaders, toDate) {
  const fy = Number(toDate.slice(0, 4));
  const fromDate = `${fy - 1}-04-01`;
  const qs = new URLSearchParams({
    organization_id: ORG_ID,
    is_new_flow: 'true',
    is_response_new_flow: 'true',
    filter_by: 'TransactionDate.CustomDate',
    from_date: fromDate,
    to_date: toDate,
  });
  const r = await fetch(`${BOOKS_API}/reports/balancesheet?${qs}`, { headers: authHeaders });
  const json = await r.json();
  if (!r.ok || json.code !== 0) throw new Error(json.message || `Books HTTP ${r.status}`);
  return json.balance_sheet;
}

module.exports = async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/' && url.pathname !== '/refresh') {
    return send(res, 404, { error: 'Use GET / or GET /refresh?to_date=YYYY-MM-DD' });
  }
  const toDate = url.searchParams.get('to_date') || '2026-03-31';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(toDate)) return send(res, 400, { error: 'to_date must be YYYY-MM-DD' });
  if (!ORG_ID) {
    return send(res, 500, {
      error: 'not_configured',
      message: 'Set the BOOKS_ORG_ID environment variable of this function to your Zoho Books organisation id.',
    });
  }

  let authHeaders;
  try {
    const app = catalyst.initialize(req);
    // Console-configured Connection (Console → Connections). The SDK returns
    // ready-to-use request headers { headers: { Authorization: 'Zoho-oauthtoken …' },
    // parameters } — NOT an access_token field — and auto-refreshes the token.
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
    const tree = await fetchBalanceSheet(authHeaders, toDate);
    const leaves = [];
    flatten(tree, [], leaves);
    return send(res, 200, { asOf: new Date().toISOString(), toDate, leaves });
  } catch (e) {
    return send(res, 502, { error: 'books_fetch_failed', message: String(e.message || e) });
  }
};
