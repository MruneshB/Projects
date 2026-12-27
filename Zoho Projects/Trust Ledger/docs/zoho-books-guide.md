# Zoho Books guide for Trust Ledger

What Trust Ledger needs from Zoho Books, how it reads it, and how to prepare a Books organisation for it.

Back to the [project README](../README.md) · See also the [Zoho Catalyst guide](zoho-catalyst-guide.md)

## What Zoho Books does here

Zoho Books is the accounting system. The trust's staff record every receipt, payment and journal in it, and Books keeps a balance for each account. Trust Ledger never writes to Books. It only reads two reports:

| Books report | Used for | Read by |
| --- | --- | --- |
| Balance Sheet, as at a date | Schedule VIII (Balance Sheet) | `bs-refresh-api` |
| Profit and Loss, for a period | Schedule IX (Income & Expenditure) | `pl-refresh-api` |

Books groups accounts its own way (Assets, Liabilities, Equity, Income, Expense). The statutory layout groups them differently. The project bridges the two with a mapping.

## The parts of Books that matter

### Chart of accounts

Every account needs an **account code**. The mapping refers to accounts by code, never by name, so an account can be renamed in Books without breaking the statement.

The sample books use five-digit codes:

| Range | Type |
| --- | --- |
| 1xxxx | Assets |
| 3xxxx | Funds and liabilities |
| 4xxxx | Income |
| 5xxxx | Expenses |

A code scheme like this is not required, but a consistent one makes the mapping much easier to maintain.

### Account types

Books gives each account a type, and the type decides which side of the statement it normally belongs to. When an account is mapped to a line on the opposite side, the report deducts it and marks it in the drill-down. Example: a liability account for unallocated fee receipts mapped to the asset line "Income Outstanding".

### Fixed assets and depreciation

The statutory fixed-asset schedule shows opening balance, additions, disposals, depreciation and closing balance. Books does not hold those as separate figures. The project derives them from three balance-sheet dates and the depreciation expense accounts, so each asset class needs:

- one asset account at cost,
- one accumulated depreciation account,
- one depreciation expense account.

### Retained earnings

Books closes income and expenses into a system account, Retained Earnings, at the start of each financial year. The trust's accumulated Income & Expenditure balance is that system account plus the trust's own Income & Expenditure account. The project treats the two together, and shows how the balance is reached in the panel "Income & Expenditure Account: how it balances".

## How the project reads Books

The Catalyst functions call the Books API with the sign-in held by a Catalyst Connection. No password or token is in the code.

```
GET {BOOKS_API_BASE}/reports/balancesheet
      ?organization_id=…&from_date=2025-04-01&to_date=2026-03-31
GET {BOOKS_API_BASE}/reports/profitandloss
      ?organization_id=…&from_date=2025-04-01&to_date=2026-03-31
```

| Setting | Meaning |
| --- | --- |
| `organization_id` | The Books organisation. It is in Books under Settings, Organisation profile. |
| `BOOKS_API_BASE` | Depends on the data centre: `https://www.zohoapis.in/books/v3` for India, `https://www.zohoapis.com/books/v3` for the US, and so on. |
| Scope | `ZohoBooks.reports.READ`. Read-only, and limited to reports. |

Books answers with a tree: sections, sub-sections and, at the ends, accounts. The function walks the tree and returns only the accounts:

```json
{ "code": "17030", "name": "Fees Receivable", "balance": 1234567.89,
  "accountId": "…", "path": "Assets > Current Assets > Fees Receivable" }
```

The balance-sheet function is called for three dates (two year-ends and the year-end before them), and the profit-and-loss function for two financial years.

## From account to statement line

The mapping file (`src/data/mapping.js` in each app) lists the account codes behind each line:

| Statement line | Books accounts |
| --- | --- |
| Income Outstanding: Other Income | 17030 Fees Receivable, 17040 Grant Receivable, less 33410 Unallocated Fee Receipts |

The engine adds the balances in whole paise, so no rounding difference can build up, and deducts any account that sits on the opposite side.

Three checks then run on every refresh:

1. **The Balance Sheet balances.** Funds and liabilities equal property and assets.
2. **The surplus agrees.** The surplus on the Income & Expenditure Account equals the movement in the Balance Sheet.
3. **Nothing is left out.** Any account that Books returns and the mapping does not mention is listed, with its amount.

## Preparing a Books organisation

1. Give every account a code (Accountant, Chart of Accounts, edit the account).
2. Decide the statement lines, then assign every account code to one line in `mapping.js`.
3. Set the financial year in Books to match the statement (April to March in the sample).
4. Enter the audited figures in `src/data/signed.js` if you want the comparison to the signed statement.
5. After the first refresh, clear the list of unmapped accounts by mapping each one.

When a new account is created during the year, it appears in the unmapped list at the next refresh. That list is the reminder to map it.

## Limits

- The project reads report totals. It does not read individual transactions; the drill-down links open them in Books.
- The two report endpoints are the ones the Books web app itself uses. They are not listed in the public API reference, so a change by Zoho could require a change here.
- This public copy has been run on sample data only. See the README.
