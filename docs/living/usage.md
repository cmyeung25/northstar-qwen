<!-- northstar-living-v1 -->
# 使用指南

自動維護。人手規格請放在 docs/reference/。

## northstar-core-s1 / members

已執行驗證 · src/members.test.mjs · c4780fecc4e2 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {createMember, ageAt, isSalaryActive, isEducationActive} from './src/members.mjs'

test('createMember valid with default role', () => {
  const m = createMember({id: 'm1', name: '本人', birthYear: 1990})
  assert.equal(m.id, 'm1')
  assert.equal(m.name, '本人')
  assert.equal(m.birthYear, 1990)
  assert.equal(m.role, 'other')
})
```

已驗收行為

- createMember validates {id (slug pattern ^\[a-z\]\[a-z0-9-\]{0,49}$), name (non-blank string), birthYear (integer 1900-2200), role (default 'other', one of self/spouse/child/dependent/other)} and returns the member object.
- ageAt(member, year) returns year minus birthYear; non-integer year throws.
- isSalaryActive(member, year, config) is true while member age is below retirementAge (default 65, configurable positive integer).
- isEducationActive(member, year, config) is true for ages from educationStartAge (default 3) up to educationEndAge-1 (default 18); invalid config (start  = end) throws.

入口 `src/members.mjs`

## northstar-core-s10 / assessment

已執行驗證 · src/assessment.test.mjs · 706f55233041 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {savingsRate, categoryBreakdown, memberBreakdown, upcomingOneoffs, scenarioComparison} from './src/assessment.mjs'

const ev = (year, month, kind, category, amount, memberId = null, extra = {}) => ({year, month, kind, category, amount, memberId, entryId: 'e1', optional: false, approximate: false, oneOff: false, ...extra})

test('savingsRate ratio and zero-income guard', () => {
  const projection = {periods: [{income: 1000, expense: 800}, {income: 1000, expense: 0}]}
  assert.equal(savingsRate(projection), 0.6)
  assert.equal(savingsRate({periods: [{income: 0, expense: 5}]}), null)
})
```

已驗收行為

- savingsRate(projection) returns (totalIncome - totalExpense) / totalIncome over projection.periods, or null when total income is 0.
- categoryBreakdown(events) sums expense amounts by category; memberBreakdown(events) nets income minus expense per memberId with unassigned events under 'household'.
- upcomingOneoffs(events, {fromYear, fromMonth, horizonMonths}) returns one-off expense events inside \[from, from + horizonMonths) sorted by date.
- scenarioComparison({events, from, to}) uses projectCashflow and returns {withOptional: {endingBalance}, withoutOptional: {endingBalance}, delta} where delta = withOptional - withoutOptional.

入口 `src/assessment.mjs`

## northstar-core-s11 / profile

