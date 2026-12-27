import { useState } from 'react';
import { ACCESS_CODE, meta } from '../data/incomeExpenditure';

// Passcode screen in front of the report. It is switched on by setting
// VITE_ACCESS_CODE at build time; with no code set (the demo) the report
// opens directly.
//
// This is a light deterrent, not real access control: the code ships in the
// JavaScript bundle, so anyone who reads the bundle can see it. It keeps a
// report on a public URL away from casual eyes. For per-user access, use
// Catalyst Authentication instead.
const SESSION_KEY = 'tl-ie-unlocked';

export default function PasscodeGate({ children }) {
  const [unlocked, setUnlocked] = useState(() => !ACCESS_CODE || sessionStorage.getItem(SESSION_KEY) === '1');
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);

  if (unlocked) return children;

  function submit(e) {
    e.preventDefault();
    if (value === ACCESS_CODE) {
      sessionStorage.setItem(SESSION_KEY, '1');
      setUnlocked(true);
    } else {
      setError(true);
    }
  }

  return (
    <div className="gate">
      <form className="gate-card" onSubmit={submit}>
        <span className="eyebrow">{meta.entity} · Schedule IX</span>
        <h1>Income &amp; Expenditure Account</h1>
        <p>This report is restricted. Enter the access code to continue.</p>
        <input
          type="password"
          autoFocus
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(false); }}
          placeholder="Access code"
        />
        {error && <span className="gate-error">Incorrect code.</span>}
        <button type="submit">Continue</button>
      </form>
    </div>
  );
}
