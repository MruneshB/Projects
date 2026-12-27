import IncomeExpenditure from './components/IncomeExpenditure';
import PasscodeGate from './components/PasscodeGate';

export default function App() {
  return (
    <PasscodeGate>
      <IncomeExpenditure />
    </PasscodeGate>
  );
}
