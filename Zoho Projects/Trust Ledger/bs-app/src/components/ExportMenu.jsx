import { useEffect, useRef, useState } from 'react';
import { downloadBalanceSheetExcel } from '../utils/exportExcel';

// One "Export" dropdown with Excel, PDF and Print — PDF and Print both hand
// off to the browser's print dialog (which is how a client-only page produces
// a real PDF); the print stylesheet in index.css already lays out one A4
// landscape page for it.
export default function ExportMenu({ meta, funds, assets, comparisonRows }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function onDocClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div className="export-menu" ref={ref}>
      <button type="button" className="export-btn" onClick={() => setOpen((v) => !v)}>
        Export ▾
      </button>
      {open && (
        <div className="export-dropdown">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              downloadBalanceSheetExcel({ meta, funds, assets, comparisonRows });
            }}
          >
            <span className="ic">▤</span> Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              window.print();
            }}
          >
            <span className="ic">▢</span> PDF
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              window.print();
            }}
          >
            <span className="ic">🖶</span> Print
          </button>
        </div>
      )}
    </div>
  );
}
