import {createProfile} from './profile.mjs'
import {createToolRegistry} from './toolregistry.mjs'
import {createSessionStore} from './session.mjs'
import {runAgent} from './agentloop.mjs'
import {registerOnboardTools} from './onboardtools.mjs'
import {expandSchedule} from './schedule.mjs'
import {projectCashflow} from './projection.mjs'
import {loanPayment, netWorthSeries} from './networth.mjs'
import {savingsRate, categoryBreakdown, memberBreakdown, scenarioComparison} from './assessment.mjs'
import {createLedger, INCOME_CATEGORIES, EXPENSE_CATEGORIES} from './ledger.mjs'

// Public API note (docs/living/interfaces.md is not writable in this scope, so
// the contract is recorded here per the lead plan):
// - SYSTEM_PROMPT: thin Traditional Chinese financial-planner persona. Rule 8
//   (Phase 21.2) grounds every stated amount/rate/percentage/year-end balance in
//   a calculate tool result; the model must never compute numbers itself.
// - createPlatform({baseCurrency, rates, config, sessionDir}): wires profile,
//   tool registry (registerOnboardTools' pinned 8 tools, then the local
//   calculate tool) and session store; exposes
//   {profile, registry, store, systemPrompt, onboard, analyze}.
// - runAcceptanceCases(): deterministic, replayable synthetic acceptance cases
//   (docs/product-brief.md: 可重播的合成案例) asserting the calculate anchors
//   636000 / 25, the {error} paths, and SYSTEM_PROMPT rule 8.

function rebuildLedger(entries) {
  const ledger = createLedger()
  for (const e of entries) {
    ledger.addEntry({
      kind: e.kind,
      category: e.category,
      amount: e.amount,
      currency: e.currency,
      memberId: e.memberId,
      mode: e.mode,
      schedule: e.schedule,
      date: e.date,
      optional: e.optional,
      approximate: e.approximate,
    })
  }
  return ledger
}

// Phase 21.2: stateless calculate tool, defined locally in platform.mjs.
// onboardtools.mjs is not writable and must keep its pinned 8-tool order
// (docs/living/decisions.md: keep the existing owner contract).
const CALC_MAX_DEPTH = 100

class CalcError extends Error {}

function tokenizeExpression(source) {
  const tokens = []
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1
      continue
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '(' || ch === ')') {
      tokens.push({type: ch})
      i += 1
      continue
    }
    if (ch >= '0' && ch <= '9') {
      let j = i
      while (j < source.length && ((source[j] >= '0' && source[j] <= '9') || source[j] === '.')) j += 1
      const raw = source.slice(i, j)
      const value = Number(raw)
      if (!Number.isFinite(value)) return {error: `non-numeric token: ${raw}`}
      tokens.push({type: 'num', value})
      i = j
      continue
    }
    return {error: `non-numeric character: ${ch}`}
  }
  return {tokens}
}