已執行驗證 · src/profile.test.mjs · 70725a486ab6 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {createProfile} from './src/profile.mjs'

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
```

已驗收行為

- createProfile({baseCurrency='HKD', rates={}, config?}) wraps members, ledger and money (exposed as .money) and provides addMember (unique ids), setIncome (existing member only, currency defaults to base currency with currencyAssumed flag), addExpense (expense categories only; mode monthly/annual/one_off maps to ledger shapes), addLoan (validated through loanPayment), addAsset, setBaseCurrency, setRates, getProfile.
- audit() returns {complete, missing} flagging: no members; self/spouse members without salary income (with memberId); no expense entries; entries with currencyAssumed (field currency_confirmation); entries with category 'other' (field expense_category). Every missing item carries a non-empty Traditional Chinese question string.

入口 `src/profile.mjs`

## northstar-core-s12 / agentloop

已執行驗證 · src/agentloop.test.mjs · fbc8bccad460 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {runAgent} from './src/agentloop.mjs'
import {createToolRegistry} from './src/toolregistry.mjs'
import {createSessionStore} from './src/session.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ns-agent-'))

function fakeProvider(script) {
  const calls = []
  return {
    calls,
    chat: async ({messages, tools}) => {
      calls.push({messages, tools})
      return script.shift()
    },
  }
}

function echoRegistry() {
  const r = createToolRegistry()
  r.register({name: 'echo', description: 'd', parameters: {required: ['x']}, handler: (a) => ({echo: a.x})})
  r.register({name: 'boom', description: 'd', parameters: {}, handler: () => {
    throw Error('boom')
  }})
  return r
}

test('tool call loop: dispatch, feed result, final answer', async () => {
  const provider = fakeProvider([
    {content: null, toolCalls: [{id: 'c1', name: 'echo', arguments: {x: 5}}]},
    {content: 'done', toolCalls: []},
  ])
  const store = createSessionStore({dir: tmp()})
  const res = await runAgent({provider, registry: echoRegistry(), systemPrompt: 'S', messages: [{role: 'user', content: 'q'}], store, sessionId: 'ag-1'})
  assert.equal(res.stopReason, 'final')
  assert.equal(res.steps, 2)
  assert.deepEqual(res.messages.map(m => m.role), ['user', 'assistant', 'tool', 'assistant'])
  assert.equal(res.messages[2].content, '{"echo":5}')
  assert.equal(res.messages[2].tool_call_id, 'c1')
  assert.equal(res.messages[3].content, 'done')
  assert.deepEqual(provider.calls[0].tools.map(t => t.name), ['echo', 'boom'])
  assert.equal(provider.calls[1].messages[0].role, 'system')
  assert.equal(provider.calls[1].messages[0].content, 'S')
  const stored = store.load('ag-1')
  assert.deepEqual(stored.map(m => m.role), ['assistant', 'tool', 'assistant'])
})
```

已驗收行為

- runAgent({provider, registry, systemPrompt, messages, store?, sessionId?, maxSteps=8}) calls provider.chat with the system prompt first and registry.list() as tools; empty systemPrompt throws.
- Tool calls are appended as an assistant message, then one {role:'tool', tool_call_id, content} per call carrying JSON of the dispatch result, or {error} JSON when dispatch throws; the loop ends with stopReason 'final' on a response without tool calls or 'max_steps' after maxSteps provider calls; steps counts provider calls.
- When store and sessionId are given, every message appended by the loop is persisted (incoming user messages are not).

入口 `src/agentloop.mjs`

## northstar-core-s13 / onboardtools

已執行驗證 · src/onboardtools.test.mjs · 2a90f38f5767 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {registerOnboardTools} from './src/onboardtools.mjs'
import {createToolRegistry} from './src/toolregistry.mjs'
import {createProfile} from './src/profile.mjs'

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
```

已驗收行為

- registerOnboardTools({registry, profile}) registers exactly these tools in this order with descriptions and parameter schemas: add_member (required name, birth_year), set_income (required member_id, amount), add_expense (required category, amount, mode), add_loan (required start, principal, annualRatePercent, years), add_asset (required name, value), set_base_currency (required code), get_profile, audit_profile.
- add_member generates deterministic ids m1, m2, ...; handlers write through to the profile and return JSON-serializable results ({id, name}, {entry_id}, the audit object, or the profile object).

入口 `src/onboardtools.mjs`

## northstar-core-s2 / money

已執行驗證 · src/money.test.mjs · b409b35b6a59 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {createMoney} from './src/money.mjs'

const rates = {USD: 7.8, EUR: 8.4}

test('default base currency is HKD', () => {
  const m = createMoney()
  assert.equal(m.baseCurrency, 'HKD')
  assert.equal(m.toBase(50, 'HKD'), 50)
})
```

已驗收行為

- createMoney({baseCurrency='HKD', rates={}}) exposes baseCurrency and toBase(amount, code), convert(amount, from, to), round(n).
- toBase converts via rates\[code\]; base currency passes through unchanged; unknown currency throws /Unknown currency/; non-finite amount or empty currency throws.
- convert routes through the base currency (amount \* rate\[from\] / rate\[to\]); same currency returns the amount unchanged; unknown currency throws.
- round(n) rounds half away from zero to exactly 2 decimal places: 2.675 -  2.68, -2.675 -  -2.68, 0.125 -  0.13.

入口 `src/money.mjs`

## northstar-core-s3 / ledger

已執行驗證 · src/ledger.test.mjs · 80be270576fe · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {createLedger, INCOME_CATEGORIES, EXPENSE_CATEGORIES} from './src/ledger.mjs'

