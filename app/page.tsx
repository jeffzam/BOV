'use client';
/* eslint-disable react-hooks/set-state-in-effect -- browser-only ledger hydration and calendar prompts intentionally initialize client state */

import { useEffect, useMemo, useState } from 'react';
import { actualsStartMonth, defaultLoan, expenseDefaults, familyOriginalBalance, familyPayment, grossSalaryNote, grossSalaryReference, householdInitials, incomeDefaults, initialFamilyLedger, loanLabel, sourceNote, type CashflowItem, type FamilyLedger } from '../lib/config';
import { addMonths, buildSchedule, monthDate, monthKey, monthString, payoffDate, summariseByYear, total, type LoanInputs, type SavedOneOff } from '../lib/finance';

type MonthlyActual = {
  month: string;
  income: number;
  expenses: number;
  savedAt: string;
};

const EUR = new Intl.NumberFormat('en-MT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const EUR_EXACT = new Intl.NumberFormat('en-MT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });
const DATE = new Intl.DateTimeFormat('en-MT', { month: 'short', year: 'numeric' });
const MONTH = new Intl.DateTimeFormat('en-MT', { month: 'long', year: 'numeric' });
const STORAGE_KEY = 'mortgage-runway-ledger-v1';

function NumericInput({ label, value, onChange, prefix = '€', step = 50 }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  prefix?: string;
  step?: number;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <span className="input-wrap">
        <b>{prefix}</b>
        <input aria-label={label} type="number" min="0" step={step} value={value} onChange={(event) => onChange(Number(event.target.value) || 0)} />
      </span>
    </label>
  );
}