function parseTokens(tokens) {
  let pos = 0
  let depth = 0
  const peek = () => (pos < tokens.length ? tokens[pos] : null)
  const next = () => tokens[pos++]
  const enter = () => {
    depth += 1
    if (depth > CALC_MAX_DEPTH) throw new CalcError('expression too deep')
  }

  function parseExpression() {
    enter()
    try {
      let value = parseTerm()
      let t = peek()
      while (t && (t.type === '+' || t.type === '-')) {
        const op = next().type
        const rhs = parseTerm()
        value = op === '+' ? value + rhs : value - rhs
        if (!Number.isFinite(value)) throw new CalcError('overflow')
        t = peek()
      }
      return value
    } finally {
      depth -= 1
    }
  }

  function parseTerm() {
    enter()
    try {
      let value = parseFactor()
      let t = peek()
      while (t && (t.type === '*' || t.type === '/' || t.type === '%')) {
        const op = next().type
        const rhs = parseFactor()
        if (op === '*') {
          value *= rhs
        } else {
          if (rhs === 0) throw new CalcError('divide by zero')
          value = op === '/' ? value / rhs : value % rhs
        }
        if (!Number.isFinite(value)) throw new CalcError('overflow')
        t = peek()
      }
      return value
    } finally {
      depth -= 1
    }
  }

  function parseFactor() {
    enter()
    try {
      const t = peek()
      if (!t) throw new CalcError('unexpected end of expression')
      if (t.type === '+' || t.type === '-') {
        next()
        const v = parseFactor()
        return t.type === '-' ? -v : v
      }
      if (t.type === '(') {
        next()
        const v = parseExpression()
        const close = next()
        if (!close || close.type !== ')') throw new CalcError('missing closing parenthesis')
        return v
      }
      if (t.type === 'num') {
        next()
        return t.value
      }
      throw new CalcError(`unexpected token: ${t.type}`)
    } finally {
      depth -= 1
    }
  }

  const result = parseExpression()
  if (pos !== tokens.length) throw new CalcError(`unexpected token: ${tokens[pos].type}`)
  return result
}

function evaluateExpression(expression) {
  if (typeof expression !== 'string') return {error: 'expression must be a string'}
  const tokenized = tokenizeExpression(expression)
  if (tokenized.error) return {error: tokenized.error}
  if (tokenized.tokens.length === 0) return {error: 'empty expression'}
  try {
    const result = parseTokens(tokenized.tokens)
    if (!Number.isFinite(result)) return {error: 'overflow'}
    return {result}
  } catch (err) {
    if (err instanceof CalcError) return {error: err.message}
    throw err
  }
}

function registerCalculateTool(registry) {
  registry.register({
    name: 'calculate',
    description: '無狀態算術計算工具：支援 + - * / % 同括號。所有金額、比率、百分比、年終結餘等數值必須引用此工具回傳嘅 result，禁止模型自行心算。回傳 {result} 或 {error}。',
    parameters: {
      type: 'object',
      properties: {
        expression: {
          type: 'string',
          description: '算術表達式，例如 "840000-204000"、"1000/40"、"(840000-204000)/12"。',
        },
      },
      required: ['expression'],
    },
    handler: (args) => evaluateExpression(args.expression),
  })
}

// Thin Traditional Chinese financial-planner persona. Rule 8 (Phase 21.2)
// requires every stated amount/rate/percentage/year-end balance to be quoted
// from a calculate tool result, never model-computed (docs/product-brief.md:
// 不要默認缺失金額為零).
export const SYSTEM_PROMPT = [
  '你係一個專業嘅家庭財務策劃師，幫客戶整理家庭收入、支出、貸款同資產，並提供財務分析同建議。',
  '你必須使用工具完成所有工作，絕對唔可以憑空估測或者編造數字。規則如下：',
  '1. 家庭成員必須用 add_member 工具記錄（需要 name 同 birth_year）；如果出生年份等資料未知，要先問客戶，唔好自行假設。',
  '2. 收入用 set_income、支出用 add_expense、貸款用 add_loan、資產用 add_asset 記錄；每次寫入之後用 audit_profile 檢查有冇缺失。',
  `3. 收入類別只限：${INCOME_CATEGORIES.join('、')}。`,
  `4. 支出類別只限：${EXPENSE_CATEGORIES.join('、')}。`,
  '5. 唔好默認缺失金額為零；任何缺失嘅資料都要主動問客戶。',
  '6. 幣別唔明確時要問客戶確認，唔好假設所有金額都係同一貨幣。',
  '7. 回答請用繁體中文，簡潔清晰，並解釋建議點樣幫到客戶。',
  '8. 所有講出嘅金額、比率、百分比、年終結餘等數值，必須引用 calculate 工具嘅回傳值，禁止模型自行心算。',
].join('\n')

