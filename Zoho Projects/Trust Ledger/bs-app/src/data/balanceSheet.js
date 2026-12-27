// Configuration for the Schedule VIII (Balance Sheet) page. There are no
// figures here: every amount is computed by src/utils/buildDataset.js from
// Zoho Books account balances.
//
//   Structure of the statement   data/layout.js
//   Account code -> line         data/mapping.js
//   Books balances               data/booksSnapshot.js  (shown on load)
//   Signed-statement figures     data/signed.js         (compared against)
//
// Deployment settings come from the environment (see .env.example). With none
// set the app runs in DEMO mode: it shows the sample data for a fictional
// trust, Refresh reloads that sample, and there are no links into Zoho Books.

const env = import.meta.env;
const FN = (env.VITE_REFRESH_BASE || '').replace(/\/+$/, '');
export const DEMO = !FN;
export const BS_ENDPOINT = `${FN}/bs-refresh-api/`;
export const PL_ENDPOINT = `${FN}/pl-refresh-api/`;
export const BOOKS_ORG_ID = env.VITE_BOOKS_ORG_ID || '';
export const BOOKS_APP_URL = (env.VITE_BOOKS_APP_URL || 'https://books.zoho.in/app').replace(/\/+$/, '');
export const ACCESS_CODE = env.VITE_ACCESS_CODE || '';
export const OTHER_REPORT_URL = env.VITE_OTHER_REPORT_URL || '../income-expenditure/';
export const GUIDE_URL = env.VITE_GUIDE_URL || '../#how-it-works';
export const SOURCE_URL = 'https://github.com/MruneshB/Projects/tree/main/Zoho%20Projects/Trust%20Ledger';

// Balance-sheet dates pulled on refresh. 2024 is needed only for the opening
// side of the FY2025 fixed-asset schedules.
export const BS_DATES = { 2024: '2024-03-31', 2025: '2025-03-31', 2026: '2026-03-31' };
export const FY_WINDOWS = { 2025: ['2024-04-01', '2025-03-31'], 2026: ['2025-04-01', '2026-03-31'] };

// Books accounts that together hold the accumulated Income & Expenditure
// balance. "SD:<name>" is a Books "System Default" row, keyed by its name.
export const IE_ACCOUNTS = ['39010', 'SD:Retained Earnings'];
// Fixed-asset accounts that belong to immovable property (Sch. E-1). Every
// other fixed-asset account goes to Sch. E-2.
export const IMMOVABLE_CODE_PREFIX = '11';

export const meta = {
  title: 'Balance Sheet as at 31st March, 2026',
  entity: 'Northfield Education Trust',
  registration: 'Registration No. E-0000 (Sample)',
  years: { prior: '31st Mar, 2025', current: '31st Mar, 2026' },
  auditor: {
    firm: 'Sample & Associates',
    designation: 'Chartered Accountants',
    partner: 'A. Partner',
    place: 'Pune',
    date: '30th June, 2026',
  },
  trustees: { place: 'Pune', date: '30th June, 2026' },
  notes: "Notes to Accounts - Sch. 'L'",
};

export const KNOWN_DIFFERENCES = [
  'Liabilities for Expenses, 31 Mar 2026: the signed statement carries an audit-fee provision of ₹4,50,000 that was added after the books were closed. The same amount lowers the signed Surplus for the year.',
  'Account 33990 Suspense - Unidentified Bank Credits is not mapped to any line. The signed statement shows it under Sundry Credit Balances; here the balancing Income & Expenditure figure absorbs it, and the balance check below explains the difference to the rupee.',
  'Liabilities, 31 Mar 2025: the signed statement grouped Retention Money Payable under Liabilities for Expenses. The mapping follows the current-year grouping, so two lines differ by the same amount in opposite directions.',
  'Fixed-asset comparatives: the signed statement gives the prior year in total only, so the 31 Mar 2025 lines of Sch. E-1 and E-2 are compared at group level.',
];
