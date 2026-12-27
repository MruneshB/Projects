// Schedule VIII structure: the lines of the Balance Sheet, in statutory order.
//
// `rule` says how a line gets its figure:
//   codes            sum of the Books accounts mapped to the line (mapping.js)
//   fa:<class>:<part>  fixed-asset schedule movement, worked out from the
//                    change in each account between two year ends
//   ie:<part>        the Income & Expenditure Account block
//   nil              a statutory line this trust has nothing to report on
//
// Signed-statement figures are looked up from signed.js by line key.
import { lines, groups, totals } from './signed.js';

const line = (label, key, rule = 'codes') => {
  const s = lines[key];
  const empty = rule === 'nil' ? 0 : null;
  return { label, key, rule, signed25: s ? s[0] : empty, signed26: s ? s[1] : empty };
};
const nil = (label, key) => line(label, key, 'nil');
const fixedAssets = (tag, cls, deductionLabel) => ({
  items: [
    line('Balance As Per Last Balance-Sheet', `${tag}_OPEN`, `fa:${cls}:opening`),
    line('Add : Additions during the year', `${tag}_ADD`, `fa:${cls}:additions`),
    line(deductionLabel, `${tag}_DED`, `fa:${cls}:deductions`),
    line('Less : Depreciation upto date', `${tag}_DEP`, `fa:${cls}:depreciation`),
  ],
  signedGroup25: groups[tag][0],
  signedGroup26: groups[tag][1],
});

export const IE_GROUP_LABEL = 'Income and Expenditure Account';

export const layout = [
  {
    heading: 'FUNDS AND LIABILITIES',
    side: 'L',
    groups: [
      {
        label: 'Trust Funds or Corpus',
        schedule: 'Sch. A',
        items: [
          line('Balance as per last Balance Sheet', 'TF_BAL'),
          nil("Adjustment during the year (give details) (As Per Sch. 'A')", 'TF_ADJ'),
        ],
      },
      {
        label: 'Other Earmarked Funds',
        note: '(Created under the Provisions of the trust-deed or scheme or out of the income)',
        items: [
          nil('Depreciation Fund', 'EF_DEPF'),
          nil('Sinking Fund', 'EF_SINK'),
          nil('Reserve Fund', 'EF_RES'),
          line("(a) Scholarship Fund (As Per Sch. 'B')", 'EF_SCH'),
          line("(b) Building and Equipment Fund (As Per Sch. 'B')", 'EF_BLD'),
          line("(c) Library Development Fund (As Per Sch. 'B')", 'EF_LIB'),
        ],
      },
      {
        label: 'Loans (Secured or Unsecured)',
        items: [nil('From Trustees', 'LN_TRU'), line('From Others', 'LN_OTH')],
      },
      {
        label: "Liabilities (As Per Sch. 'D')",
        schedule: 'Sch. D',
        items: [
          line('For Expenses', 'LB_EXP'),
          line('For Advances', 'LB_ADV'),
          line('For Rent and Other Deposits', 'LB_RENT'),
          line('For Sundry Credit Balances', 'LB_SCB'),
        ],
      },
      {
        label: IE_GROUP_LABEL,
        items: [
          line('Add : Balance as per last Balance Sheet', 'IE_OPEN', 'ie:opening'),
          line('Add : Surplus as per Income and Expenditure Account', 'IE_SURP', 'ie:surplus'),
          nil('Less : Deficit as per Income and Expenditure Account', 'IE_DEF'),
          nil('Less : Appropriation If Any', 'IE_APP'),
        ],
      },
    ],
  },
  {
    heading: 'PROPERTY AND ASSETS',
    side: 'A',
    groups: [
      {
        label: "Immovable properties (At Cost) (As per Sch. 'E-1')",
        schedule: 'Sch. E-1',
        ...fixedAssets('FA_IMM', 'imm', 'Less : Deductions during the Year'),
      },
      line('Investments', 'INVEST'),
      {
        label: "Furniture and Fixtures and Other Fixed Assets (As per Sch. 'E-2')",
        schedule: 'Sch. E-2',
        ...fixedAssets('FA_FF', 'ff', 'Less : Sales during the year'),
      },
      {
        label: 'Loans (Secured or Unsecured) Good',
        items: [nil('Loans scholarships', 'LG_SCH'), line('Other loans (to employees)', 'LG_EMP')],
      },
      {
        label: 'Advances (Unsecured)',
        items: [
          nil('To Trustees', 'ADV_TRU'),
          line('To Employees', 'ADV_EMP'),
          line("To Contractors (As per Sch. 'F')", 'ADV_CON'),
          nil('To Lawyers', 'ADV_LAW'),
          line("To Others (As per Sch. 'F')", 'ADV_OTH'),
        ],
      },
      line('Deposits', 'DEP'),
      line('Capital Work in Progress', 'CWIP'),
      line('Inventories (At lower of cost and net realisable value)', 'INV'),
      {
        label: 'Income Outstanding',
        items: [
          line('Rent', 'IO_RENT'),
          line('Interest', 'IO_INT'),
          line("Other Income (As Per Sch. 'G')", 'IO_OTH'),
        ],
      },
      {
        label: 'Cash and Bank Balances',
        items: [
          line('In Saving Account', 'CB_SAV'),
          line('In Current Account', 'CB_CUR'),
          line('In Fixed Deposit Account', 'CB_FD'),
          nil('With The Trustee', 'CB_TRU'),
          line('With The Manager', 'CB_MGR'),
        ],
      },
    ],
  },
];

export const signedTotals = totals;
