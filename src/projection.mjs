/**
 * Cashflow projection over a month range (northstar-core-s9 / projection).
 * Contract (sprint acceptance; docs/living/usage.md event shape):
 *   projectCashflow({events, from, to, initialBalance = 0, includeOptional = true})
 *     -> {periods, annual, negativePeriods}
 * periods: [{year, month, income, expense, net, balance}], balance carried across months.
 * annual: [{year, income, expense, net, endingBalance}]; endingBalance is the carried
 * balance at the last in-range month of that year.
 * negativePeriods: [{year, month, balance}] for periods with balance < 0.
 * includeOptional=false excludes events with optional:true. No rounding is applied.
 * Amounts are in the base currency. An invalid range throws.
 */

function toMonthIndex(year, month) {
  return year * 12 + (month - 1)
}

function assertYearMonth(value, label) {
  if (value === null || typeof value !== 'object') {
    throw new TypeError(`${label} must be an object {year, month}`)
  }
  const { year, month } = value
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`${label} is not a valid year/month: ${JSON.stringify(value)}`)
  }
}

export function projectCashflow({ events = [], from, to, initialBalance = 0, includeOptional = true } = {}) {
  assertYearMonth(from, 'from')
  assertYearMonth(to, 'to')
  const start = toMonthIndex(from.year, from.month)
  const end = toMonthIndex(to.year, to.month)
  if (start > end) {
    throw new RangeError(`invalid range: from ${from.year}-${from.month} is after to ${to.year}-${to.month}`)
  }
  if (!Number.isFinite(initialBalance)) {
    throw new TypeError(`initialBalance must be a finite number, got ${initialBalance}`)
  }

  const buckets = new Map()
  for (const event of events) {
    if (event === null || typeof event !== 'object') {
      throw new TypeError('event must be an object')
    }
    const { year, month, kind, amount, optional = false } = event
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new RangeError(`event has invalid year/month: ${JSON.stringify(event)}`)
    }
    if (kind !== 'income' && kind !== 'expense') {
      throw new TypeError(`event kind must be 'income' or 'expense', got ${JSON.stringify(kind)}`)
    }
    if (!Number.isFinite(amount)) {
      throw new TypeError(`event amount must be a finite number, got ${amount}`)
    }
    if (!includeOptional && optional) continue
    const index = toMonthIndex(year, month)
    if (index < start || index > end) continue
    let bucket = buckets.get(index)
    if (bucket === undefined) {
      bucket = { income: 0, expense: 0 }
      buckets.set(index, bucket)
    }
    if (kind === 'income') bucket.income += amount
    else bucket.expense += amount
  }

  const periods = []
  const annualByYear = new Map()
  const negativePeriods = []
  let balance = initialBalance

  for (let index = start; index <= end; index += 1) {
    const year = Math.floor(index / 12)
    const month = (index % 12) + 1
    const bucket = buckets.get(index) ?? { income: 0, expense: 0 }
    const net = bucket.income - bucket.expense
    balance += net
    periods.push({ year, month, income: bucket.income, expense: bucket.expense, net, balance })
    if (balance < 0) {
      negativePeriods.push({ year, month, balance })
    }
    let annual = annualByYear.get(year)
    if (annual === undefined) {
      annual = { year, income: 0, expense: 0, net: 0, endingBalance: 0 }
      annualByYear.set(year, annual)
    }
    annual.income += bucket.income
    annual.expense += bucket.expense
    annual.net += net
    annual.endingBalance = balance
  }

  return { periods, annual: [...annualByYear.values()], negativePeriods }
}