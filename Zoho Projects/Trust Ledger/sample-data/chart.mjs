// Chart of accounts for the fictional "Northfield Education Trust".
// Everything here is invented for the demo. Amounts are rough targets in
// crore of rupees; generate.mjs turns them into paise-level balances with a
// seeded random generator, so the same numbers come out on every run.
//
// Each account names the statement line it belongs to (`line`). That is the
// "custom mapping" the reports are built on: Zoho Books knows accounts, the
// statutory statement knows lines, and this table joins the two.

// ---------------------------------------------------------------------------
// Income & Expenditure accounts.  [code, name, Books account type, line, FY26]
// ---------------------------------------------------------------------------
const INC = 'Operating Income';
const OTH = 'Other Income';
const EXP = 'Operating Expense';
const COGS = 'Cost of Goods Sold';

export const plAccounts = [
  // Schedule K: income of the institution
  ['41010', 'Tuition Fees - Primary Section', INC, 'Sch. K|||Tuition fees', 2.4],
  ['41020', 'Tuition Fees - Secondary Section', INC, 'Sch. K|||Tuition fees', 3.6],
  ['41030', 'Tuition Fees - Junior College', INC, 'Sch. K|||Tuition fees', 2.9],
  ['41110', 'Enrolment Fees', INC, 'Sch. K|||Enrolment fees', 0.62],
  ['41210', 'Examination Fees', INC, 'Sch. K|||Examination fees', 0.34],
  ['41310', 'Laboratory Fees', INC, 'Sch. K|||Laboratory and library fees', 0.41],
  ['41320', 'Library Fees', INC, 'Sch. K|||Laboratory and library fees', 0.12],
  ['41330', 'Computer Lab Fees', INC, 'Sch. K|||Laboratory and library fees', 0.28],
  ['42010', 'Hostel Room Rent', INC, 'Sch. K|||Hostel fees', 1.15],
  ['42020', 'Hostel Mess Charges', INC, 'Sch. K|||Hostel fees', 0.84],
  ['42110', 'School Bus Fees', INC, 'Sch. K|||Transport fees', 0.96],
  ['43010', 'Canteen Receipts', INC, 'Sch. K|||Canteen and bookshop', 0.31],
  ['43020', 'Bookshop and Uniform Sales', INC, 'Sch. K|||Canteen and bookshop', 0.44],
  // An expense-type account on an income line: the engine deducts it.
  ['57010', 'Cost of Books and Uniforms Sold', COGS, 'Sch. K|||Canteen and bookshop', 0.33],
  ['43110', 'Auditorium Hire Charges', INC, 'Sch. K|||Hall and ground hire', 0.18],
  ['43210', 'Miscellaneous Receipts', OTH, 'Sch. K|||Sundry receipts', 0.07],
  ['43220', 'Sale of Scrap', OTH, 'Sch. K|||Sundry receipts', 0.02],
  ['44010', 'Fee Concession - Staff Wards', EXP, 'Sch. K|||Less: Fee concessions and freeships', 0.21],
  ['44020', 'Freeships - Economically Weaker Section', EXP, 'Sch. K|||Less: Fee concessions and freeships', 0.58],
  ['44030', 'Merit Scholarships Awarded', EXP, 'Sch. K|||Less: Fee concessions and freeships', 0.26],

  // Face of the statement: income
  ['45010', 'Rent - Staff Quarters', OTH, 'Income|||By Rent', 0.09],
  ['45020', 'Rent - Shop Premises', OTH, 'Income|||By Rent', 0.24],
  ['45110', 'Interest on Government Securities', OTH, 'Income|||Interest on Securities', 0.36],
  ['45120', 'Interest on Fixed Deposits', OTH, 'Income|||Interest on Bank Accounts', 0.88],
  ['45130', 'Interest on Savings Accounts', OTH, 'Income|||Interest on Bank Accounts', 0.05],
  ['46010', 'Donations - General', INC, 'Income|||By Donations', 0.75],
  ['46020', 'Donations in Kind', INC, 'Income|||By Donations', 0.06],
  ['46110', 'State Government Salary Grant', INC, 'Income|||By Grants', 1.9],
  ['46120', 'Grant - Mid-day Meal Scheme', INC, 'Income|||By Grants', 0.22],

  // Face of the statement: expenditure
  ['51010', 'Municipal Tax - Let-out Premises', EXP, 'Properties|||Rates, Taxes, Cesses', 0.04],
  ['51020', 'Repairs - Let-out Premises', EXP, 'Properties|||Repairs and maintenance', 0.05],
  ['51030', 'Caretaker Wages', EXP, 'Properties|||Salaries', 0.03],
  ['51040', 'Insurance - Let-out Premises', EXP, 'Properties|||Insurance', 0.01],
  ['51050', 'Society Charges - Let-out Premises', EXP, 'Properties|||Other Expenses', 0.015],
  ['52010', 'Trust Office Salaries', EXP, 'Face|||Establishment Expenses', 0.32],
  ['52020', 'Trust Office Rent', EXP, 'Face|||Establishment Expenses', 0.06],
  ['52030', 'Trust Office Expenses', EXP, 'Face|||Establishment Expenses', 0.04],
  ['52110', 'Legal Charges', EXP, 'Face|||Legal Expenses', 0.05],
  ['52120', "Statutory Auditor's Remuneration", EXP, 'Face|||Audit Fees', 0.07],
  ['52130', "Internal Auditor's Remuneration", EXP, 'Face|||Audit Fees', 0.03],
  ['52140', 'Contribution to Public Trusts Administration Fund', EXP, 'Face|||Contribution and Fees', 0.09],
  ['52150', 'Affiliation and Board Fees', EXP, 'Face|||Contribution and Fees', 0.06],
  ['52210', 'Fees Written Off', EXP, 'Written off|||(a) Bad Debts', 0.04],
  ['52310', 'Banking Fees', EXP, 'Face|||Miscellaneous Expenses', 0.015],
  ['52320', 'Sundry Trust Expenses', EXP, 'Face|||Miscellaneous Expenses', 0.02],
  ['52410', 'Transfer to Scholarship Fund', EXP, 'Transfer to Reserve|||(a) Scholarship Fund', 0.25],

  // Schedule J: expenditure on the objects of the trust (education)
  ['53010', 'Salaries - Teaching Staff (Primary)', EXP, 'Sch. J|||Pay of teaching staff', 2.1],
  ['53020', 'Salaries - Teaching Staff (Secondary)', EXP, 'Sch. J|||Pay of teaching staff', 2.9],
  ['53030', 'Salaries - Teaching Staff (Junior College)', EXP, 'Sch. J|||Pay of teaching staff', 2.2],
  ['53040', 'Provident Fund Contribution - Teaching', EXP, 'Sch. J|||Pay of teaching staff', 0.52],
  ['53110', 'Visiting Faculty Honorarium', EXP, 'Sch. J|||Visiting faculty fees', 0.26],
  ['53210', 'Laboratory Consumables', EXP, 'Sch. J|||Laboratory consumables', 0.19],
  ['53220', 'Computer Lab Consumables', EXP, 'Sch. J|||Laboratory consumables', 0.07],
  ['53310', 'Library Books and Journals', EXP, 'Sch. J|||Library books and journals', 0.11],
  ['53320', 'Digital Library Subscriptions', EXP, 'Sch. J|||Library books and journals', 0.06],
  ['53410', 'Examination Expenses', EXP, 'Sch. J|||Examination expenses', 0.17],
  ['54010', 'Sports Expenses', EXP, 'Sch. J|||Sports and cultural activities', 0.12],
  ['54020', 'Annual Day and Cultural Events', EXP, 'Sch. J|||Sports and cultural activities', 0.09],
  ['54110', 'Bus Hire and Fuel', EXP, 'Sch. J|||Student transport', 0.62],
  ['54120', 'Bus Repairs and Insurance', EXP, 'Sch. J|||Student transport', 0.14],
  ['54210', 'Hostel Mess Provisions', EXP, 'Sch. J|||Hostel and mess expenses', 0.58],
  ['54220', 'Hostel Upkeep', EXP, 'Sch. J|||Hostel and mess expenses', 0.21],
  ['55010', 'Salaries - Administrative Staff', EXP, 'Sch. J|||Pay of non-teaching staff', 0.94],
  ['55020', 'Salaries - Support Staff', EXP, 'Sch. J|||Pay of non-teaching staff', 0.61],
  ['55030', 'Gratuity and Staff Welfare', EXP, 'Sch. J|||Pay of non-teaching staff', 0.18],
  ['55110', 'Power Bills', EXP, 'Sch. J|||Power, fuel and water', 0.47],
  ['55120', 'Water Bills', EXP, 'Sch. J|||Power, fuel and water', 0.06],
  ['55130', 'Generator Fuel', EXP, 'Sch. J|||Power, fuel and water', 0.04],
  ['55210', 'Repairs - Buildings', EXP, 'Sch. J|||Upkeep of buildings and equipment', 0.31],
  ['55220', 'Repairs - Equipment', EXP, 'Sch. J|||Upkeep of buildings and equipment', 0.14],
  ['55230', 'Annual Maintenance Contracts', EXP, 'Sch. J|||Upkeep of buildings and equipment', 0.09],
  // An income-type account on an expenditure line: the engine deducts it.
  ['43290', 'Recoveries - Breakage and Damage', OTH, 'Sch. J|||Upkeep of buildings and equipment', 0.03],
  ['55310', 'Housekeeping Contract', EXP, 'Sch. J|||Housekeeping and security', 0.27],
  ['55320', 'Security Contract', EXP, 'Sch. J|||Housekeeping and security', 0.22],
  ['55410', 'Stationery and Printing', EXP, 'Sch. J|||Stationery and printing', 0.11],
  ['55420', 'Telephone and Internet', EXP, 'Sch. J|||Telephone and internet', 0.05],
  ['55430', 'Travelling and Conveyance', EXP, 'Sch. J|||Travelling and conveyance', 0.06],
  ['55440', 'Software Licences and IT Support', EXP, 'Sch. J|||Software and IT support', 0.13],
  ['55450', 'Professional Fees', EXP, 'Sch. J|||Professional fees', 0.08],
  ['55490', 'General Expenses', EXP, 'Sch. J|||Sundry expenses', 0.05],
  ['56010', 'Depreciation - Buildings', EXP, 'Sch. J|||Depreciation on buildings', 0.42],
  ['56020', 'Depreciation - Furniture and Equipment', EXP, 'Sch. J|||Depreciation on other assets', 0.55],
  ['56030', 'Depreciation - Vehicles', EXP, 'Sch. J|||Depreciation on other assets', 0.18],
  ['56040', 'Depreciation - Computers', EXP, 'Sch. J|||Depreciation on other assets', 0.21],
].map(([code, name, kind, line, fy26]) => ({ code, name, kind, line, fy26 }));

