import test from 'node:test'
import assert from 'node:assert/strict'
import {projectCashflow} from './projection.mjs'

const ev = (year, month, kind, amount, extra = {}) => ({year, month, kind, amount, category: 'x', memberId: null, entryId: 'e1', optional: false, approximate: false, oneOff: false, ...extra})
const range = {from: {year: 2026, month: 1}, to: {year: 2026, month: 3}}

test('monthly periods with income, expense, net and running balance', () => {
  const events = [
    ev(2026, 1, 'income', 70000), ev(2026, 1, 'expense', 22400),
    ev(2026, 2, 'income', 70000), ev(2026, 2, 'expense', 22400), ev(2026, 2, 'expense', 20000, {optional: true}),
    ev(2026, 3, 'expense', 5000),
  ]
  const p = projectCashflow({events, ...range, initialBalance: 1000})
  assert.equal(p.periods.length, 3)
  assert.deepEqual(
    p.periods.map(x => [x.year, x.month, x.income, x.expense, x.net, x.balance]),
    [
      [2026, 1, 70000, 22400, 47600, 48600],
      [2026, 2, 70000, 42400, 27600, 76200],
      [2026, 3, 0, 5000, -5000, 71200],
    ]
  )
})

test('includeOptional false excludes optional events', () => {
  const events = [
    ev(2026, 1, 'income', 70000), ev(2026, 1, 'expense', 22400),
    ev(2026, 2, 'income', 70000), ev(2026, 2, 'expense', 22400), ev(2026, 2, 'expense', 20000, {optional: true}),
  ]
  const p = projectCashflow({events, from: {year: 2026, month: 1}, to: {year: 2026, month: 2}, includeOptional: false})
  assert.equal(p.periods[1].expense, 22400)
  assert.equal(p.periods[1].balance, 95200)
})

test('annual aggregation', () => {
  const events = [ev(2026, 1, 'income', 70000), ev(2026, 1, 'expense', 22400), ev(2026, 2, 'expense', 5000)]
  const p = projectCashflow({events, from: {year: 2026, month: 1}, to: {year: 2026, month: 2}})
  assert.equal(p.annual.length, 1)
  assert.deepEqual(
    {income: p.annual[0].income, expense: p.annual[0].expense, net: p.annual[0].net, endingBalance: p.annual[0].endingBalance},
    {income: 70000, expense: 27400, net: 42600, endingBalance: 42600}
  )
})

test('negativePeriods detected', () => {
  const events = [ev(2026, 1, 'expense', 2000)]
  const p = projectCashflow({events, from: {year: 2026, month: 1}, to: {year: 2026, month: 2}, initialBalance: -1000})
  assert.deepEqual(p.negativePeriods, [
    {year: 2026, month: 1, balance: -3000},
    {year: 2026, month: 2, balance: -3000},
  ])
})

test('empty events give zero periods at initial balance', () => {
  const p = projectCashflow({events: [], ...range, initialBalance: 500})
  assert.deepEqual(
    p.periods.map(x => [x.income, x.expense, x.net, x.balance]),
    [[0, 0, 0, 500], [0, 0, 0, 500], [0, 0, 0, 500]]
  )
})

test('invalid range throws', () => {
  assert.throws(() => projectCashflow({events: [], from: {year: 2026, month: 3}, to: {year: 2026, month: 1}}))
})
