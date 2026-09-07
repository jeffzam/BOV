import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSchedule, monthString, summariseByYear, total, type LoanInputs } from '../lib/finance.ts';

const zeroRateLoan: LoanInputs = {
  principal: 1200,
  firstRate: 0,
  secondRate: 0,
  secondStageBalance: 600,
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

test('the configured second-stage balance is honoured', () => {
  const loan = { ...zeroRateLoan, principal: 1000, firstRate: 12, firstMonths: 2, secondStageBalance: 825, secondMonths: 8 };
  const schedule = buildSchedule(loan, false);
  assert.equal(Number(schedule[1].closing.toFixed(2)), 825);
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
