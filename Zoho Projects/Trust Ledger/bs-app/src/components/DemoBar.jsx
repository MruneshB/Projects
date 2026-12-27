import { DEMO, OTHER_REPORT_URL, SOURCE_URL, GUIDE_URL } from '../data/balanceSheet';

// Strip across the top of the page: says plainly when the figures are sample
// data, and links the two reports to each other.
export default function DemoBar() {
  return (
    <nav className="demo-bar">
      <span>
        {DEMO ? (
          <>
            <strong>Demo.</strong> Sample data for a fictional trust. No real organisation or figure is shown.
          </>
        ) : (
          <strong>Trust Ledger</strong>
        )}
      </span>
      <span className="demo-links">
        <a href={OTHER_REPORT_URL}>Income &amp; Expenditure Account →</a>
        {DEMO && <a href={GUIDE_URL}>How it works</a>}
        {DEMO && <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">View the code ↗</a>}
      </span>
    </nav>
  );
}
