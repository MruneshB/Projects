import BalanceSheet from './components/BalanceSheet';
import PasscodeGate from './components/PasscodeGate';

export default function App() {
  return (
    <PasscodeGate>
      <BalanceSheet />
    </PasscodeGate>
  );
}
