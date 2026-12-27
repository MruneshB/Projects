// Income & Expenditure Account (Schedule IX): configuration and the structure
// of the statement. There are no Books figures here: they are computed by
// src/utils/buildDataset.js from Zoho Books Profit & Loss account totals.
//
//   Account code -> line         data/mapping.js
//   Books year totals            data/booksSnapshot.js  (shown on load)
//   Signed-statement figures     data/signed.js         (compared against)
//
// Deployment settings come from the environment (see .env.example). With none
// set the app runs in DEMO mode: it shows the sample data for a fictional
// trust, Refresh reloads that sample, and there are no links into Zoho Books.
import { lines, totals } from './signed.js';

const env = import.meta.env;
const FN = (env.VITE_REFRESH_BASE || '').replace(/\/+$/, '');
export const DEMO = !FN;
export const REFRESH_ENDPOINT = `${FN}/pl-refresh-api/`;
export const BOOKS_ORG_ID = env.VITE_BOOKS_ORG_ID || '';
export const BOOKS_APP_URL = (env.VITE_BOOKS_APP_URL || 'https://books.zoho.in/app').replace(/\/+$/, '');
export const ACCESS_CODE = env.VITE_ACCESS_CODE || '';
export const OTHER_REPORT_URL = env.VITE_OTHER_REPORT_URL || '../balance-sheet/';
export const GUIDE_URL = env.VITE_GUIDE_URL || '../#how-it-works';
export const SOURCE_URL = 'https://github.com/MruneshB/Projects/tree/main/Zoho%20Projects/Trust%20Ledger';
export const FY_WINDOWS = { 2025: ['2024-04-01', '2025-03-31'], 2026: ['2025-04-01', '2026-03-31'] };

export const KNOWN_DIFFERENCES = [
  'Audit Fees, FY 2025-26: the signed statement includes a provision of ₹4,50,000 that the auditors added after the books were closed. The signed Surplus is lower by the same amount.',
  "Sch. 'J', FY 2024-25: the signed statement grouped Telephone and internet under Sundry expenses. The mapping follows the current-year grouping, so the two lines differ by the same amount in opposite directions and the schedule total still ties.",
  'Two accounts sit on a line of the opposite type and are deducted: Cost of Books and Uniforms Sold (from Canteen and bookshop income) and Recoveries - Breakage and Damage (from Upkeep of buildings and equipment). Open either line to see them marked.',
];

export const meta = {
  title: 'Income and Expenditure Account for the year ended 31st March, 2026',
  entity: 'Northfield Education Trust',
  registration: 'Registration No. E-0000 (Sample)',
  years: { prior: '31st Mar, 2025', current: '31st Mar, 2026' },
  auditor: { firm: 'Sample & Associates', designation: 'Chartered Accountants', partner: 'A. Partner', place: 'Pune', date: '30th June, 2026' },
  trustees: { place: 'Pune', date: '30th June, 2026' },
  notes: "Notes to Accounts - Sch. 'L'",
};

// ---- helpers ---------------------------------------------------------------
// `key` joins a line to mapping.js and signed.js. Per line, `fy25` is the
// signed FY2025 figure and `signed` the signed FY2026 figure.
const mapped = (label, key) => ({ label, key, fy25: lines[key]?.[0], signed: lines[key]?.[1] });
// A statutory line this trust has nothing to report on.
const nil = (label) => ({ label, fy25: 0, signed: 0 });
// A line computed from other lines (schedule totals, the Surplus).
const derived = (label, kind, key, pair) => ({ label, derived: kind, key, fy25: pair[0], signed: pair[1] });
const J = (label, name = label) => mapped(label, `Sch. J|||${name}`);
const K = (label, name = label) => mapped(label, `Sch. K|||${name}`);

export const SCH_J_KEY = 'Face|||Sch. J';
export const SCH_K_KEY = 'Face|||Sch. K';
export const SURPLUS_KEY = 'Face|||Surplus';

