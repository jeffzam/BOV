export type LoanInputs = {
  principal: number;
  firstRate: number;
  secondRate: number;
  drawdownDate?: string;
  firstPaymentDate?: string;
  paymentTiming?: 'same-day' | 'month-end';
  interestBasis?: 'actual/360' | 'monthly';
  firstPayment: number;
  firstMonths: number;
  secondPayment: number;
  secondMonths: number;
  startMonth: string;
  monthlyExtra: number;
  extraStartMonth: string;
  lumpSum: number;
  lumpSumMonth: string;
};

export type PaymentRow = {
  date: Date;
  opening: number;
  scheduled: number;
  extra: number;
  interest: number;
  principal: number;
  closing: number;
};

export type SavedOneOff = {
  id: string;
  amount: number;
  month: string;
  savedAt: string;
};

export function monthDate(value: string) {
  const [year, month] = value.split('-').map(Number);
  return new Date(year, month - 1, 1);
}

export function monthKey(date: Date) {
  return date.getFullYear() * 12 + date.getMonth();
}

export function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function monthString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function paymentDate(start: Date, index: number) {
  const month = new Date(start.getFullYear(), start.getMonth() + index, 1);
  return new Date(month.getFullYear(), month.getMonth(), Math.min(start.getDate(), new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()));
}

function daysBetween(start: Date, end: Date) {
  return (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86400000;
}

export function buildSchedule(inputs: LoanInputs, includeExtras: boolean, savedOneOffs: SavedOneOff[] = []): PaymentRow[] {
  const drawdown = inputs.drawdownDate ? new Date(inputs.drawdownDate + 'T00:00:00') : undefined;
  const start = inputs.firstPaymentDate ? new Date(inputs.firstPaymentDate + 'T00:00:00') : drawdown ? paymentDate(drawdown, 1) : monthDate(inputs.startMonth);
  let previousDate = drawdown ?? paymentDate(start, -1);
  const fixedEnd = drawdown ? paymentDate(drawdown, inputs.firstMonths) : paymentDate(start, inputs.firstMonths - 1);
  if (start <= previousDate) throw new Error('The first repayment must be after drawdown.');
  const extraStart = monthKey(monthDate(inputs.extraStartMonth));
  const lumpMonth = monthKey(monthDate(inputs.lumpSumMonth));
  const contractualMonths = inputs.firstMonths + inputs.secondMonths;
  const rows: PaymentRow[] = [];
  let balance = inputs.principal;

  for (let index = 0; index < 600 && balance > 0.005; index += 1) {
    const date = inputs.paymentTiming === 'month-end'
      ? new Date(start.getFullYear(), start.getMonth() + index + 1, 0)
      : paymentDate(start, index);
    const opening = balance;
    const monthlyRate = (index < inputs.firstMonths ? inputs.firstRate : inputs.secondRate) / 100 / 12;
    const fixedDays = Math.max(0, daysBetween(previousDate, date < fixedEnd ? date : fixedEnd));
    const variableDays = Math.max(0, daysBetween(previousDate > fixedEnd ? previousDate : fixedEnd, date));
    const rawInterest = inputs.interestBasis === 'actual/360'
      ? opening * (inputs.firstRate * fixedDays + inputs.secondRate * variableDays) / 100 / 360
      : opening * monthlyRate;
    const interest = Math.round((rawInterest + Number.EPSILON) * 100) / 100;
    previousDate = date;
    const due = opening + interest;
    const scheduledAmount = index < inputs.firstMonths ? inputs.firstPayment : inputs.secondPayment;
    const scheduled = Math.min(due, scheduledAmount);
    const savedExtra = savedOneOffs
      .filter((payment) => monthKey(monthDate(payment.month)) === monthKey(date))
      .reduce((sum, payment) => sum + payment.amount, 0);
    const possibleExtra = includeExtras
      ? savedExtra + (monthKey(date) >= extraStart ? inputs.monthlyExtra : 0) + (monthKey(date) === lumpMonth ? inputs.lumpSum : 0)
      : 0;
    const extra = Math.min(Math.max(due - scheduled, 0), possibleExtra);
    const paid = scheduled + extra;
    const principal = Math.max(paid - interest, 0);
    balance = Math.max(opening - principal, 0);
    rows.push({ date, opening, scheduled, extra, interest, principal, closing: balance });
    if (paid <= interest && index > contractualMonths) break;
  }
  return rows;
}

export function summariseByYear(rows: PaymentRow[]) {
  const years = new Map<number, PaymentRow[]>();
  rows.forEach((row) => {
    const year = row.date.getFullYear();
    years.set(year, [...(years.get(year) ?? []), row]);
  });
  return [...years.entries()].map(([year, entries]) => ({
    year,
    opening: entries[0].opening,
    scheduled: entries.reduce((sum, item) => sum + item.scheduled, 0),
    extra: entries.reduce((sum, item) => sum + item.extra, 0),
    interest: entries.reduce((sum, item) => sum + item.interest, 0),
    principal: entries.reduce((sum, item) => sum + item.principal, 0),
    closing: entries.at(-1)?.closing ?? 0,
  }));
}

export function payoffDate(rows: PaymentRow[]) {
  return rows.length ? rows.at(-1)!.date : new Date();
}

export function total(rows: PaymentRow[], field: keyof Pick<PaymentRow, 'scheduled' | 'extra' | 'interest'>) {
  return rows.reduce((sum, row) => sum + row[field], 0);
}