// Depreciation expense account -> accumulated depreciation account. The
// year's charge in the Income & Expenditure Account is exactly the year's
// movement in accumulated depreciation, as in real books.
export const depreciationLinks = { 56010: '11510', 56020: '12510', 56030: '12520', 56040: '12530' };

// ---------------------------------------------------------------------------
// Balance Sheet accounts.
// [code, name, side, class, line, 31-Mar-2024, 31-Mar-2025, 31-Mar-2026]
//   side   A = asset, L = liability / fund
//   class  gross = fixed-asset cost, dep = accumulated depreciation
//   line   statement line key, or null for an account that is deliberately
//          left unmapped so the balance check has something to explain
// ---------------------------------------------------------------------------
export const bsAccounts = [
  // Funds and liabilities
  ['30010', 'Corpus Fund', 'L', null, 'TF_BAL', 6.0, 6.0, 6.0],
  ['30020', "Founders' Endowment", 'L', null, 'TF_BAL', 1.5, 1.5, 1.5],
  ['30030', 'Corpus Donations', 'L', null, 'TF_BAL', 0.8, 1.0, 1.3],
  ['31010', 'Scholarship Fund', 'L', null, 'EF_SCH', 0.9, 1.08, 1.22],
  ['31020', 'Building and Equipment Fund', 'L', null, 'EF_BLD', 2.4, 2.9, 3.5],
  ['31030', 'Library Development Fund', 'L', null, 'EF_LIB', 0.2, 0.26, 0.31],
  ['32010', 'Term Loan - School Buses', 'L', null, 'LN_OTH', 0.9, 0.7, 0.5],
  ['33010', 'Trade Payables', 'L', null, 'LB_EXP', 0.62, 0.71, 0.78],
  ['33020', 'Salaries Payable', 'L', null, 'LB_EXP', 0.55, 0.6, 0.66],
  ['33030', 'Statutory Dues Payable', 'L', null, 'LB_EXP', 0.21, 0.24, 0.27],
  ['33040', 'Expenses Payable', 'L', null, 'LB_EXP', 0.18, 0.2, 0.23],
  ['33110', 'Fees Received in Advance', 'L', null, 'LB_ADV', 1.1, 1.25, 1.4],
  ['33210', 'Caution Deposits - Students', 'L', null, 'LB_RENT', 0.7, 0.76, 0.83],
  ['33220', 'Security Deposits - Tenants and Contractors', 'L', null, 'LB_RENT', 0.12, 0.14, 0.15],
  ['33310', 'Other Payables', 'L', null, 'LB_SCB', 0.09, 0.11, 0.1],
  ['33320', 'Retention Money Payable', 'L', null, 'LB_SCB', 0.06, 0.05, 0.08],
  // A liability mapped to an asset line: the engine deducts it.
  ['33410', 'Unallocated Fee Receipts', 'L', null, 'IO_OTH', 0.03, 0.04, 0.05],
  // Not mapped to any line on purpose.
  ['33990', 'Suspense - Unidentified Bank Credits', 'L', null, null, 0, 0.012, 0.012],

  // Immovable properties
  ['11010', 'Land', 'A', 'gross', 'FA', 3.2, 3.2, 3.2],
  ['11020', 'School Building', 'A', 'gross', 'FA', 9.5, 9.5, 10.4],
  ['11030', 'Hostel Building', 'A', 'gross', 'FA', 3.1, 3.1, 3.1],
  ['11040', 'Staff Quarters', 'A', 'gross', 'FA', 1.2, 1.2, 1.2],
  ['11510', 'Accumulated Depreciation - Buildings', 'A', 'dep', 'FA', -2.6, null, null],
  // Other fixed assets
  ['12010', 'Furniture and Fixtures', 'A', 'gross', 'FA', 1.9, 2.1, 2.35],
  ['12020', 'Laboratory Equipment', 'A', 'gross', 'FA', 1.4, 1.6, 1.75],
  ['12030', 'Computers and Peripherals', 'A', 'gross', 'FA', 1.1, 1.3, 1.62],
  ['12040', 'School Buses', 'A', 'gross', 'FA', 1.6, 1.6, 1.45],
  ['12050', 'Library Books', 'A', 'gross', 'FA', 0.5, 0.56, 0.63],
  ['12060', 'Office Equipment', 'A', 'gross', 'FA', 0.4, 0.43, 0.47],
  ['12510', 'Accumulated Depreciation - Furniture and Equipment', 'A', 'dep', 'FA', -1.5, null, null],
  ['12520', 'Accumulated Depreciation - Vehicles', 'A', 'dep', 'FA', -0.6, null, null],
  ['12530', 'Accumulated Depreciation - Computers', 'A', 'dep', 'FA', -0.7, null, null],

  // Other assets
  ['13010', 'Government Securities', 'A', null, 'INVEST', 4.5, 4.5, 5.0],
  ['14010', 'Staff Loans', 'A', null, 'LG_EMP', 0.12, 0.15, 0.13],
  ['14110', 'Staff Advances', 'A', null, 'ADV_EMP', 0.04, 0.05, 0.06],
  ['14120', 'Advances to Contractors', 'A', null, 'ADV_CON', 0.3, 0.2, 0.45],
  ['14130', 'Expenses Paid in Advance', 'A', null, 'ADV_OTH', 0.08, 0.09, 0.11],
  ['14140', 'Advances to Suppliers', 'A', null, 'ADV_OTH', 0.06, 0.05, 0.07],
  ['14150', 'Tax Deducted at Source Receivable', 'A', null, 'ADV_OTH', 0.11, 0.14, 0.16],
  ['14210', 'Electricity and Utility Deposits', 'A', null, 'DEP', 0.09, 0.09, 0.1],
  ['14220', 'Rent Deposits', 'A', null, 'DEP', 0.03, 0.03, 0.03],
  ['15010', 'Science Block under Construction', 'A', null, 'CWIP', 0.4, 1.3, 0.9],
  ['16010', 'Stock of Books and Uniforms', 'A', null, 'INV', 0.14, 0.16, 0.18],
  ['16020', 'Stock of Stationery and Consumables', 'A', null, 'INV', 0.05, 0.06, 0.06],
  ['17010', 'Rent Due from Tenants', 'A', null, 'IO_RENT', 0.01, 0.015, 0.02],
  ['17020', 'Interest Accrued on Deposits', 'A', null, 'IO_INT', 0.22, 0.26, 0.31],
  ['17030', 'Fees Receivable', 'A', null, 'IO_OTH', 0.48, 0.55, 0.61],
  ['17040', 'Grant Receivable', 'A', null, 'IO_OTH', 0.3, 0.42, 0.36],
  ['18010', 'Savings Account - Scholarship Fund', 'A', null, 'CB_SAV', 0.35, 0.4, 0.46],
  ['18030', 'Current Account - Fee Collection', 'A', null, 'CB_CUR', 0.5, 0.6, 0.7],
  ['18040', 'Fixed Deposits with Banks', 'A', null, 'CB_FD', 6.0, 7.5, 9.0],
  ['18050', 'Cash in Hand - School Office', 'A', null, 'CB_MGR', 0.01, 0.012, 0.011],
].map(([code, name, side, cls, line, y24, y25, y26]) => ({ code, name, side, cls, line, base: { 2024: y24, 2025: y25, 2026: y26 } }));

// Accounts the generator works out so that the books balance.
export const BANK = { code: '18020', name: 'Current Account - Operations', line: 'CB_CUR' };
export const IE_OPENING = { code: '39010', name: 'Income and Expenditure Account - Opening Balance' };

// Which side of the Balance Sheet each coded line sits on.
export const lineSide = {
  TF_BAL: 'L', EF_SCH: 'L', EF_BLD: 'L', EF_LIB: 'L', LN_OTH: 'L', LB_EXP: 'L', LB_ADV: 'L', LB_RENT: 'L', LB_SCB: 'L',
  INVEST: 'A', LG_EMP: 'A', ADV_EMP: 'A', ADV_CON: 'A', ADV_OTH: 'A', DEP: 'A', CWIP: 'A', INV: 'A',
  IO_RENT: 'A', IO_INT: 'A', IO_OTH: 'A', CB_SAV: 'A', CB_CUR: 'A', CB_FD: 'A', CB_MGR: 'A',
};
