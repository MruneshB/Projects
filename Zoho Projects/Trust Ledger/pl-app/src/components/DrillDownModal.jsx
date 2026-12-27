import { useEffect } from 'react';
import { formatINR } from '../utils/format';
import { BOOKS_ORG_ID, BOOKS_APP_URL, FY_WINDOWS } from '../data/incomeExpenditure';

// Deep links into Zoho Books for the clicked FY. They need the organisation
// id (VITE_BOOKS_ORG_ID); without one, as in the demo, no links are shown.
const BOOKS_BASE = `${BOOKS_APP_URL}/${BOOKS_ORG_ID}#`;
const plReportUrl = (year) => {
  const [from, to] = FY_WINDOWS[year];
  return `${BOOKS_BASE}/reports/profitandloss?filter_by=TransactionDate.CustomDate&from_date=${from}&to_date=${to}`;
};
function accountUrl(accountId, year) {
  const [from, to] = FY_WINDOWS[year];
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

// What is behind one clicked figure, for the clicked year: Books accounts
// (with links into Books), or for the Surplus, how it is derived.
export default function DrillDownModal({ drill, itemInfo, entry, onClose }) {
  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!drill) return null;
  const { year } = drill;
  const parts = entry && !Array.isArray(entry) ? entry.parts : null;
  const rows = Array.isArray(entry) ? entry : [];
  const withLine = rows.some((r) => r.line);
  const total = (parts || rows).reduce((a, r) => a + Math.round((parts ? r.value : r.balance) * 100), 0) / 100;
  const fy = `FY ${year - 1}-${String(year).slice(2)}`;

  return (
    <div className="drill-backdrop" onClick={onClose}>
      <div className="drill-modal" onClick={(e) => e.stopPropagation()}>
        <div className="drill-header">
          <div>
            <span className="drill-eyebrow">{fy} · {parts ? 'how this figure is derived' : 'Books accounts behind this figure'}</span>
            <h3>{itemInfo?.label}</h3>
          </div>
          <div className="drill-actions">
            {BOOKS_ORG_ID && (
              <a className="books-link" href={plReportUrl(year)} target="_blank" rel="noopener noreferrer">
                Open {fy} P&amp;L report in Books ↗
              </a>
            )}
            <button type="button" className="drill-close" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>

        {itemInfo && (
          <div className="drill-summary">
            <div><span>Books (live)</span><strong>{itemInfo.books === undefined ? 'n/a' : formatINR(itemInfo.books)}</strong></div>
            <div><span>Signed (actuals)</span><strong>{itemInfo.signed === null ? '—' : formatINR(itemInfo.signed)}</strong></div>
            <div><span>Difference</span><strong className={itemInfo.diff ? 'warn' : ''}>{itemInfo.diff === null ? '—' : formatINR(itemInfo.diff)}</strong></div>
          </div>
        )}

        <div className="drill-table-wrap">
          {parts && entry.check && (
            <p className="drill-note">
              Books&apos; own net result for {fy}: income {formatINR(entry.check.booksIncome)} − expenditure{' '}
              {formatINR(entry.check.booksExpense)} = {formatINR(entry.check.booksNet)}. Difference from the Surplus:{' '}
              <strong>{formatINR(entry.check.diff)}</strong>. This Surplus is carried into the Balance Sheet&apos;s Income &amp;
              Expenditure Account for the same year.
            </p>
          )}
          <table className="drill-table">
            <thead>
              {parts ? (
                <tr><th>Line</th><th className="num">Books (live)</th></tr>
              ) : (
                <tr><th>Account Code</th><th>Account Name</th>{withLine && <th>Schedule line</th>}<th className="num">FY Total</th><th>In Books</th></tr>
              )}
            </thead>
            <tbody>
              {parts
                ? parts.map((r) => (
                    <tr key={r.label}>
                      <td>{r.label}</td>
                      <td className={`num ${r.value < 0 ? 'neg' : ''}`}>{formatINR(r.value)}</td>
                    </tr>
                  ))
                : rows.map((r) => (
                    <tr key={`${r.code}-${r.line || ''}`}>
                      <td>{r.code}</td>
                      <td>{r.name}{r.netted && <span className="faint"> (opposite type — deducted)</span>}</td>
                      {withLine && <td className="faint">{r.line}</td>}
                      <td className={`num ${r.balance < 0 ? 'neg' : ''}`}>{formatINR(r.balance)}</td>
                      <td>
                        {r.accountId && BOOKS_ORG_ID ? (
                          <a className="books-link" href={accountUrl(r.accountId, year)} target="_blank" rel="noopener noreferrer">View transactions ↗</a>
                        ) : (
                          <span className="faint">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={parts ? 1 : withLine ? 3 : 2}>{parts ? 'Surplus' : `Total (${rows.length} accounts)`}</td>
                <td className="num">{formatINR(total)}</td>
                {!parts && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