// ---- Face of the statement -------------------------------------------------
export const expenditureSpec = {
  heading: 'EXPENDITURE',
  groups: [
    {
      label: 'To Expenditure in respect of properties',
      items: [
        mapped('Rates, Taxes, Cesses', 'Properties|||Rates, Taxes, Cesses'),
        mapped('Repairs and maintenance', 'Properties|||Repairs and maintenance'),
        mapped('Salaries', 'Properties|||Salaries'),
        mapped('Insurance', 'Properties|||Insurance'),
        nil('Depreciation (by way of provision or adjustments)'),
        mapped('Other Expenses', 'Properties|||Other Expenses'),
      ],
    },
    mapped('To Establishment Expenses', 'Face|||Establishment Expenses'),
    nil('To Remuneration to Trustees'),
    mapped('To Legal Expenses', 'Face|||Legal Expenses'),
    mapped('To Audit Fees', 'Face|||Audit Fees'),
    mapped('To Contribution and Fees', 'Face|||Contribution and Fees'),
    {
      label: 'To Amount written off :-',
      items: [
        mapped('(a) Bad Debts', 'Written off|||(a) Bad Debts'),
        nil('(b) Loans Scholarships'),
        nil('(c) Irrecoverable Rents'),
        nil('(d) Other Items'),
      ],
    },
    mapped('To Miscellaneous Expenses', 'Face|||Miscellaneous Expenses'),
    nil('To Depreciation'),
    {
      label: 'To Amounts transferred to Reserve or Specific Funds',
      items: [mapped('(a) Scholarship Fund', 'Transfer to Reserve|||(a) Scholarship Fund')],
    },
    {
      label: 'To Expenditure on Objects of Trust',
      items: [
        nil('(a) Religious'),
        derived("(b) Educational (As per Sch. 'J')", 'schJ', SCH_J_KEY, totals.J),
        nil('(c) Medical Relief'),
        nil('(d) Relief of Poverty'),
        nil('(e) Other Charitable Objects'),
      ],
    },
    derived('To Surplus carried over to Balance Sheet', 'surplus', SURPLUS_KEY, totals.surplus),
  ],
};

export const incomeSpec = {
  heading: 'INCOME',
  groups: [
    mapped('By Rent (accrued) * / (realised)', 'Income|||By Rent'),
    {
      label: 'By Interest (accrued) * / (realised)',
      items: [
        mapped('On Securities', 'Income|||Interest on Securities'),
        nil('On Loans'),
        mapped('On Bank Accounts', 'Income|||Interest on Bank Accounts'),
      ],
    },
    nil('By Dividend'),
    mapped('By Donations in Cash or Kind', 'Income|||By Donations'),
    mapped('By Grants', 'Income|||By Grants'),
    derived("By Income from Other Sources (Per Sch. 'K' annexed)", 'schK', SCH_K_KEY, totals.K),
    nil('By Transfer from Reserve'),
  ],
};

// ---- Schedule J: expenditure on the objects of the trust ---------------------
export const scheduleJSpec = {
  id: 'J',
  title: "Schedule 'J': Expenditure on Objects of the Trust (Educational)",
  note: 'Depreciation is posted once a year. Each depreciation account matches the movement in its accumulated-depreciation account on the Balance Sheet.',
  signedTotal: totals.J[1],
  priorTotal: totals.J[0],
  groups: [
    {
      label: '(i) Teaching and academic expenses',
      items: [
        J('Pay of teaching staff'),
        J('Visiting faculty fees'),
        J('Laboratory consumables'),
        J('Library books and journals'),
        J('Examination expenses'),
      ],
    },
    {
      label: '(ii) Student activities and services',
      items: [J('Sports and cultural activities'), J('Student transport'), J('Hostel and mess expenses')],
    },
    {
      label: '(iii) Administration and upkeep',
      items: [
        J('Pay of non-teaching staff'),
        J('Power, fuel and water'),
        J('Upkeep of buildings and equipment'),
        J('Housekeeping and security'),
        J('Stationery and printing'),
        J('Telephone and internet'),
        J('Travelling and conveyance'),
        J('Software and IT support'),
        J('Professional fees'),
        J('Sundry expenses'),
      ],
    },
    {
      label: '(iv) Depreciation',
      items: [J('Depreciation on buildings'), J('Depreciation on other assets')],
    },
  ],
};

// ---- Schedule K: income from other sources (the institution's own income) ----
export const scheduleKSpec = {
  id: 'K',
  title: "Schedule 'K': Income from Other Sources (Income of the Institution)",
  signedTotal: totals.K[1],
  priorTotal: totals.K[0],
  signedSubTotal: totals.Ksub[1],
  priorSubTotal: totals.Ksub[0],
  groups: [
    {
      label: 'Academic fees',
      items: [K('Tuition fees'), K('Enrolment fees'), K('Examination fees'), K('Laboratory and library fees')],
    },
    { label: 'Hostel and transport', items: [K('Hostel fees'), K('Transport fees')] },
    {
      label: 'Canteen, bookshop and other receipts',
      items: [K('Canteen and bookshop (net of purchases)', 'Canteen and bookshop'), K('Hall and ground hire'), K('Sundry receipts')],
    },
  ],
  less: K('Less : Fee concessions and freeships', 'Less: Fee concessions and freeships'),
};