test('category lists cover owner taxonomy', () => {
  assert.ok(INCOME_CATEGORIES.includes('salary'))
  assert.ok(INCOME_CATEGORIES.includes('non_salary_income'))
  for (const c of ['food', 'transport', 'travel', 'education', 'loan_payment', 'regular_investment', 'housing', 'insurance', 'tax', 'other']) {
    assert.ok(EXPENSE_CATEGORIES.includes(c), 'missing expense category ' + c)
  }
})
```

已驗收行為

- createLedger().addEntry validates and stores cashflow entries with deterministic ids e1, e2, ...; optional and approximate default false, note defaults to empty string.
- kind must match category: salary and non_salary_income are income-only; food, transport, travel, education, loan_payment, regular_investment, housing, insurance, tax, other are expense-only (export INCOME_CATEGORIES and EXPENSE_CATEGORIES).
- amount must be finite and greater than 0; currency must be a non-empty string.
- mode one_off requires date {year, month 1-12}; mode recurring requires schedule {frequency:'monthly'} or {frequency:'annual', month 1-12}; other mode values throw.
- listEntries filters by memberId, category and kind; entries() returns all; removeEntry(id) returns true/false.

入口 `src/ledger.mjs`

## northstar-core-s5 / toolregistry

已執行驗證 · src/toolregistry.test.mjs · 038d0db547e1 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {createToolRegistry} from './src/toolregistry.mjs'

test('register, list and dispatch', () => {
  const r = createToolRegistry()
  const parameters = {type: 'object', properties: {x: {type: 'number'}}, required: ['x']}
  r.register({name: 'echo', description: 'echo back', parameters, handler: (a) => ({echo: a.x})})
  assert.deepEqual(r.list(), [{name: 'echo', description: 'echo back', parameters}])
  assert.deepEqual(r.dispatch({name: 'echo', arguments: {x: 5}}), {echo: 5})
})
```

已驗收行為

- register({name, description, parameters, handler}) enforces unique valid names; list() returns \[{name, description, parameters}\] in registration order.
- dispatch({name, arguments}) validates known tool, object arguments and required parameter keys, calls the handler, and logs {seq, name, arguments, ok, result error} for every call including unknown-tool failures; handler errors are logged then rethrown.
- createToolRegistry({onCall}) invokes onCall(entry) after every dispatch.

入口 `src/toolregistry.mjs`

## northstar-core-s6 / session

已執行驗證 · src/session.test.mjs · 728775f8339c · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createSessionStore, SessionError} from './src/session.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ns-session-'))

test('append and load round trip in order', () => {
  const store = createSessionStore({dir: tmp()})
  const a = store.append('s-1', {role: 'user', content: '你好'})
  const b = store.append('s-1', {role: 'assistant', content: 'hi', toolCalls: [{id: 'c1', name: 'echo', arguments: {}}]})
  assert.equal(a.seq, 1)
  assert.equal(b.seq, 2)
  assert.deepEqual(store.load('s-1'), [
    {seq: 1, role: 'user', content: '你好'},
    {seq: 2, role: 'assistant', content: 'hi', toolCalls: [{id: 'c1', name: 'echo', arguments: {}}]},
  ])
})
```

已驗收行為

- createSessionStore({dir}) persists messages as JSONL files named  sessionId .jsonl; session ids must match ^\[a-z\]\[a-z0-9-\]{0,49}$ and roles must be system/user/assistant/tool, otherwise SessionError is thrown.
- append(sessionId, message) returns {seq, ...message} with per-session increasing seq (continues across store instances); load(sessionId) returns entries in order, empty array when missing, skips blank lines and throws SessionError on corrupt JSON.
- listSessions() returns sorted session ids.

入口 `src/session.mjs`

## northstar-core-s7 / schedule

已執行驗證 · src/schedule.test.mjs · 319d4555df2e · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {expandSchedule} from './src/schedule.mjs'
import {createMember} from './src/members.mjs'
import {createMoney} from './src/money.mjs'
import {createLedger} from './src/ledger.mjs'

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
```

已驗收行為

