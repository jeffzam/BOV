import type { LoanInputs } from './finance';

export type CashflowItem = { id: string; name: string; amount: number; kind: string };
export type FamilyLedger = { balance: number; lastCheckedMonth: string; paidMonths: string[] };

const numberValue = (raw: string | undefined, fallback: number) => {
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

const stringValue = (raw: string | undefined, fallback: string) => raw || fallback;

const jsonValue = <T,>(raw: string | undefined, fallback: T): T => {
  try {
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
};

export const householdInitials = stringValue(process.env.NEXT_PUBLIC_HOUSEHOLD_INITIALS, 'MR');
export const loanLabel = stringValue(process.env.NEXT_PUBLIC_LOAN_LABEL, 'Two-stage home loan');
export const loanTermsPending = process.env.NEXT_PUBLIC_LOAN_TERMS_PENDING === 'true';
export const sourceNote = stringValue(process.env.NEXT_PUBLIC_SOURCE_NOTE, 'Local planning configuration');
export const grossSalaryReference = numberValue(process.env.NEXT_PUBLIC_GROSS_SALARY_REFERENCE, 0);
export const grossSalaryNote = stringValue(process.env.NEXT_PUBLIC_GROSS_SALARY_NOTE, 'Optional local reference');
export const familyPayment = numberValue(process.env.NEXT_PUBLIC_FAMILY_MONTHLY_PAYMENT, 500);
export const familyOriginalBalance = numberValue(process.env.NEXT_PUBLIC_FAMILY_ORIGINAL_BALANCE, 6000);

export const incomeDefaults = jsonValue<CashflowItem[]>(process.env.NEXT_PUBLIC_INCOME_DEFAULTS, [
  { id: 'income-a', name: 'Salary A', amount: 2500, kind: 'Salary' },
  { id: 'income-b', name: 'Salary B', amount: 2500, kind: 'Salary' },
  { id: 'income-rent', name: 'Rental income', amount: 750, kind: 'Rental' },
]);

export const expenseDefaults = jsonValue<CashflowItem[]>(process.env.NEXT_PUBLIC_EXPENSE_DEFAULTS, [
  { id: 'expense-mortgage', name: 'Mortgage', amount: 2000, kind: 'Loan' },
  { id: 'expense-household', name: 'Household', amount: 800, kind: 'Household' },
  { id: 'expense-transport', name: 'Transport', amount: 250, kind: 'Transport' },
]);

export const initialFamilyLedger: FamilyLedger = {
  balance: numberValue(process.env.NEXT_PUBLIC_FAMILY_CURRENT_BALANCE, 5500),
  lastCheckedMonth: stringValue(process.env.NEXT_PUBLIC_FAMILY_LAST_CHECKED_MONTH, '2025-12'),
  paidMonths: jsonValue<string[]>(process.env.NEXT_PUBLIC_FAMILY_PAID_MONTHS, ['2025-12']),
};

export const defaultLoan: LoanInputs = {
  principal: numberValue(process.env.NEXT_PUBLIC_LOAN_PRINCIPAL, 250000),
  firstRate: numberValue(process.env.NEXT_PUBLIC_LOAN_FIRST_RATE, 1.5),
  secondRate: numberValue(process.env.NEXT_PUBLIC_LOAN_SECOND_RATE, 3),
  drawdownDate: process.env.NEXT_PUBLIC_LOAN_DRAWDOWN_DATE,
  firstPaymentDate: process.env.NEXT_PUBLIC_LOAN_FIRST_PAYMENT_DATE,
  paymentTiming: process.env.NEXT_PUBLIC_LOAN_PAYMENT_TIMING === 'month-end' ? 'month-end' : 'same-day',
  interestBasis: process.env.NEXT_PUBLIC_LOAN_INTEREST_BASIS === 'actual/360' ? 'actual/360' : 'monthly',
  firstPayment: numberValue(process.env.NEXT_PUBLIC_LOAN_FIRST_PAYMENT, 2000),
  firstMonths: numberValue(process.env.NEXT_PUBLIC_LOAN_FIRST_MONTHS, 48),
  secondPayment: numberValue(process.env.NEXT_PUBLIC_LOAN_SECOND_PAYMENT, 2200),
  secondMonths: numberValue(process.env.NEXT_PUBLIC_LOAN_SECOND_MONTHS, 84),
  startMonth: '2026-01',
  monthlyExtra: 0,
  extraStartMonth: stringValue(process.env.NEXT_PUBLIC_DEFAULT_EXTRA_START_MONTH, '2026-01'),
  lumpSum: 0,
  lumpSumMonth: stringValue(process.env.NEXT_PUBLIC_DEFAULT_ONE_OFF_MONTH, '2026-01'),
};
