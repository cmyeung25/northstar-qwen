import test from 'node:test'
import assert from 'node:assert/strict'
import {loanPayment, loanBalanceAt, netWorth, netWorthSeries} from './networth.mjs'
import {createMoney} from './money.mjs'

test('loanPayment standard amortization anchor', () => {
  // 3,000,000 HKD @ 4% p.a. over 30 years
  assert.ok(Math.abs(loanPayment(3000000, 4, 30) - 14322.458864) < 0.01)
})

test('loanPayment zero rate splits principal by month count', () => {
  assert.equal(loanPayment(120000, 0, 10), 1000)
})

test('loanPayment validates input', () => {
  assert.throws(() => loanPayment(0, 4, 30))
  assert.throws(() => loanPayment(-1, 4, 30))
  assert.throws(() => loanPayment(100, -0.1, 30))
  assert.throws(() => loanPayment(100, 4, 0))
  assert.throws(() => loanPayment(100, 4, 2.5))
})

test('loanBalanceAt endpoints and monotonic decrease', () => {
  const loan = {principal: 3000000, annualRatePercent: 4, years: 30}
  assert.equal(loanBalanceAt(loan, 0), 3000000)
  assert.ok(Math.abs(loanBalanceAt(loan, 11) - 2951652.524119) < 0.01)
  assert.ok(Math.abs(loanBalanceAt(loan, 360)) < 0.01)
  let prev = Infinity
  for (let m = 0; m <= 12; m++) {
    const b = loanBalanceAt(loan, m)
    assert.ok(b < prev)
    prev = b
  }
  assert.throws(() => loanBalanceAt(loan, 361))
  assert.throws(() => loanBalanceAt(loan, -1))
})

test('loanBalanceAt zero rate', () => {
  // 120,000 over 10 years at 0% -> 1,000/month; after 6 payments
  assert.equal(loanBalanceAt({principal: 120000, annualRatePercent: 0, years: 10}, 6), 114000)
})

test('netWorth converts to base currency', () => {
  const money = createMoney({baseCurrency: 'HKD', rates: {USD: 7.8}})
  const r = netWorth({
    assets: [{name: 'savings', value: 50000, currency: 'USD'}],
    liabilities: [{name: 'loan', value: 3000000, currency: 'HKD'}],
    money,
  })
  assert.equal(r.assets, 390000)
  assert.equal(r.liabilities, 3000000)
  assert.equal(r.net, -2610000)
})

test('netWorth rejects negative values', () => {
  const money = createMoney()
  assert.throws(() => netWorth({assets: [{name: 'x', value: -1, currency: 'HKD'}], liabilities: [], money}))
})

test('netWorthSeries loan start offset', () => {
  const money = createMoney()
  const series = netWorthSeries({
    assets: [],
    loans: [{name: 'home', start: {year: 2026, month: 2}, principal: 120000, annualRatePercent: 0, years: 10}],
    start: {year: 2026, month: 1},
    months: 3,
    money,
  })
  assert.deepEqual(
    series.map(s => [s.year, s.month, s.assets, s.liabilities, s.net]),
    [
      [2026, 1, 0, 0, 0], // loan not started yet
      [2026, 2, 0, 120000, -120000],
      [2026, 3, 0, 119000, -119000],
    ]
  )
})

test('netWorthSeries year rollover', () => {
  const money = createMoney()
  const series = netWorthSeries({assets: [], loans: [], start: {year: 2026, month: 11}, months: 3, money})
  assert.deepEqual(
    series.map(s => [s.year, s.month]),
    [[2026, 11], [2026, 12], [2027, 1]]
  )
})

test('netWorthSeries validates months', () => {
  const money = createMoney()
  assert.throws(() => netWorthSeries({assets: [], loans: [], start: {year: 2026, month: 1}, months: 0, money}))
})