export default function Home() {
  const [loan, setLoan] = useState(defaultLoan);
  const [incomes, setIncomes] = useState<CashflowItem[]>(incomeDefaults);
  const [expenses, setExpenses] = useState<CashflowItem[]>(expenseDefaults);
  const [monthlyActuals, setMonthlyActuals] = useState<MonthlyActual[]>([]);
  const [familyLedger, setFamilyLedger] = useState<FamilyLedger>(initialFamilyLedger);
  const [savedOneOffs, setSavedOneOffs] = useState<SavedOneOff[]>([]);
  const [familyPromptMonth, setFamilyPromptMonth] = useState<string | null>(null);
  const [actualsPromptMonth, setActualsPromptMonth] = useState<string | null>(null);
  const [dismissedActualMonth, setDismissedActualMonth] = useState<string | null>(null);
  const [actualIncomeDraft, setActualIncomeDraft] = useState(0);
  const [actualExpenseDraft, setActualExpenseDraft] = useState(0);
  const [oneOffNotice, setOneOffNotice] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [showAllYears, setShowAllYears] = useState(false);
  const currentMonth = monthString(new Date());

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { family?: FamilyLedger; oneOffs?: SavedOneOff[]; incomes?: CashflowItem[]; expenses?: CashflowItem[]; actuals?: MonthlyActual[] };
        if (parsed.family) setFamilyLedger(parsed.family);
        if (Array.isArray(parsed.oneOffs)) setSavedOneOffs(parsed.oneOffs);
        if (Array.isArray(parsed.incomes) && parsed.incomes.length) setIncomes(parsed.incomes.map((item, index) => ({ ...item, id: item.id || `income-migrated-${index}` })));
        if (Array.isArray(parsed.expenses) && parsed.expenses.length) setExpenses(parsed.expenses.map((item, index) => ({ ...item, id: item.id || `expense-migrated-${index}` })));
        if (Array.isArray(parsed.actuals)) setMonthlyActuals(parsed.actuals);
      }
    } catch {
      // Keep the safe defaults if local browser data is unavailable or malformed.
    }
    setLoan((current) => ({ ...current, lumpSumMonth: currentMonth }));
    setHydrated(true);
  }, [currentMonth]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ family: familyLedger, oneOffs: savedOneOffs, incomes, expenses, actuals: monthlyActuals }));
  }, [expenses, familyLedger, hydrated, incomes, monthlyActuals, savedOneOffs]);

  useEffect(() => {
    if (!hydrated || familyPromptMonth || familyLedger.balance <= 0) return;
    const nextMonth = addMonths(monthDate(familyLedger.lastCheckedMonth), 1);
    if (monthKey(nextMonth) <= monthKey(monthDate(currentMonth))) setFamilyPromptMonth(monthString(nextMonth));
  }, [currentMonth, familyLedger, familyPromptMonth, hydrated]);

  useEffect(() => {
    if (!hydrated || actualsPromptMonth) return;
    const today = new Date();
    const isMonthEnd = today.getDate() === new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const lastRequired = isMonthEnd ? monthDate(currentMonth) : addMonths(monthDate(currentMonth), -1);
    const firstRequired = monthKey(monthDate(actualsStartMonth));
    for (let key = firstRequired; key <= monthKey(lastRequired); key += 1) {
      const month = monthString(new Date(Math.floor(key / 12), key % 12, 1));
      if (!monthlyActuals.some((record) => record.month === month) && dismissedActualMonth !== month) {
        setActualIncomeDraft(incomes.reduce((sum, item) => sum + item.amount, 0));
        setActualExpenseDraft(expenses.reduce((sum, item) => sum + item.amount, 0));
        setActualsPromptMonth(month);
        break;
      }
    }
  }, [actualsPromptMonth, currentMonth, dismissedActualMonth, expenses, hydrated, incomes, monthlyActuals]);

  const updateLoan = (key: keyof LoanInputs, value: number | string) => setLoan((current) => ({ ...current, [key]: value }));
  const baseSchedule = useMemo(() => buildSchedule({ ...loan, monthlyExtra: 0, lumpSum: 0 }, false), [loan]);
  const scenarioSchedule = useMemo(() => buildSchedule(loan, true, savedOneOffs), [loan, savedOneOffs]);
  const actualSchedule = useMemo(() => buildSchedule({ ...loan, monthlyExtra: 0, lumpSum: 0 }, true, savedOneOffs), [loan, savedOneOffs]);
  const annualRows = useMemo(() => summariseByYear(scenarioSchedule), [scenarioSchedule]);

  const monthlyIncome = incomes.reduce((sum, item) => sum + item.amount, 0);
  const monthlyExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);
  const averageActualIncome = monthlyActuals.length ? monthlyActuals.reduce((sum, item) => sum + item.income, 0) / monthlyActuals.length : monthlyIncome;
  const averageActualExpenses = monthlyActuals.length ? monthlyActuals.reduce((sum, item) => sum + item.expenses, 0) / monthlyActuals.length : monthlyExpenses;
  const baseInterest = total(baseSchedule, 'interest');
  const scenarioInterest = total(scenarioSchedule, 'interest');
  const monthsSaved = Math.max(baseSchedule.length - scenarioSchedule.length, 0);
  const interestSaved = Math.max(baseInterest - scenarioInterest, 0);
  const monthlyFree = averageActualIncome - averageActualExpenses;
  const maxBalance = annualRows[0]?.opening || loan.principal;
  const originalEndMonth = monthString(payoffDate(baseSchedule));
  const currentMortgageRow = actualSchedule.filter((row) => monthKey(row.date) <= monthKey(monthDate(currentMonth))).at(-1);
  const currentMortgageBalance = currentMortgageRow?.closing ?? loan.principal;
  const unpaidCheckedMonths = useMemo(() => {
    const months: string[] = [];
    const firstTrackedMonth = monthKey(addMonths(monthDate(initialFamilyLedger.lastCheckedMonth), 1));
    const lastChecked = monthKey(monthDate(familyLedger.lastCheckedMonth));
    for (let key = firstTrackedMonth; key <= lastChecked; key += 1) {
      const month = monthString(new Date(Math.floor(key / 12), key % 12, 1));
      if (!familyLedger.paidMonths.includes(month)) months.push(month);
    }
    return months;
  }, [familyLedger.lastCheckedMonth, familyLedger.paidMonths]);

  const recordFamilyPayment = (month: string) => {
    setFamilyLedger((current) => {
      if (current.paidMonths.includes(month) || current.balance <= 0) return current;
      return {
        ...current,
        balance: Math.max(current.balance - familyPayment, 0),
        paidMonths: [...current.paidMonths, month],
      };
    });
  };

  const answerFamilyPrompt = (paid: boolean) => {
    if (!familyPromptMonth) return;
    if (paid) recordFamilyPayment(familyPromptMonth);
    setFamilyLedger((current) => ({ ...current, lastCheckedMonth: familyPromptMonth }));
    setFamilyPromptMonth(null);
  };

  const saveOneOffPayment = () => {
    if (loan.lumpSum <= 0) return;
    const selectedKey = monthKey(monthDate(loan.lumpSumMonth));
    if (selectedKey < monthKey(monthDate(loan.startMonth)) || selectedKey > monthKey(monthDate(originalEndMonth))) {
      setOneOffNotice(`Choose a month between ${MONTH.format(monthDate(loan.startMonth))} and ${MONTH.format(monthDate(originalEndMonth))}.`);
      return;
    }
    if (savedOneOffs.some((payment) => payment.month === loan.lumpSumMonth && payment.amount === loan.lumpSum)) {
      setOneOffNotice('That exact one-off payment is already saved.');
      return;
    }
    const savedPayment: SavedOneOff = {
      id: `${Date.now()}-${loan.lumpSumMonth}`,
      amount: loan.lumpSum,
      month: loan.lumpSumMonth,
      savedAt: new Date().toISOString(),
    };
    setSavedOneOffs((current) => [...current, savedPayment]);
    const timing = selectedKey > monthKey(monthDate(currentMonth)) ? 'saved to the plan' : 'recorded as paid';
    setOneOffNotice(`${EUR_EXACT.format(loan.lumpSum)} ${timing} for ${MONTH.format(monthDate(loan.lumpSumMonth))}.`);
    setLoan((current) => ({ ...current, lumpSum: 0 }));
  };

  const addCashflowItem = (target: 'income' | 'expense') => {
    const item: CashflowItem = { id: `${target}-${Date.now()}`, name: target === 'income' ? 'New income' : 'New expense', amount: 0, kind: target === 'income' ? 'Other' : 'Expense' };
    if (target === 'income') setIncomes((current) => [...current, item]);
    else setExpenses((current) => [...current, item]);
  };

  const updateCashflowItem = (target: 'income' | 'expense', id: string, patch: Partial<CashflowItem>) => {
    const update = (items: CashflowItem[]) => items.map((item) => item.id === id ? { ...item, ...patch } : item);
    if (target === 'income') setIncomes(update);
    else setExpenses(update);
  };

  const removeCashflowItem = (target: 'income' | 'expense', id: string) => {
    if (target === 'income') setIncomes((current) => current.filter((item) => item.id !== id));
    else setExpenses((current) => current.filter((item) => item.id !== id));
  };

  const saveMonthlyActuals = () => {
    if (!actualsPromptMonth) return;
    const record: MonthlyActual = { month: actualsPromptMonth, income: actualIncomeDraft, expenses: actualExpenseDraft, savedAt: new Date().toISOString() };
    setMonthlyActuals((current) => [...current.filter((item) => item.month !== record.month), record].sort((a, b) => a.month.localeCompare(b.month)));
    setActualsPromptMonth(null);
    setDismissedActualMonth(null);
  };

  return (
    <main>
      {familyPromptMonth && (
        <div className="modal-backdrop" role="presentation">
          <section className="payment-modal" role="dialog" aria-modal="true" aria-labelledby="family-payment-title">
            <span className="modal-kicker">Monthly check-in</span>
            <h2 id="family-payment-title">Was the {EUR_EXACT.format(familyPayment)} family-loan payment made for {MONTH.format(monthDate(familyPromptMonth))}?</h2>
            <p>Your answer is saved on this device. Confirming payment permanently reduces the family-loan balance.</p>
            <div className="modal-actions">
              <button className="primary-action" type="button" onClick={() => answerFamilyPrompt(true)}>Yes, it was paid</button>
              <button className="secondary-action" type="button" onClick={() => answerFamilyPrompt(false)}>Not paid</button>
            </div>
          </section>
        </div>
      )}
      {!familyPromptMonth && actualsPromptMonth && (
        <div className="modal-backdrop" role="presentation">
          <section className="payment-modal actuals-modal" role="dialog" aria-modal="true" aria-labelledby="actuals-title">
            <span className="modal-kicker">Month-end actuals</span>
            <h2 id="actuals-title">Close {MONTH.format(monthDate(actualsPromptMonth))} with the real figures.</h2>
            <p>Enter the total income received and total expenses paid from your bank accounts. Every saved month improves the rolling household average.</p>
            <div className="actuals-entry-grid">
              <NumericInput label="Actual income" value={actualIncomeDraft} onChange={setActualIncomeDraft} step={50} />
              <NumericInput label="Actual expenses" value={actualExpenseDraft} onChange={setActualExpenseDraft} step={50} />
            </div>
            <div className="modal-actions">
              <button className="primary-action" type="button" onClick={saveMonthlyActuals}>Save month</button>
              <button className="secondary-action" type="button" onClick={() => { setDismissedActualMonth(actualsPromptMonth); setActualsPromptMonth(null); }}>Remind me later</button>
            </div>
          </section>
        </div>
      )}
      <nav className="topbar">
        <a className="brand" href="#top" aria-label="Home"><span className="brand-mark">{householdInitials}</span><span>Mortgage runway</span></a>
        <div className="nav-meta"><span className="status-dot" /><span>Private scenario planner</span></div>
      </nav>

      <div id="top" className="page-shell">
        <header className="hero">
          <div>
            <p className="eyebrow">{loanLabel} · {loan.firstMonths + loan.secondMonths}-month plan</p>
            <h1>See the finish line.<br /><em>Then move it closer.</em></h1>
            <p className="hero-copy">A year-by-year view of your mortgage, household cash flow and the effect of paying more.</p>
          </div>
          <div className="hero-balance"><span>Recorded mortgage balance</span><strong>{EUR.format(currentMortgageBalance)}</strong><small>{currentMortgageRow ? `After ${DATE.format(currentMortgageRow.date)} scheduled payment` : 'Before the first scheduled payment'} · saved one-offs included</small></div>
        </header>

        <section className="outcome-grid" aria-label="Scenario outcome">
          <article className="outcome-card featured"><p>New payoff</p><strong>{DATE.format(payoffDate(scenarioSchedule))}</strong><span>{monthsSaved ? `${monthsSaved} months sooner` : 'On the original timeline'}</span></article>
          <article className="outcome-card"><p>Interest saved</p><strong>{EUR.format(interestSaved)}</strong><span>Across {loan.firstRate.toFixed(2)}% and {loan.secondRate.toFixed(2)}% stages</span></article>
          <article className="outcome-card"><p>{monthlyActuals.length ? 'Average actual income' : 'Planned monthly income'}</p><strong>{EUR.format(averageActualIncome)}</strong><span>{monthlyActuals.length ? `Based on ${monthlyActuals.length} saved month${monthlyActuals.length === 1 ? '' : 's'}` : `${EUR.format(monthlyIncome * 12)} net per year`}</span></article>
          <article className="outcome-card"><p>{monthlyActuals.length ? 'Average actual surplus' : 'Planned monthly surplus'}</p><strong>{EUR.format(monthlyFree)}</strong><span>{monthlyActuals.length ? `Income less ${EUR.format(averageActualExpenses)} average expenses` : 'Planned income less planned expenses'}</span></article>
        </section>

        <section className="workspace-grid">
          <div className="panel scenario-panel">
            <div className="section-heading"><div><p className="eyebrow">Your scenario</p><h2>Dial in an earlier payoff</h2></div><button className="text-button" type="button" onClick={() => setLoan(defaultLoan)}>Reset</button></div>
            <div className="slider-block">
              <div className="slider-value"><span>Extra every month</span><strong>{EUR_EXACT.format(loan.monthlyExtra)}</strong></div>
              <input className="range" aria-label="Extra monthly payment" type="range" min="0" max="3000" step="50" value={loan.monthlyExtra} onChange={(event) => updateLoan('monthlyExtra', Number(event.target.value))} />
              <div className="range-labels"><span>€0</span><span>€3,000</span></div>
            </div>
            <div className="form-grid">
              <label className="field"><span>Start extra payments</span><input type="month" value={loan.extraStartMonth} onChange={(e) => updateLoan('extraStartMonth', e.target.value)} /></label>
              <NumericInput label="One-off payment" value={loan.lumpSum} onChange={(value) => updateLoan('lumpSum', value)} />
              <label className="field"><span>One-off month</span><input type="month" min={loan.startMonth} max={originalEndMonth} value={loan.lumpSumMonth} onChange={(e) => updateLoan('lumpSumMonth', e.target.value)} /></label>
            </div>
            <div className="save-row">
              <div>
                <button className="primary-action compact-action" type="button" disabled={loan.lumpSum <= 0} onClick={saveOneOffPayment}>Save as paid</button>
                <small>Choose any month through {MONTH.format(monthDate(originalEndMonth))}. Future payments remain in the plan until their month arrives.</small>
              </div>
              {oneOffNotice && <p role="status">{oneOffNotice}</p>}
            </div>
            {savedOneOffs.length > 0 && (
              <div className="saved-payments">
                <span>Saved one-offs</span>
                {savedOneOffs.map((payment) => (
                  <div key={payment.id}><b>{EUR_EXACT.format(payment.amount)}</b><span><small>{MONTH.format(monthDate(payment.month))} · {monthKey(monthDate(payment.month)) > monthKey(monthDate(currentMonth)) ? 'planned' : 'paid'}</small>{monthKey(monthDate(payment.month)) > monthKey(monthDate(currentMonth)) && <button type="button" aria-label={`Remove planned payment for ${payment.month}`} onClick={() => setSavedOneOffs((current) => current.filter((item) => item.id !== payment.id))}>Remove plan</button>}</span></div>
                ))}
              </div>
            )}
            <div className="timeline-card">
              <div className="timeline-labels"><span>{loan.startMonth}</span><b>{DATE.format(payoffDate(scenarioSchedule))}</b><span>{DATE.format(payoffDate(baseSchedule))}</span></div>
              <div className="timeline-track"><span className="timeline-saved" style={{ width: `${Math.min((monthsSaved / Math.max(baseSchedule.length, 1)) * 100, 100)}%` }} /></div>
              <div className="timeline-caption"><span>Loan starts</span><span>New payoff</span><span>Original payoff</span></div>
            </div>
          </div>

          <aside className="panel source-panel cashflow-panel">
            <div className="section-heading compact"><div><p className="eyebrow">Cash coming in</p><h2>Monthly income</h2></div><strong>{EUR.format(monthlyIncome)}</strong></div>
            <div className="income-list">
              {incomes.map((income) => (
                <label className="income-row" key={income.id}>
                  <span><input className="name-input" aria-label="Income name" value={income.name} onChange={(e) => updateCashflowItem('income', income.id, { name: e.target.value })} /><small>{income.kind}</small></span>
                  <span className="cashflow-value"><span className="mini-input">€<input aria-label={`${income.name} monthly income`} type="number" min="0" value={income.amount} onChange={(e) => updateCashflowItem('income', income.id, { amount: Number(e.target.value) || 0 })} /></span><button type="button" aria-label={`Remove ${income.name}`} onClick={() => removeCashflowItem('income', income.id)}>×</button></span>
                </label>
              ))}
            </div>
            <button className="add-row-button" type="button" onClick={() => addCashflowItem('income')}>+ Add income source</button>
            {grossSalaryReference > 0 && <div className="gross-note"><span>Gross salary reference</span><b>{EUR_EXACT.format(grossSalaryReference)}</b><small>{grossSalaryNote}</small></div>}
          </aside>

          <aside className="panel expense-panel cashflow-panel">
            <div className="section-heading compact"><div><p className="eyebrow">Cash going out</p><h2>Monthly expenses</h2></div><strong>{EUR.format(monthlyExpenses)}</strong></div>
            <div className="expense-list">
              {expenses.map((expense) => (
                <label className="expense-row" key={expense.id}>
                  <span><input className="name-input" aria-label="Expense name" value={expense.name} onChange={(e) => updateCashflowItem('expense', expense.id, { name: e.target.value })} /><small>{expense.kind}</small></span>
                  <span className="cashflow-value"><span className="mini-input light-input">€<input aria-label={`${expense.name} monthly expense`} type="number" min="0" value={expense.amount} onChange={(e) => updateCashflowItem('expense', expense.id, { amount: Number(e.target.value) || 0 })} /></span><button type="button" aria-label={`Remove ${expense.name}`} onClick={() => removeCashflowItem('expense', expense.id)}>×</button></span>
                </label>
              ))}
            </div>
            <button className="add-row-button light-button" type="button" onClick={() => addCashflowItem('expense')}>+ Add expense</button>
          </aside>
        </section>

        <section className="panel actuals-panel">
          <div className="section-heading table-heading">
            <div><p className="eyebrow">Month-end reality check</p><h2>Actual household cash flow</h2></div>
            <span className="source-chip device-chip">Rolling average · {monthlyActuals.length} month{monthlyActuals.length === 1 ? '' : 's'}</span>
          </div>
          <div className="actuals-summary">
            <div><span>Average income</span><strong>{EUR_EXACT.format(averageActualIncome)}</strong></div>
            <div><span>Average expenses</span><strong>{EUR_EXACT.format(averageActualExpenses)}</strong></div>
            <div className={monthlyFree >= 0 ? 'positive-summary' : 'negative-summary'}><span>Average surplus</span><strong>{EUR_EXACT.format(monthlyFree)}</strong></div>
          </div>
          {dismissedActualMonth && !actualsPromptMonth && (
            <button className="actuals-due-button" type="button" onClick={() => { setActualIncomeDraft(monthlyIncome); setActualExpenseDraft(monthlyExpenses); setActualsPromptMonth(dismissedActualMonth); setDismissedActualMonth(null); }}>Enter {MONTH.format(monthDate(dismissedActualMonth))} actuals</button>
          )}
          <div className="table-scroll actuals-table"><table>
            <thead><tr><th>Month</th><th>Actual income</th><th>Actual expenses</th><th>Surplus / deficit</th><th></th></tr></thead>
            <tbody>
              {monthlyActuals.length === 0 && <tr><td colSpan={5} className="empty-table">Your first saved month will appear here. {MONTH.format(monthDate(actualsStartMonth))} is the configured starting point.</td></tr>}
              {monthlyActuals.map((record) => (
                <tr key={record.month}><td><b>{MONTH.format(monthDate(record.month))}</b></td><td>{EUR_EXACT.format(record.income)}</td><td>{EUR_EXACT.format(record.expenses)}</td><td className={record.income - record.expenses >= 0 ? 'extra-cell' : 'negative-cell'}>{EUR_EXACT.format(record.income - record.expenses)}</td><td><button className="edit-row-button" type="button" onClick={() => { setActualIncomeDraft(record.income); setActualExpenseDraft(record.expenses); setActualsPromptMonth(record.month); }}>Edit</button></td></tr>
              ))}
            </tbody>
          </table></div>
        </section>

        <section className="panel amortisation-panel">
          <div className="section-heading table-heading"><div><p className="eyebrow">Calendar-year view</p><h2>Yearly amortisation</h2></div><div className="legend"><span><i className="legend-principal" />Principal</span><span><i className="legend-interest" />Interest</span><span><i className="legend-extra" />Extra</span></div></div>
          <div className="balance-chart" aria-label="Mortgage balance by year">
            {annualRows.map((row) => <div className="bar-column" key={row.year}><div className="bar-value">{EUR.format(row.closing)}</div><div className="bar-shell"><div className="bar-fill" style={{ height: `${Math.max((row.closing / maxBalance) * 100, row.closing ? 2 : 0)}%` }} /></div><span>{row.year}</span></div>)}
          </div>
          <div className="table-scroll"><table>
            <thead><tr><th>Year</th><th>Opening balance</th><th>Scheduled</th><th>Extra</th><th>Interest</th><th>Principal</th><th>Closing balance</th></tr></thead>
            <tbody>{(showAllYears ? annualRows : annualRows.slice(0, 6)).map((row) => <tr key={row.year}><td><b>{row.year}</b></td><td>{EUR_EXACT.format(row.opening)}</td><td>{EUR_EXACT.format(row.scheduled)}</td><td className="extra-cell">{row.extra ? `+${EUR_EXACT.format(row.extra)}` : '—'}</td><td>{EUR_EXACT.format(row.interest)}</td><td>{EUR_EXACT.format(row.principal)}</td><td><b>{EUR_EXACT.format(row.closing)}</b></td></tr>)}</tbody>
          </table></div>
          {annualRows.length > 6 && <button className="show-more" type="button" onClick={() => setShowAllYears((value) => !value)}>{showAllYears ? 'Show fewer years' : `Show all ${annualRows.length} years`}</button>}
        </section>

        <section className="details-grid">
          <article className="panel terms-panel">
            <div className="section-heading"><div><p className="eyebrow">Loan terms</p><h2>Loan assumptions</h2></div><span className="source-chip">{sourceNote}</span></div>
            <div className="form-grid terms-grid">
              <NumericInput label="Facility amount" value={loan.principal} onChange={(value) => updateLoan('principal', value)} step={500} />
              <NumericInput label="First 48-month rate" value={loan.firstRate} onChange={(value) => updateLoan('firstRate', value)} prefix="%" step={0.05} />
              <NumericInput label="Remaining 84-month rate" value={loan.secondRate} onChange={(value) => updateLoan('secondRate', value)} prefix="%" step={0.05} />
              <NumericInput label="Quoted balance after month 48" value={loan.secondStageBalance} onChange={(value) => updateLoan('secondStageBalance', value)} step={100} />
              <label className="field"><span>First repayment month</span><input type="month" value={loan.startMonth} onChange={(e) => updateLoan('startMonth', e.target.value)} /></label>
              <NumericInput label="Months at first payment" value={loan.firstMonths} onChange={(value) => updateLoan('firstMonths', value)} prefix="#" step={1} />
              <NumericInput label="First monthly payment" value={loan.firstPayment} onChange={(value) => updateLoan('firstPayment', value)} step={10} />
              <NumericInput label="Second monthly payment" value={loan.secondPayment} onChange={(value) => updateLoan('secondPayment', value)} step={10} />
            </div>
            <p className="assumption-note">The schedule applies the configured {loan.firstRate.toFixed(2)}% annual rate to the first {loan.firstMonths} repayments and {loan.secondRate.toFixed(2)}% to the next {loan.secondMonths}, beginning in {MONTH.format(monthDate(loan.startMonth))}. It anchors the second stage to the configured {EUR_EXACT.format(loan.secondStageBalance)} balance; the transition difference is treated as accrued interest. Final lender figures can still vary with exact payment dates, daily interest, rounding and fees.</p>
          </article>

          <article className="panel family-panel">
            <div className="section-heading"><div><p className="eyebrow">Saved monthly ledger</p><h2>Family loan</h2></div><span className="source-chip device-chip">Saved on this device</span></div>
            <strong className="family-payment">{EUR_EXACT.format(familyLedger.balance)}<small>remaining</small></strong>
            <p>Started at {EUR_EXACT.format(familyOriginalBalance)}. Confirmed monthly payments are deducted permanently from the locally saved balance.</p>
            <div className="family-ledger-stats">
              <div><span>Monthly payment</span><b>{EUR_EXACT.format(familyPayment)}</b></div>
              <div><span>Payments recorded</span><b>{familyLedger.paidMonths.length}</b></div>
              <div><span>Last checked</span><b>{MONTH.format(monthDate(familyLedger.lastCheckedMonth))}</b></div>
            </div>
            {unpaidCheckedMonths.length > 0 && (
              <div className="unpaid-list">
                <span>Previously marked unpaid</span>
                {unpaidCheckedMonths.map((month) => <button type="button" key={month} onClick={() => recordFamilyPayment(month)}>Record {EUR_EXACT.format(familyPayment)} for {MONTH.format(monthDate(month))}</button>)}
              </div>
            )}
          </article>
        </section>

        <footer><p>Planning estimate only. Confirm interest allocation, early-repayment conditions and fees with your lender before making financial decisions.</p><span>Payment records are stored only in this browser. Clearing browser data resets them.</span></footer>
      </div>
    </main>
  );
}
