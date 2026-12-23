import test from 'node:test'
import assert from 'node:assert/strict'
import {createProfile} from './profile.mjs'

const full = () => {
  const p = createProfile({baseCurrency: 'HKD', rates: {USD: 7.8}})
  p.addMember({id: 'm1', name: '本人', birthYear: 1990, role: 'self'})
  p.addMember({id: 'm2', name: '太太', birthYear: 1992, role: 'spouse'})
  p.setIncome({memberId: 'm1', amount: 40000, currency: 'HKD'})
  p.setIncome({memberId: 'm2', amount: 30000, currency: 'HKD'})
  p.addExpense({category: 'food', amount: 8000, currency: 'HKD', mode: 'monthly'})
  return p
}

test('addMember and duplicate rejection', () => {
  const p = createProfile()
  p.addMember({id: 'm1', name: '本人', birthYear: 1990})
  assert.throws(() => p.addMember({id: 'm1', name: 'another', birthYear: 1990}))
  assert.equal(p.getProfile().members.length, 1)
})

test('setIncome requires existing member; currency defaults to base with assumed flag', () => {
  const p = createProfile()
  p.addMember({id: 'm1', name: 'x', birthYear: 1990})
  assert.throws(() => p.setIncome({memberId: 'mX', amount: 1}))
  p.setIncome({memberId: 'm1', amount: 40000})
  const e = p.getProfile().entries[0]
  assert.equal(e.currency, 'HKD')
  assert.equal(e.currencyAssumed, true)
  assert.equal(e.category, 'salary')
  assert.equal(e.kind, 'income')
})

test('setIncome explicit currency is not assumed', () => {
  const p = full()
  assert.equal(p.getProfile().entries[0].currencyAssumed, false)
})

test('addExpense validates category and mode shapes', () => {
  const p = full()
  assert.throws(() => p.addExpense({category: 'salary', amount: 1, currency: 'HKD', mode: 'monthly'}))
  assert.throws(() => p.addExpense({category: 'travel', amount: 1, currency: 'HKD', mode: 'one_off'}))
  assert.throws(() => p.addExpense({category: 'tax', amount: 1, currency: 'HKD', mode: 'annual'}))
  p.addExpense({category: 'tax', amount: 12000, currency: 'HKD', mode: 'annual', month: 6})
  p.addExpense({category: 'travel', amount: 20000, currency: 'HKD', mode: 'one_off', date: {year: 2026, month: 8}, optional: true})
  const entries = p.getProfile().entries
  assert.equal(entries.at(-2).schedule.month, 6)
  assert.equal(entries.at(-1).optional, true)
})

test('addLoan validates via amortization', () => {
  const p = full()
  assert.throws(() => p.addLoan({start: {year: 2026, month: 1}, principal: 0, annualRatePercent: 4, years: 30}))
  p.addLoan({start: {year: 2026, month: 1}, principal: 3000000, annualRatePercent: 4, years: 30})
  assert.equal(p.getProfile().loans.length, 1)
})

test('addAsset stores currency', () => {
  const p = full()
  p.addAsset({name: 'savings', value: 50000, currency: 'USD'})
  assert.deepEqual(p.getProfile().assets, [{name: 'savings', value: 50000, currency: 'USD'}])
})

test('audit: empty profile missing members', () => {
  const p = createProfile()
  const a = p.audit()
  assert.equal(a.complete, false)
  assert.ok(a.missing.some(m => m.field === 'members'))
})

test('audit: flags assumed currency and other-category expenses', () => {
  const p = full()
  p.addExpense({category: 'other', amount: 10000, mode: 'monthly', approximate: true})
  const a = p.audit()
  assert.equal(a.complete, false)
  const fields = a.missing.map(m => m.field)
  assert.ok(fields.includes('currency_confirmation'))
  assert.ok(fields.includes('expense_category'))
  assert.ok(a.missing.every(m => typeof m.question === 'string' && m.question.length > 0))
})

test('audit: complete when everything explicit', () => {
  const a = full().audit()
  assert.equal(a.complete, true)
  assert.deepEqual(a.missing, [])
})

test('audit: member without income flagged with memberId', () => {
  const p = createProfile()
  p.addMember({id: 'm1', name: '本人', birthYear: 1990, role: 'self'})
  p.addMember({id: 'm2', name: '太太', birthYear: 1992, role: 'spouse'})
  p.setIncome({memberId: 'm1', amount: 40000, currency: 'HKD'})
  p.addExpense({category: 'food', amount: 100, currency: 'HKD', mode: 'monthly'})
  const a = p.audit()
  const inc = a.missing.find(m => m.field === 'income')
  assert.ok(inc)
  assert.equal(inc.memberId, 'm2')
})

test('setBaseCurrency and setRates', () => {
  const p = createProfile()
  p.setBaseCurrency('USD')
  p.setRates({HKD: 0.128})
  assert.equal(p.getProfile().baseCurrency, 'USD')
  assert.equal(p.money.toBase(1000, 'HKD'), 128)
  p.addMember({id: 'm1', name: 'x', birthYear: 1990})
  p.setIncome({memberId: 'm1', amount: 100})
  assert.equal(p.getProfile().entries[0].currency, 'USD')
  assert.equal(p.getProfile().entries[0].currencyAssumed, true)
})
