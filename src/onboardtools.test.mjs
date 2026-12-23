import test from 'node:test'
import assert from 'node:assert/strict'
import {registerOnboardTools} from './onboardtools.mjs'
import {createToolRegistry} from './toolregistry.mjs'
import {createProfile} from './profile.mjs'

function setup() {
  const profile = createProfile({baseCurrency: 'HKD', rates: {USD: 7.8}})
  const registry = createToolRegistry()
  registerOnboardTools({registry, profile})
  return {profile, registry}
}

test('registers all eight tools in order with schemas', () => {
  const {registry} = setup()
  const names = registry.list().map(t => t.name)
  assert.deepEqual(names, ['add_member', 'set_income', 'add_expense', 'add_loan', 'add_asset', 'set_base_currency', 'get_profile', 'audit_profile'])
  for (const t of registry.list()) {
    assert.ok(typeof t.description === 'string' && t.description.length > 0, t.name)
    assert.ok(t.parameters && typeof t.parameters === 'object', t.name)
  }
  const addMember = registry.list().find(t => t.name === 'add_member')
  assert.ok(addMember.parameters.required.includes('name'))
  assert.ok(addMember.parameters.required.includes('birth_year'))
})

test('add_member generates deterministic ids and writes profile', () => {
  const {profile, registry} = setup()
  const r1 = registry.dispatch({name: 'add_member', arguments: {name: '本人', birth_year: 1990, role: 'self'}})
  const r2 = registry.dispatch({name: 'add_member', arguments: {name: '太太', birth_year: 1992, role: 'spouse'}})
  assert.equal(r1.id, 'm1')
  assert.equal(r2.id, 'm2')
  assert.equal(profile.getProfile().members.length, 2)
})

test('set_income defaults to base currency and rejects unknown member', () => {
  const {profile, registry} = setup()
  registry.dispatch({name: 'add_member', arguments: {name: '本人', birth_year: 1990, role: 'self'}})
  const r = registry.dispatch({name: 'set_income', arguments: {member_id: 'm1', amount: 40000}})
  assert.ok(r.entry_id)
  const e = profile.getProfile().entries[0]
  assert.equal(e.currency, 'HKD')
  assert.equal(e.currencyAssumed, true)
  assert.equal(e.amount, 40000)
  assert.throws(() => registry.dispatch({name: 'set_income', arguments: {member_id: 'mX', amount: 1}}))
})

test('add_expense monthly, one_off and other-category audit flag', () => {
  const {profile, registry} = setup()
  registry.dispatch({name: 'add_member', arguments: {name: '本人', birth_year: 1990, role: 'self'}})
  registry.dispatch({name: 'set_income', arguments: {member_id: 'm1', amount: 40000, currency: 'HKD'}})
  registry.dispatch({name: 'add_expense', arguments: {category: 'other', amount: 10000, mode: 'monthly', approximate: true}})
  registry.dispatch({name: 'add_expense', arguments: {category: 'travel', amount: 20000, mode: 'one_off', date: {year: 2026, month: 8}, optional: true}})
  const a = registry.dispatch({name: 'audit_profile', arguments: {}})
  const fields = a.missing.map(m => m.field)
  assert.ok(fields.includes('expense_category'))
  assert.equal(a.complete, false)
  const travel = profile.getProfile().entries.find(e => e.category === 'travel')
  assert.equal(travel.optional, true)
})

test('add_loan and add_asset', () => {
  const {profile, registry} = setup()
  registry.dispatch({name: 'add_loan', arguments: {start: {year: 2026, month: 1}, principal: 3000000, annualRatePercent: 4, years: 30}})
  registry.dispatch({name: 'add_asset', arguments: {name: 'savings', value: 50000, currency: 'USD'}})
  assert.equal(profile.getProfile().loans.length, 1)
  assert.equal(profile.getProfile().assets.length, 1)
})

test('set_base_currency and get_profile', () => {
  const {profile, registry} = setup()
  registry.dispatch({name: 'set_base_currency', arguments: {code: 'USD'}})
  assert.equal(profile.getProfile().baseCurrency, 'USD')
  const gp = registry.dispatch({name: 'get_profile', arguments: {}})
  assert.ok(Array.isArray(gp.members))
  assert.ok(Array.isArray(gp.entries))
})

test('required arguments enforced', () => {
  const {registry} = setup()
  assert.throws(() => registry.dispatch({name: 'add_member', arguments: {name: 'x'}}), /Missing argument/)
  assert.throws(() => registry.dispatch({name: 'add_expense', arguments: {amount: 1}}), /Missing argument/)
})
