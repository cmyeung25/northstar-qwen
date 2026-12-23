import assert from 'node:assert/strict'
import {projectCashflow} from '../../../../src/projection.mjs'

const input = {
  events: [
    {year: 2026, month: 1, kind: 'income', amount: 70000},
    {year: 2026, month: 1, kind: 'expense', amount: 22400},
    {year: 2026, month: 2, kind: 'income', amount: 70000},
    {year: 2026, month: 2, kind: 'expense', amount: 22400},
    {year: 2026, month: 2, kind: 'expense', amount: 20000, optional: true},
  ],
  from: {year: 2026, month: 1},
  to: {year: 2026, month: 2},
}

// 預設起始結餘為零，計入二月的可選支出。
const plan = projectCashflow(input)
assert.deepEqual(plan.periods, [
  {year: 2026, month: 1, income: 70000, expense: 22400, net: 47600, balance: 47600},
  {year: 2026, month: 2, income: 70000, expense: 42400, net: 27600, balance: 75200},
])
assert.deepEqual(plan.annual, [
  {year: 2026, income: 140000, expense: 64800, net: 75200, endingBalance: 75200},
])
assert.deepEqual(plan.negativePeriods, [])

// 排除可選支出後，二月結餘多 20,000。
const essential = projectCashflow({...input, includeOptional: false})
assert.equal(essential.periods[1].expense, 22400)
assert.equal(essential.periods[1].balance, 95200)
console.log({withOptional: plan.periods[1].balance, withoutOptional: essential.periods[1].balance})
