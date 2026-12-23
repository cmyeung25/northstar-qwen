import test from 'node:test'
import assert from 'node:assert/strict'
import {expandSchedule} from './schedule.mjs'
import {createMember} from './members.mjs'
import {createMoney} from './money.mjs'
import {createLedger} from './ledger.mjs'

const members = [
  createMember({id: 'm1', name: '本人', birthYear: 1990}),
  createMember({id: 'm2', name: '太太', birthYear: 1992}),
  createMember({id: 'm3', name: 'BB', birthYear: 2023}),
  createMember({id: 'm4', name: '爸爸', birthYear: 1961}),
]
const money = createMoney({baseCurrency: 'HKD', rates: {USD: 7.8}})
const year = {from: {year: 2026, month: 1}, to: {year: 2026, month: 12}}

function buildLedger() {
  const l = createLedger()
  l.addEntry({kind: 'income', category: 'salary', amount: 40000, currency: 'HKD', memberId: 'm1', mode: 'recurring', schedule: {frequency: 'monthly'}})
  l.addEntry({kind: 'income', category: 'salary', amount: 30000, currency: 'HKD', memberId: 'm2', mode: 'recurring', schedule: {frequency: 'monthly'}})
  l.addEntry({kind: 'income', category: 'salary', amount: 50000, currency: 'HKD', memberId: 'm4', mode: 'recurring', schedule: {frequency: 'monthly'}})
  l.addEntry({kind: 'expense', category: 'education', amount: 3000, currency: 'HKD', memberId: 'm3', mode: 'recurring', schedule: {frequency: 'monthly'}})
  l.addEntry({kind: 'expense', category: 'tax', amount: 12000, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'annual', month: 6}})
  l.addEntry({kind: 'expense', category: 'travel', amount: 20000, currency: 'HKD', mode: 'one_off', date: {year: 2026, month: 8}, optional: true})
  l.addEntry({kind: 'expense', category: 'food', amount: 8000, currency: 'USD', mode: 'recurring', schedule: {frequency: 'monthly'}})
  l.addEntry({kind: 'expense', category: 'regular_investment', amount: 5000, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'annual', month: 3}})
  return l
}

test('expands all entries into sorted dated events', () => {
  const events = expandSchedule({members, ledger: buildLedger(), money, ...year})
  assert.equal(events.length, 51) // 12+12+0+12+1+1+12+1
  for (let i = 1; i < events.length; i++) {
    const a = events[i - 1]
    const b = events[i]
    assert.ok(a.year * 12 + a.month <= b.year * 12 + b.month, 'events must be sorted')
  }
})

test('salary events gated by retirement age', () => {
  const events = expandSchedule({members, ledger: buildLedger(), money, ...year})
  assert.equal(events.filter(e => e.memberId === 'm1').length, 12)
  assert.equal(events.filter(e => e.memberId === 'm4').length, 0) // age 65 in 2026
  const e1 = events.find(e => e.entryId === 'e1')
  assert.deepEqual(
    {kind: e1.kind, category: e1.category, memberId: e1.memberId, amount: e1.amount},
    {kind: 'income', category: 'salary', memberId: 'm1', amount: 40000}
  )
})

test('education gated by member age 3..17', () => {
  const events = expandSchedule({members, ledger: buildLedger(), money, ...year})
  assert.equal(events.filter(e => e.category === 'education').length, 12)
})

test('education stops when member too young', () => {
  const withBaby = [...members, createMember({id: 'm5', name: 'BB2', birthYear: 2025})]
  const l = createLedger()
  l.addEntry({kind: 'expense', category: 'education', amount: 3000, currency: 'HKD', memberId: 'm5', mode: 'recurring', schedule: {frequency: 'monthly'}})
  const events = expandSchedule({members: withBaby, ledger: l, money, ...year})
  assert.equal(events.length, 0)
})

test('annual and one_off events land in correct months', () => {
  const events = expandSchedule({members, ledger: buildLedger(), money, ...year})
  const tax = events.filter(e => e.category === 'tax')
  assert.equal(tax.length, 1)
  assert.equal(tax[0].month, 6)
  assert.equal(tax[0].amount, 12000)
  const travel = events.filter(e => e.category === 'travel')
  assert.equal(travel.length, 1)
  assert.equal(travel[0].month, 8)
  assert.equal(travel[0].optional, true)
  assert.equal(travel[0].oneOff, true)
  const inv = events.filter(e => e.category === 'regular_investment')
  assert.equal(inv.length, 1)
  assert.equal(inv[0].month, 3)
})

test('amounts converted to base currency', () => {
  const events = expandSchedule({members, ledger: buildLedger(), money, ...year})
  const food = events.filter(e => e.category === 'food')
  assert.equal(food.length, 12)
  assert.ok(food.every(e => e.amount === 62400)) // 8000 USD x 7.8
})

test('unassigned member is null and recurring events are not oneOff', () => {
  const events = expandSchedule({members, ledger: buildLedger(), money, ...year})
  const food = events.find(e => e.category === 'food')
  assert.equal(food.memberId, null)
  assert.equal(food.oneOff, false)
})

test('invalid range or month throws', () => {
  assert.throws(() => expandSchedule({members, ledger: buildLedger(), money, from: {year: 2026, month: 5}, to: {year: 2026, month: 1}}))
  assert.throws(() => expandSchedule({members, ledger: buildLedger(), money, from: {year: 2026, month: 13}, to: {year: 2026, month: 12}}))
})

test('salary for unknown member throws', () => {
  const l = createLedger()
  l.addEntry({kind: 'income', category: 'salary', amount: 1, currency: 'HKD', memberId: 'mX', mode: 'recurring', schedule: {frequency: 'monthly'}})
  assert.throws(() => expandSchedule({members, ledger: l, money, ...year}))
})