- expandSchedule({members, ledger, money, from, to}) returns events sorted by year then month, each shaped {year, month, kind, category, memberId null, amount (in base currency), entryId, optional, approximate, oneOff}.
- Monthly salary events fire only while the member is salary-active (retirement gate); monthly education events only while the member is education-active (age gate); other monthly entries fire every month in range.
- Annual entries fire once per year in schedule.month; one_off entries fire in their date month when inside the range.
- Amounts are converted via money.toBase; salary or education for an unknown member throws; invalid range or month throws.

入口 `src/schedule.mjs`

## northstar-core-s8 / networth

已執行驗證 · src/networth.test.mjs · de98a54dac11 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {loanPayment, loanBalanceAt, netWorth, netWorthSeries} from './src/networth.mjs'
import {createMoney} from './src/money.mjs'

test('loanPayment standard amortization anchor', () => {
  // 3,000,000 HKD @ 4% p.a. over 30 years
  assert.ok(Math.abs(loanPayment(3000000, 4, 30) - 14322.458864) < 0.01)
})
```

已驗收行為

- loanPayment(principal, annualRatePercent, years) implements standard amortization P\*r/(1-(1+r)^-n) with r = rate/12/100, n = years\*12; zero rate splits principal by month count; invalid input throws.
- loanBalanceAt(loan, monthsElapsed) returns the outstanding balance after that many monthly payments: 0 returns principal, full term returns approximately 0, out-of-range throws.
- netWorth({assets, liabilities, money}) converts every item via money.toBase and returns {assets, liabilities, net}; negative values throw.
- netWorthSeries({assets, loans, start, months, money}) returns monthly {year, month, assets, liabilities, net} with correct year rollover; a loan contributes only from its start month onward (monthsElapsed = whole months since loan.start).

入口 `src/networth.mjs`

## northstar-core-s9 / projection

已執行驗證 · tools/agile/examples/northstar-core-s9/projection.mjs · 8dad774a0b1c · 從項目根目錄以 Node.js ESM 執行。

```js
import assert from 'node:assert/strict'
import {projectCashflow} from './src/projection.mjs'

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
```

已驗收行為

- projectCashflow({events, from, to, initialBalance=0, includeOptional=true}) returns periods \[{year, month, income, expense, net, balance}\] with balance carried across months, annual \[{year, income, expense, net, endingBalance}\] and negativePeriods \[{year, month, balance}\].
- includeOptional=false excludes events with optional:true. No rounding inside the engine.
- Invalid range throws.

入口 `src/projection.mjs`

## ns21-cli-7-3c8688 / cli

已執行驗證 · src/cli.test.mjs · 0ace0e7aa0bd · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {runCli} from './src/cli.mjs'
import {createPlatform} from './src/platform.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ns-cli-'))
const platform = () => createPlatform({sessionDir: tmp()})

test('once mode runs agent, prints output and persists session', async () => {
  const plat = platform()
  const provider = {chat: async () => ({content: '已幫你記錄。', toolCalls: []})}
  const res = await runCli({argv: ['--mode', 'once', '--message', '屋企有兩個人', '--session', 'cli-1'], provider, platform: plat})
  assert.equal(res.exitCode, 0)
  assert.ok(res.output.includes('已幫你記錄。'))
  const stored = plat.store.load('cli-1')
  assert.deepEqual(stored.map(m => m.role), ['user', 'assistant'])
  assert.equal(stored[0].content, '屋企有兩個人')
})
```

已驗收行為

