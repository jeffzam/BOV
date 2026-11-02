import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSchedule, monthString, summariseByYear, total, type LoanInputs } from '../lib/finance.ts';

const zeroRateLoan: LoanInputs = {
  principal: 1200,
  firstRate: 0,
  secondRate: 0,
  firstPayment: 100,
  firstMonths: 6,
  secondPayment: 100,
  secondMonths: 6,
  startMonth: '2026-01',
  monthlyExtra: 0,
  extraStartMonth: '2026-01',
  lumpSum: 0,
  lumpSumMonth: '2026-01',
};

test('contractual schedule pays the principal off at the end of term', () => {
  const schedule = buildSchedule(zeroRateLoan, false);
  assert.equal(schedule.length, 12);
  assert.equal(schedule.at(-1)?.closing, 0);
  assert.equal(total(schedule, 'interest'), 0);
});

test('monthly extras shorten the payoff without overpaying', () => {
  const schedule = buildSchedule({ ...zeroRateLoan, monthlyExtra: 100 }, true);
  assert.equal(schedule.length, 6);
  assert.equal(schedule.at(-1)?.closing, 0);
  assert.equal(total(schedule, 'extra'), 600);
});

test('actual/360 uses calendar days, including leap days, and carries balances across stages', () => {
  const loan = { ...zeroRateLoan, principal: 12000, firstRate: 3.6, secondRate: 7.2, firstPayment: 1000, secondPayment: 1000, firstMonths: 1, drawdownDate: '2024-01-31', firstPaymentDate: '2024-02-29', interestBasis: 'actual/360' as const };
  const rows = buildSchedule(loan, false);
  assert.equal(rows[0].interest, 34.8);
  assert.equal(rows[0].closing, 11034.8);
  assert.equal(rows[1].opening, rows[0].closing);
  assert.equal(rows[1].interest, 64);
  assert.equal(rows[1].date.getDate(), 29);
});

test('basic payments never introduce a balloon payment or extra principal', () => {
  const rows = buildSchedule({ ...zeroRateLoan, principal: 2000, firstMonths: 1, secondMonths: 1 }, false);
  assert.equal(rows.length, 20);
  assert.ok(rows.every(row => row.scheduled === 100 && row.extra === 0));
});

test('month-end repayments follow each calendar month and reconcile with yearly totals', () => {
  const rows = buildSchedule({ ...zeroRateLoan, principal: 12000, firstRate: 3.6, firstPayment: 1000, drawdownDate: '2024-01-31', firstPaymentDate: '2024-02-29', interestBasis: 'actual/360', paymentTiming: 'month-end' }, false);
  assert.deepEqual(rows.slice(0, 4).map(row => row.date.getDate()), [29, 31, 30, 31]);
  assert.equal(rows[0].interest, 34.8);
  assert.equal(rows[1].interest, 34.21);
  for (const year of summariseByYear(rows)) {
    const months = rows.filter(row => row.date.getFullYear() === year.year);
    assert.equal(year.opening, months[0].opening);
    assert.equal(year.closing, months.at(-1)?.closing);
    assert.equal(year.scheduled, total(months, 'scheduled'));
    assert.equal(year.interest, total(months, 'interest'));
    assert.equal(year.extra, 0);
  }
});

test('the first payment covers the actual drawdown-to-repayment interval', () => {
  const rows = buildSchedule({ ...zeroRateLoan, principal: 72000, firstRate: 3.6, firstPayment: 1000, drawdownDate: '2026-01-19', firstPaymentDate: '2026-02-28', interestBasis: 'actual/360' }, false);
  assert.equal(rows[0].interest, 288);
  assert.equal(rows[0].principal, 712);
  assert.equal(rows[0].closing, 71288);
});

test('saved one-off payments are applied in their selected month', () => {
  const schedule = buildSchedule(zeroRateLoan, true, [{ id: 'one', amount: 200, month: '2026-03', savedAt: '2026-03-01T00:00:00.000Z' }]);
  const march = schedule.find((row) => monthString(row.date) === '2026-03');
  assert.equal(march?.extra, 200);
  assert.equal(schedule.length, 10);
});

test('yearly summary reconciles principal and closing balance', () => {
  const schedule = buildSchedule(zeroRateLoan, false);
  const [year] = summariseByYear(schedule);
  assert.equal(year.opening - year.principal, year.closing);
  assert.equal(year.scheduled, 1200);
});
