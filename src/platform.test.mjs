import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createPlatform} from './platform.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ns-platform-'))
const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} !~= ${b}`)
const scriptedProvider = (script) => ({chat: async () => script.shift()})

test('end to end: natural language onboarding fills profile and asks for missing data', async () => {
  const platform = createPlatform({sessionDir: tmp()})
  const provider = scriptedProvider([
    // turn 1: LLM asks for birth years before inventing any member data
    {content: '請提供你和太太嘅出生年份，等我可以幫你建檔。', toolCalls: []},
    // turn 2: LLM batches profile writes then audits
    {content: null, toolCalls: [
      {id: 't1', name: 'add_member', arguments: {name: '本人', birth_year: 1990, role: 'self'}},
      {id: 't2', name: 'add_member', arguments: {name: '太太', birth_year: 1992, role: 'spouse'}},
      {id: 't3', name: 'set_income', arguments: {member_id: 'm1', amount: 40000}},
      {id: 't4', name: 'set_income', arguments: {member_id: 'm2', amount: 30000}},
      {id: 't5', name: 'add_expense', arguments: {category: 'other', amount: 10000, mode: 'monthly', approximate: true}},
      {id: 't6', name: 'audit_profile', arguments: {}},
    ]},
    {content: '已記錄你哋嘅收入同支出。請確認所有金額係咪以HKD計算，同埋每個月一萬塊大概係邊類支出。', toolCalls: []},
  ])
  const first = await platform.onboard({provider, messages: [{role: 'user', content: '屋企有兩個人 我本人收入40,000 老婆收入30,000 每月支出大約10,000'}], sessionId: 'e2e-1'})
  assert.equal(first.stopReason, 'final')
  assert.equal(platform.profile.getProfile().members.length, 0) // nothing invented before birth years known
  const second = await platform.onboard({provider, messages: [...first.messages, {role: 'user', content: '我1990年出世，老婆1992年'}], sessionId: 'e2e-1'})
  assert.equal(second.stopReason, 'final')
  const p = platform.profile.getProfile()
  assert.deepEqual(p.members.map(m => [m.id, m.birthYear, m.role]), [['m1', 1990, 'self'], ['m2', 1992, 'spouse']])
  const salaries = p.entries.filter(e => e.category === 'salary')
  assert.deepEqual(salaries.map(e => e.amount).sort((a, b) => a - b), [30000, 40000])
  assert.ok(salaries.every(e => e.currency === 'HKD' && e.currencyAssumed === true))
  const other = p.entries.find(e => e.category === 'other')
  assert.equal(other.amount, 10000)
  assert.equal(other.approximate, true)
  const audit = platform.profile.audit()
  const fields = audit.missing.map(m => m.field)
  assert.ok(fields.includes('currency_confirmation'))
  assert.ok(fields.includes('expense_category'))
  assert.equal(audit.complete, false)
  const stored = platform.store.load('e2e-1')
  assert.equal(stored.filter(m => m.role === 'tool').length, 6)
  assert.equal(stored.filter(m => m.role === 'assistant').length, 3)
})

test('end to end: full family analysis with loan, tax and optional travel', () => {
  const platform = createPlatform({sessionDir: tmp(), rates: {USD: 7.8}})
  const p = platform.profile
  p.addMember({id: 'm1', name: '本人', birthYear: 1990, role: 'self'})
  p.addMember({id: 'm2', name: '太太', birthYear: 1992, role: 'spouse'})
  p.setIncome({memberId: 'm1', amount: 40000, currency: 'HKD'})
  p.setIncome({memberId: 'm2', amount: 30000, currency: 'HKD'})
  p.addExpense({category: 'food', amount: 8000, currency: 'HKD', mode: 'monthly'})
  p.addExpense({category: 'tax', amount: 12000, currency: 'HKD', mode: 'annual', month: 6})
  p.addExpense({category: 'travel', amount: 20000, currency: 'HKD', mode: 'one_off', date: {year: 2026, month: 8}, optional: true})
  p.addLoan({start: {year: 2026, month: 1}, principal: 3000000, annualRatePercent: 4, years: 30})
  p.addAsset({name: 'savings', value: 50000, currency: 'USD'})
  const r = platform.analyze({from: {year: 2026, month: 1}, to: {year: 2026, month: 12}})
  const payment = 14322.458864 // 3,000,000 HKD @ 4% 30y
  assert.equal(r.periods.length, 12)
  assert.ok(r.periods.every(x => x.income === 70000))
  near(r.periods[0].expense, 8000 + payment)
  near(r.periods[5].expense, 8000 + payment + 12000)
  near(r.periods[7].expense, 8000 + payment + 20000)
  near(r.periods[0].net, 70000 - 8000 - payment)
  near(r.periods[11].balance, 840000 - (96000 + 12000 + 20000 + payment * 12))
  assert.deepEqual(r.negativePeriods, [])
  near(r.savingsRate, (840000 - (96000 + 12000 + 20000 + payment * 12)) / 840000)
  near(r.networthSeries[0].assets, 390000) // 50,000 USD x 7.8
  near(r.networthSeries[0].liabilities, 3000000)
  near(r.networthSeries[0].net, -2610000)
  near(r.networthSeries[11].liabilities, 2951652.524119)
  near(r.networthSeries[11].net, 390000 - 2951652.524119)
  assert.equal(r.categoryBreakdown.food, 96000)
  assert.equal(r.categoryBreakdown.tax, 12000)
  assert.equal(r.categoryBreakdown.travel, 20000)
  near(r.categoryBreakdown.loan_payment, payment * 12)
  assert.equal(r.memberBreakdown.m1, 480000)
  assert.equal(r.memberBreakdown.m2, 360000)
  near(r.scenarios.delta, -20000)
  const r2 = platform.analyze({from: {year: 2026, month: 1}, to: {year: 2026, month: 12}, includeOptional: false})
  near(r2.periods[7].expense, 8000 + payment)
  near(r2.periods[11].balance - r.periods[11].balance, 20000)
})

test('cross-turn profile persistence: a resumed session rebuilds members and entries (bug cli-3 / adaptive scenario24)', async () => {
  const sessionDir = tmp()
  // Turn 1: record member m1 and salary e1 through the agent loop. The agent
  // loop persists the assistant tool calls to the session store.
  const first = createPlatform({sessionDir})
  let calls1 = 0
  const provider1 = {chat: async () => {
    calls1 += 1
    return calls1 === 1
      ? {content: null, toolCalls: [
          {id: 'a', name: 'add_member', arguments: {name: 'Alex', birth_year: 1990, role: 'self'}},
          {id: 'b', name: 'set_income', arguments: {member_id: 'm1', amount: 50000, currency: 'HKD'}},
        ]}
      : {content: '已記錄：成員 m1 同每月收入 e1。', toolCalls: []}
  }}
  const r1 = await first.onboard({provider: provider1, messages: [{role: 'user', content: 'Alex 1990 年出世，每月人工 50000 港元。'}], sessionId: 'persist-1'})

  // Turn 2: a brand-new platform for the same session must rebuild m1/e1 from
  // the stored tool calls instead of starting from an empty profile. This is
  // the binding observable requirement: turn-2 get_profile returns m1/e1.
  const second = createPlatform({sessionDir})
  let calls2 = 0
  const provider2 = {chat: async () => {
    calls2 += 1
    return calls2 === 1
      ? {content: null, toolCalls: [{id: 'c', name: 'get_profile', arguments: {}}]}
      : {content: '已有成員 m1（Alex）同收入 e1。', toolCalls: []}
  }}
  const history = [...r1.messages, {role: 'user', content: '而家個 profile 有咩成員同收入？'}]
  await second.onboard({provider: provider2, messages: history, sessionId: 'persist-1'})

  const p = second.profile.getProfile()
  assert.deepEqual(p.members.map(m => [m.id, m.name, m.birthYear, m.role]), [['m1', 'Alex', 1990, 'self']])
  const salary = p.entries.find(e => e.kind === 'income')
  assert.ok(salary, 'income entry e1 must survive the session rebuild')
  assert.equal(salary.amount, 50000)
  assert.equal(salary.currency, 'HKD')
  assert.equal(salary.memberId, 'm1')
  assert.equal(salary.currencyAssumed, false)
})
