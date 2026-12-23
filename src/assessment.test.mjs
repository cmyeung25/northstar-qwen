import test from 'node:test'
import assert from 'node:assert/strict'
import {savingsRate, categoryBreakdown, memberBreakdown, upcomingOneoffs, scenarioComparison} from './assessment.mjs'

const ev = (year, month, kind, category, amount, memberId = null, extra = {}) => ({year, month, kind, category, amount, memberId, entryId: 'e1', optional: false, approximate: false, oneOff: false, ...extra})

test('savingsRate ratio and zero-income guard', () => {
  const projection = {periods: [{income: 1000, expense: 800}, {income: 1000, expense: 0}]}
  assert.equal(savingsRate(projection), 0.6)
  assert.equal(savingsRate({periods: [{income: 0, expense: 5}]}), null)
})

test('categoryBreakdown sums expenses only', () => {
  const events = [
    ev(2026, 1, 'expense', 'food', 100),
    ev(2026, 1, 'expense', 'food', 100),
    ev(2026, 1, 'expense', 'travel', 50),
    ev(2026, 1, 'income', 'salary', 1000),
  ]
  assert.deepEqual(categoryBreakdown(events), {food: 200, travel: 50})
})

test('memberBreakdown nets income minus expense per member', () => {
  const events = [
    ev(2026, 1, 'income', 'salary', 100, 'm1'),
    ev(2026, 1, 'expense', 'food', 30, 'm1'),
    ev(2026, 1, 'expense', 'food', 20),
  ]
  assert.deepEqual(memberBreakdown(events), {m1: 70, household: -20})
})

test('upcomingOneoffs window and filters', () => {
  const events = [
    ev(2026, 8, 'expense', 'travel', 20000, null, {oneOff: true}),
    ev(2026, 9, 'expense', 'travel', 5000, null, {oneOff: true}),
    ev(2026, 8, 'expense', 'food', 100), // recurring, excluded
    ev(2026, 8, 'income', 'salary', 1000, null, {oneOff: true}), // income, excluded
  ]
  const r = upcomingOneoffs(events, {fromYear: 2026, fromMonth: 7, horizonMonths: 2})
  assert.deepEqual(r.map(e => [e.year, e.month, e.amount]), [[2026, 8, 20000]])
  const r2 = upcomingOneoffs(events, {fromYear: 2026, fromMonth: 8, horizonMonths: 2})
  assert.deepEqual(r2.map(e => [e.year, e.month, e.amount]), [[2026, 8, 20000], [2026, 9, 5000]])
})

test('scenarioComparison delta equals optional impact', () => {
  const events = []
  for (let m = 1; m <= 12; m++) {
    events.push(ev(2026, m, 'income', 'salary', 70000), ev(2026, m, 'expense', 'food', 8000))
  }
  events.push(ev(2026, 8, 'expense', 'travel', 20000, null, {optional: true, oneOff: true}))
  const r = scenarioComparison({events, from: {year: 2026, month: 1}, to: {year: 2026, month: 12}})
  assert.equal(r.delta, -20000)
  assert.equal(r.withOptional.endingBalance, r.withoutOptional.endingBalance - 20000)
  assert.equal(r.withoutOptional.endingBalance, 840000 - 96000)
})