- async runCli({argv, provider, platform, log?}) supports --help (prints usage, never calls the provider) and --mode once --message  text  \[--session  safe-slug \]; unknown flags, unknown mode, missing message and invalid session ids throw.
- once mode persists the incoming user message when --session is given, runs platform.onboard, prints each assistant content through log, and returns {exitCode: 0, output, messages}.
- Running cli.mjs as a program wires a provider from NS_PROVIDER_BASE_URL (default https://qwen4.localhost:1355/v1) and NS_PROVIDER_MODEL (default qwen4) with createPlatform({sessionDir: '.agile/sessions'}); this top-level path must not run on import.
- Phase 21.2 required defect regression: 在 cli.mjs 的 runCli 中，於呼叫 platform.onboard 前記錄 incoming history 長度，emit 時只輸出 finalMessages.slice(該長度) 內 role==='assistant' 且 content 非空的訊息，避免重播上一輪回答 Original checks remain mandatory. No unchanged target can pass.

入口 `src/cli.mjs`

## ns21-platform-6-b5c2a7 / platform

已執行驗證 · src/platform.test.mjs · ee30a02375b7 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createPlatform} from './src/platform.mjs'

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
```

已驗收行為

- createPlatform({baseCurrency?, rates?, config?, sessionDir}) wires profile, tool registry with onboard tools and session store, and exposes {profile, registry, store, systemPrompt, onboard, analyze}.
- systemPrompt is a thin Traditional Chinese financial-planner persona that instructs the LLM to use tools, never invent numbers and ask for missing data.
- onboard({provider, messages, sessionId}) runs runAgent with that system prompt, the onboard registry and the session store.
- analyze({from, to, includeOptional?}) expands the schedule, appends monthly loan payment expense events (category loan_payment, amount = loanPayment converted to base), and returns {periods, annual, negativePeriods, networthSeries, savingsRate, categoryBreakdown, memberBreakdown, scenarios} combining projection, netWorthSeries, assessment and scenarioComparison.
- Phase 21.2 required defect regression: 在 platform.mjs 的 SYSTEM_PROMPT 增設規則並配合 onboardtools.mjs 新增無狀態 calculate 工具：所有金額、比率、年終結餘等數值必須由 calculate 回傳值引用，禁止模型自行心算；同時為行4加入斷言 636000 的可重播合成驗收案例。 Original checks remain mandatory. No unchanged target can pass.

入口 `src/platform.mjs`

## ns21-provider-2-d6ec19 / provider

已執行驗證 · src/provider.test.mjs · c1b7d36bb6a1 · 從項目根目錄以 Node.js ESM 執行。

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {createProvider, parseReactToolCall, ProviderError} from './src/provider.mjs'

test('chat builds OpenAI-compatible request and normalizes response', async () => {
  let captured = null
  const transport = async (url, init) => {
    captured = {url, init}
    return {choices: [{message: {content: 'ok', tool_calls: [{id: 'c1', function: {name: 'echo', arguments: '{"x":5}'}}]}}]}
  }
  const provider = createProvider({baseUrl: 'https://x.test/v1', model: 'qwen4', apiKey: 'k', transport})
  const res = await provider.chat({messages: [{role: 'user', content: 'hi'}], tools: [{type: 'function'}]})
  assert.equal(captured.url, 'https://x.test/v1/chat/completions')
  assert.equal(captured.init.method, 'POST')
  assert.equal(captured.init.headers['content-type'], 'application/json')
  assert.equal(captured.init.headers.authorization, 'Bearer k')
  assert.deepEqual(JSON.parse(captured.init.body), {model: 'qwen4', messages: [{role: 'user', content: 'hi'}], tools: [{type: 'function'}]})
  assert.deepEqual(res, {content: 'ok', toolCalls: [{id: 'c1', name: 'echo', arguments: {x: 5}}]})
})
```

已驗收行為

- createProvider({baseUrl, model, apiKey?, transport}) exposes chat({messages, tools?}) which POSTs JSON {model, messages, tools?} to baseUrl + '/chat/completions' with content-type application/json and authorization Bearer apiKey when apiKey is set; tools omitted when empty.
- chat returns {content, toolCalls: \[{id, name, arguments (parsed object)}\]} from choices\[0\].message; malformed response or invalid tool argument JSON throws ProviderError.
- parseReactToolCall(text) returns {name, arguments} from the first ```tool fenced block, null when absent, and throws ProviderError when the block is malformed or missing name.
- Phase 21.2 required defect regression: HTTP 500 Missing tool type from live registry request 1. Regression reproduced before repair. Original checks remain mandatory. No unchanged target can pass.
- The real registry.list() input must reach the HTTP transport as valid OpenAI function tools with all names, descriptions and parameter schemas preserved. Preserve preformatted inputs and empty-tool behavior. Original pass-through test covers typed inputs only. Both input contracts must pass.

入口 `src/provider.mjs`