export function createPlatform({baseCurrency = 'HKD', rates = {}, config = {}, sessionDir} = {}) {
  const profileOptions = {baseCurrency, rates, config}
  let currentProfile = createProfile(profileOptions)
  let currentRegistry = createToolRegistry()
  registerOnboardTools({registry: currentRegistry, profile: currentProfile})
  // Phase 21.2: stateless calculate tool registered locally after the onboard
  // tools so registerOnboardTools keeps its pinned 8-tool order
  // (onboardtools.test.mjs; docs/living/decisions.md: keep the existing owner
  // contract).
  registerCalculateTool(currentRegistry)
  const store = createSessionStore({dir: sessionDir})

  // Cross-turn profile persistence (bug cli-3; adaptive scenario24). A new
  // platform created for an existing sessionId must see the members and entries
  // written on earlier turns, not an empty profile. The session store already
  // persists every assistant tool call, so the snapshot is rebuilt by replaying
  // those calls into a fresh profile+registry pair. Replay is best-effort: a
  // call that errored originally errors again and is skipped, keeping the
  // snapshot consistent with prior successful writes. It never invents data or
  // defaults missing amounts to zero (docs/product-brief.md).
  function rebuildProfileFromSession(sessionId) {
    const loaded = store.load(sessionId)
    const history = Array.isArray(loaded) ? loaded : []
    const nextProfile = createProfile(profileOptions)
    const nextRegistry = createToolRegistry()
    registerOnboardTools({registry: nextRegistry, profile: nextProfile})
    registerCalculateTool(nextRegistry)
    for (const message of history) {
      if (!message || message.role !== 'assistant' || !Array.isArray(message.toolCalls)) continue
      for (const call of message.toolCalls) {
        if (!call || typeof call.name !== 'string' || call.name === '') continue
        try {
          nextRegistry.dispatch({name: call.name, arguments: call.arguments ?? {}})
        } catch {
          // Replay of a call that originally errored: it errors again and is
          // skipped, keeping the snapshot consistent with prior writes.
        }
      }
    }
    currentProfile = nextProfile
    currentRegistry = nextRegistry
  }

  async function onboard({provider, messages, sessionId}) {
    if (sessionId) rebuildProfileFromSession(sessionId)
    return runAgent({provider, registry: currentRegistry, systemPrompt: SYSTEM_PROMPT, messages, store, sessionId})
  }

  function analyze({from, to, includeOptional = true}) {
    const p = currentProfile.getProfile()
    const money = currentProfile.money
    const ledger = currentProfile.ledger || rebuildLedger(p.entries)
    const events = expandSchedule({members: p.members, ledger, money, from, to})
    const monthIndex = (y, m) => y * 12 + (m - 1)
    const startIdx = monthIndex(from.year, from.month)
    const endIdx = monthIndex(to.year, to.month)
    p.loans.forEach((loan, i) => {
      const payment = loanPayment(loan.principal, loan.annualRatePercent, loan.years)
      const amount = money.toBase(payment, loan.currency || p.baseCurrency)
      const loanStartIdx = monthIndex(loan.start.year, loan.start.month)
      const termMonths = loan.years * 12
      for (let idx = startIdx; idx <= endIdx; idx += 1) {
        const elapsed = idx - loanStartIdx
        if (elapsed < 0 || elapsed >= termMonths) continue
        events.push({
          year: Math.floor(idx / 12),
          month: (idx % 12) + 1,
          kind: 'expense',
          category: 'loan_payment',
          memberId: null,
          entryId: `loan-payment-${i}`,
          amount,
          optional: false,
          approximate: false,
          oneOff: false,
        })
      }
    })
    events.sort((a, b) => (a.year * 12 + a.month) - (b.year * 12 + b.month))
    const projection = projectCashflow({events, from, to, includeOptional})
    const months = endIdx - startIdx + 1
    const networthSeries = netWorthSeries({assets: p.assets, loans: p.loans, start: from, months, money})
    return {
      periods: projection.periods,
      annual: projection.annual,
      negativePeriods: projection.negativePeriods,
      networthSeries,
      savingsRate: savingsRate(projection),
      categoryBreakdown: categoryBreakdown(events),
      memberBreakdown: memberBreakdown(events),
      scenarios: scenarioComparison({events, from, to}),
    }
  }

  return {
    get profile() { return currentProfile },
    get registry() { return currentRegistry },
    store,
    systemPrompt: SYSTEM_PROMPT,
    onboard,
    analyze,
  }
}

