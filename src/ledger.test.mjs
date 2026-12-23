import test from 'node:test'
import assert from 'node:assert/strict'
import {createLedger, INCOME_CATEGORIES, EXPENSE_CATEGORIES} from './ledger.mjs'

test('category lists cover owner taxonomy', () => {
  assert.ok(INCOME_CATEGORIES.includes('salary'))
  assert.ok(INCOME_CATEGORIES.includes('non_salary_income'))
  for (const c of ['food', 'transport', 'travel', 'education', 'loan_payment', 'regular_investment', 'housing', 'insurance', 'tax', 'other']) {
    assert.ok(EXPENSE_CATEGORIES.includes(c), 'missing expense category ' + c)
  }
})

test('addEntry stores with deterministic ids and defaults', () => {
  const l = createLedger()
  const e = l.addEntry({kind: 'income', category: 'salary', amount: 40000, currency: 'HKD', memberId: 'm1', mode: 'recurring', schedule: {frequency: 'monthly'}})
  assert.equal(e.id, 'e1')
  assert.equal(e.optional, false)
  assert.equal(e.approximate, false)
  assert.equal(e.note, '')
  const e2 = l.addEntry({kind: 'expense', category: 'other', amount: 10000, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'monthly'}, approximate: true, note: '大約10000'})
  assert.equal(e2.id, 'e2')
  assert.equal(e2.approximate, true)
  assert.equal(e2.note, '大約10000')
})

test('rejects kind/category mismatch', () => {
  const l = createLedger()
  assert.throws(() => l.addEntry({kind: 'expense', category: 'salary', amount: 1, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'monthly'}}))
  assert.throws(() => l.addEntry({kind: 'income', category: 'food', amount: 1, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'monthly'}}))
})

test('rejects bad amount, currency or category', () => {
  const l = createLedger()
  const base = {kind: 'expense', category: 'food', currency: 'HKD', mode: 'recurring', schedule: {frequency: 'monthly'}}
  assert.throws(() => l.addEntry({...base, amount: 0}))
  assert.throws(() => l.addEntry({...base, amount: -5}))
  assert.throws(() => l.addEntry({...base, amount: NaN}))
  assert.throws(() => l.addEntry({...base, amount: 1, currency: ''}))
  assert.throws(() => l.addEntry({...base, amount: 1, category: 'nope'}))
})

test('one_off requires date with year and month', () => {
  const l = createLedger()
  assert.throws(() => l.addEntry({kind: 'expense', category: 'travel', amount: 1, currency: 'HKD', mode: 'one_off'}))
  assert.throws(() => l.addEntry({kind: 'expense', category: 'travel', amount: 1, currency: 'HKD', mode: 'one_off', date: {year: 2026}}))
  assert.throws(() => l.addEntry({kind: 'expense', category: 'travel', amount: 1, currency: 'HKD', mode: 'one_off', date: {year: 2026, month: 13}}))
  const e = l.addEntry({kind: 'expense', category: 'travel', amount: 1, currency: 'HKD', mode: 'one_off', date: {year: 2026, month: 8}})
  assert.equal(e.date.month, 8)
})

test('recurring requires valid schedule', () => {
  const l = createLedger()
  assert.throws(() => l.addEntry({kind: 'expense', category: 'food', amount: 1, currency: 'HKD', mode: 'recurring'}))
  assert.throws(() => l.addEntry({kind: 'expense', category: 'food', amount: 1, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'annual'}}))
  assert.throws(() => l.addEntry({kind: 'expense', category: 'food', amount: 1, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'weekly'}}))
  const e = l.addEntry({kind: 'expense', category: 'tax', amount: 1, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'annual', month: 6}})
  assert.equal(e.schedule.month, 6)
})

test('mode must be one_off or recurring', () => {
  const l = createLedger()
  assert.throws(() => l.addEntry({kind: 'expense', category: 'food', amount: 1, currency: 'HKD', mode: 'daily'}))
})

test('listEntries filters and removeEntry works', () => {
  const l = createLedger()
  l.addEntry({kind: 'income', category: 'salary', amount: 40000, currency: 'HKD', memberId: 'm1', mode: 'recurring', schedule: {frequency: 'monthly'}})
  l.addEntry({kind: 'income', category: 'salary', amount: 30000, currency: 'HKD', memberId: 'm2', mode: 'recurring', schedule: {frequency: 'monthly'}})
  l.addEntry({kind: 'expense', category: 'food', amount: 8000, currency: 'HKD', mode: 'recurring', schedule: {frequency: 'monthly'}})
  assert.equal(l.listEntries({memberId: 'm1'}).length, 1)
  assert.equal(l.listEntries({category: 'salary'}).length, 2)
  assert.equal(l.listEntries({kind: 'expense'}).length, 1)
  assert.equal(l.entries().length, 3)
  assert.equal(l.removeEntry('e3'), true)
  assert.equal(l.removeEntry('e3'), false)
  assert.equal(l.entries().length, 2)
})
