import { useEffect } from 'react';
import { formatINR } from '../utils/format';
import { BOOKS_ORG_ID, BOOKS_APP_URL, FY_WINDOWS } from '../data/balanceSheet';

// Deep links into Zoho Books. Per-account link = Account Transactions report
// filtered by account_id for the clicked year's FY window. They need the
// organisation id (VITE_BOOKS_ORG_ID); without one, as in the demo, no links
// are shown.
const BOOKS_BASE = `${BOOKS_APP_URL}/${BOOKS_ORG_ID}#`;
const coaListUrl =
  `${BOOKS_BASE}/accountant/chartofaccounts?filter_by=AccountType.All&per_page=5000&sort_column=account_type&sort_order=A`;
function accountUrl(accountId, year) {
  const [from, to] = FY_WINDOWS[year] || FY_WINDOWS[2026];
  const rule = { columns: [{ index: 1, field: 'account_id', group: 'report', comparator: 'in', value: [String(accountId)] }], criteria_string: '1' };
  const groupBy = [{ field: 'none', group: 'report' }];
  const qs = new URLSearchParams({
    cash_based: 'false', custom_report_id: '', filter_by: 'CustomDate',
    from_date: from, from_fiscal_year_id: '', from_period_id: '',
    group_by: JSON.stringify(groupBy), include_adjustment_period_ids: '',
    is_new_flow: 'false', per_page: '500', report_action: '',
    rule: JSON.stringify(rule), select_columns: '',
    to_date: to, to_fiscal_year_id: '', to_period_id: '', usestate: 'false', view_id: '',
  });
  return `${BOOKS_BASE}/reports/accounttxns?${qs}`;
}

const FA_NOTE = {
  opening: 'Net balance of each account at the previous 31 March.',
  additions: 'Rise in each gross-block account during the year.',
  deductions: 'Fall in each gross-block account during the year.',
  depreciation: 'Change in each accumulated-depreciation account during the year.',
};

function AccountTable({ rows, year }) {
  const total = rows.reduce((a, r) => a + Math.round(r.balance * 100), 0) / 100;
  return (
    <table className="drill-table">
      <thead>
        <tr>
          <th>Account Code</th>
          <th>Account Name</th>
          <th className="num">Amount</th>
          <th>In Books</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.code}-${r.name}`}>
            <td>{r.code}</td>
            <td>{r.name}{r.netted && <span className="faint"> ({r.netted === 'asset' ? 'asset' : 'liability'} — deducted)</span>}</td>
            <td className={`num ${r.balance < 0 ? 'neg' : ''}`}>{formatINR(r.balance)}</td>
            <td>
              {r.accountId && BOOKS_ORG_ID ? (
                <a className="books-link" href={accountUrl(r.accountId, year)} target="_blank" rel="noopener noreferrer">
                  View transactions ↗
                </a>
              ) : (
                <span className="faint">—</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={2}>Total ({rows.length} accounts)</td>
          <td className="num">{formatINR(total)}</td>
          <td />
        </tr>
      </tfoot>
    </table>
  );
}

function PartsTable({ parts }) {
  const total = parts.reduce((a, p) => a + Math.round(p.value * 100), 0) / 100;
  return (
    <table className="drill-table">
      <tbody>
        {parts.map((p) => (
          <tr key={p.label}>
            <td>{p.label}</td>
            <td className={`num ${p.value < 0 ? 'neg' : ''}`}>{formatINR(p.value)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>Result</td>
          <td className="num">{formatINR(total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

// Everything behind one clicked figure, for the clicked year.
export default function DrillDownModal({ drill, itemInfo, entry, onClose }) {
  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!drill) return null;
  const { year } = drill;
  const cc = entry?.crossCheck;

  return (
    <div className="drill-backdrop" onClick={onClose}>
      <div className="drill-modal" onClick={(e) => e.stopPropagation()}>
        <div className="drill-header">
          <div>
            <span className="drill-eyebrow">31 Mar {year} · {entry?.parts ? 'how this figure is computed' : 'Books accounts behind this figure'}</span>
            <h3>{itemInfo?.label}</h3>
          </div>
          <div className="drill-actions">
            {BOOKS_ORG_ID && (
              <a className="books-link" href={coaListUrl} target="_blank" rel="noopener noreferrer">
                Open Chart of Accounts in Books ↗
              </a>
            )}
            <button type="button" className="drill-close" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>

        {itemInfo && (
          <div className="drill-summary">
            <div><span>Books (live)</span><strong>{formatINR(itemInfo.books)}</strong></div>
            <div><span>Signed (actuals)</span><strong>{itemInfo.signed === null ? '—' : formatINR(itemInfo.signed)}</strong></div>
            <div><span>Difference</span><strong className={itemInfo.diff ? 'warn' : ''}>{itemInfo.diff === null ? '—' : formatINR(itemInfo.diff)}</strong></div>
          </div>
        )}

        <div className="drill-table-wrap">
          {entry?.fa && <p className="drill-note">{FA_NOTE[entry.fa.part]}</p>}
          {entry?.parts && <PartsTable parts={entry.parts} />}
          {entry?.surplus && (
            <p className="drill-note">
              The Income &amp; Expenditure report shows this same result, account by account, for FY {year - 1}-{String(year).slice(2)}.
            </p>
          )}
          {cc && (
            <>
              <p className="drill-note">
                Cross-check: Books&apos; own I&amp;E accounts total {formatINR(cc.booksIE)}. The balancing figure differs by{' '}
                {formatINR(Math.round((entry.parts.reduce((a, p) => a + p.value, 0) - cc.booksIE) * 100) / 100)},
                which is exactly the net of the Books accounts that sit on no line ({formatINR(cc.unmappedNet)}).
              </p>
              <AccountTable rows={cc.booksIEparts} year={year} />
              {cc.unmapped.length > 0 && (
                <>
                  <p className="drill-note">Books accounts not mapped to any line:</p>
                  <AccountTable
                    rows={cc.unmapped.map((u) => (u.side === 'A' ? { ...u, balance: -u.balance, netted: 'asset' } : u))}
                    year={year}
                  />
                </>
              )}
            </>
          )}
          {entry?.rows && <AccountTable rows={entry.rows} year={year} />}
        </div>
      </div>
    </div>
  );
}