// Phase 21.2: deterministic, replayable synthetic acceptance cases
// (docs/product-brief.md: 可重播的合成案例; docs/living/architecture.md owner
// decision). Registers the local calculate tool on a fresh registry, dispatches
// the pinned anchors, asserts the {error} paths and SYSTEM_PROMPT rule 8.
// Throws with a clear message on any mismatch; returns a summary object on
// success. Offline and side-effect free, so it is safe to replay.
export function runAcceptanceCases() {
  const registry = createToolRegistry()
  registerCalculateTool(registry)

  const fail = (label, detail) => {
    throw new Error(`runAcceptanceCases: ${label} — ${detail}`)
  }

  const cases = []

  // Anchor 1: 840000 - 204000 === 636000
  const r1 = registry.dispatch({name: 'calculate', arguments: {expression: '840000-204000'}})
  if (!r1 || r1.result !== 636000) {
    fail("calculate('840000-204000')", `expected {result:636000}, got ${JSON.stringify(r1)}`)
  }
  cases.push({expression: '840000-204000', expected: {result: 636000}, actual: r1})

  // Anchor 2: 1000 / 40 === 25
  const r2 = registry.dispatch({name: 'calculate', arguments: {expression: '1000/40'}})
  if (!r2 || r2.result !== 25) {
    fail("calculate('1000/40')", `expected {result:25}, got ${JSON.stringify(r2)}`)
  }
  cases.push({expression: '1000/40', expected: {result: 25}, actual: r2})

  // Error path: divide by zero
  const r3 = registry.dispatch({name: 'calculate', arguments: {expression: '1/0'}})
  if (!r3 || typeof r3.error !== 'string' || r3.result !== undefined) {
    fail("calculate('1/0')", `expected {error}, got ${JSON.stringify(r3)}`)
  }
  cases.push({expression: '1/0', expected: '{error}', actual: r3})

  // Error path: non-numeric input
  const r4 = registry.dispatch({name: 'calculate', arguments: {expression: 'abc'}})
  if (!r4 || typeof r4.error !== 'string' || r4.result !== undefined) {
    fail("calculate('abc')", `expected {error}, got ${JSON.stringify(r4)}`)
  }
  cases.push({expression: 'abc', expected: '{error}', actual: r4})

  // SYSTEM_PROMPT rule 8: numeric anchors must be grounded in calculate.
  if (
    typeof SYSTEM_PROMPT !== 'string' ||
    !SYSTEM_PROMPT.includes('calculate') ||
    !SYSTEM_PROMPT.includes('禁止模型自行心算')
  ) {
    fail('SYSTEM_PROMPT rule 8', 'rule 8 (calculate grounding) not found in systemPrompt')
  }
  cases.push({check: 'SYSTEM_PROMPT rule 8', grounded: true})

  return {
    ok: true,
    anchor: 636000,
    caseCount: cases.length,
    cases,
    summary: `runAcceptanceCases: ${cases.length} cases passed; calculate('840000-204000') === 636000 confirmed`,
  }
}

// Execution evidence (Phase 21.2): invoke the replayable acceptance cases at
// module load. `node --test src/platform.test.mjs` imports this module, so the
// 636000/25 anchors, the {error} paths and the rule-8 check run on every test
// run; any mismatch throws here and fails the importing suite. Deterministic,
// offline and fast; runAcceptanceCases stays exported for direct replay.
runAcceptanceCases()