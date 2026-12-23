import {projectCashflow} from './projection.mjs'

// Amounts are plain numbers in the base currency (docs/living/usage.md).
// Missing/non-numeric amounts aggregate as 0; a zero total income is never
// reported as a 0 rate (docs/product-brief.md: 不要默認缺失金額為零).
const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const monthIndex = (year, month) => year * 12 + (month - 1)

/**
 * (Σincome − Σexpense) / Σincome over projection.periods.
 * Returns null when total income is 0 (no silent zero rate).
 */
export function savingsRate(projection) {
  const periods = projection && Array.isArray(projection.periods) ? projection.periods : []
  let income = 0
  let expense = 0
  for (const period of periods) {
    if (!period) continue
    income += num(period.income)
    expense += num(period.expense)
  }
  if (income === 0) return null
  return (income - expense) / income
}

/**
 * Expense totals by category. Income events are ignored.
 * Empty input yields an empty object.
 */
export function categoryBreakdown(events) {
  const out = {}
  for (const event of events || []) {
    if (!event || event.kind !== 'expense') continue
    const category = event.category
    out[category] = (out[category] ?? 0) + num(event.amount)
  }
  return out
}

/**
 * Income minus expense per memberId; events with no memberId net under 'household'.
 */
export function memberBreakdown(events) {
  const out = {}
  for (const event of events || []) {
    if (!event) continue
    let delta = 0
    if (event.kind === 'income') delta = num(event.amount)
    else if (event.kind === 'expense') delta = -num(event.amount)
    else continue
    const key = event.memberId == null ? 'household' : event.memberId
    out[key] = (out[key] ?? 0) + delta
  }
  return out
}

/**
 * One-off expense events in the half-open window [from, from + horizonMonths),
 * sorted by year then month. horizonMonths 0 (or negative) yields [].
 */
export function upcomingOneoffs(events, {fromYear, fromMonth, horizonMonths} = {}) {
  const from = monthIndex(fromYear, fromMonth)
  const horizon = Number.isFinite(Number(horizonMonths)) ? Number(horizonMonths) : 0
  const out = []
  for (const event of events || []) {
    if (!event || event.oneOff !== true || event.kind !== 'expense') continue
    const index = monthIndex(event.year, event.month)
    if (index >= from && index < from + horizon) out.push(event)
  }
  out.sort((a, b) => monthIndex(a.year, a.month) - monthIndex(b.year, b.month))
  return out
}

const endingBalanceOf = (projection) => {
  if (projection && Array.isArray(projection.annual) && projection.annual.length) {
    const last = projection.annual[projection.annual.length - 1]
    if (last && Number.isFinite(Number(last.endingBalance))) return Number(last.endingBalance)
  }
  if (projection && Array.isArray(projection.periods) && projection.periods.length) {
    const last = projection.periods[projection.periods.length - 1]
    if (last && Number.isFinite(Number(last.balance))) return Number(last.balance)
  }
  return 0
}

/**
 * Optional-event scenario delta via projectCashflow.
 * delta = withOptional.endingBalance − withoutOptional.endingBalance.
 * An invalid from/to range throws, as projectCashflow does.
 */
export function scenarioComparison({events, from, to, initialBalance} = {}) {
  const base = {events: events || [], from, to}
  if (initialBalance !== undefined) base.initialBalance = initialBalance
  const withOptional = projectCashflow({...base, includeOptional: true})
  const withoutOptional = projectCashflow({...base, includeOptional: false})
  const withBalance = endingBalanceOf(withOptional)
  const withoutBalance = endingBalanceOf(withoutOptional)
  return {
    withOptional: {endingBalance: withBalance},
    withoutOptional: {endingBalance: withoutBalance},
    delta: withBalance - withoutBalance
  }
}
