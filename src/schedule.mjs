import {isSalaryActive, isEducationActive} from './members.mjs'

const SALARY = 'salary'
const EDUCATION = 'education'
const MONTHLY = 'monthly'
const ANNUAL = 'annual'
const ONE_OFF = 'one_off'

function assertPeriod(period, label) {
  if (period === null || typeof period !== 'object') {
    throw new TypeError(`${label} must be an object with an integer year and month`)
  }
  const {year, month} = period
  if (!Number.isInteger(year)) {
    throw new TypeError(`${label}.year must be an integer`)
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`${label}.month must be an integer between 1 and 12`)
  }
}

function periodIndex(period) {
  return period.year * 12 + (period.month - 1)
}

function periodFromIndex(index) {
  return {year: Math.floor(index / 12), month: (index % 12) + 1}
}

function gateActive(member, category, year) {
  return category === SALARY ? isSalaryActive(member, year) : isEducationActive(member, year)
}

export function expandSchedule({members, ledger, money, from, to} = {}) {
  if (!Array.isArray(members)) {
    throw new TypeError('members must be an array')
  }
  if (!ledger || typeof ledger.entries !== 'function') {
    throw new TypeError('ledger must expose entries()')
  }
  if (!money || typeof money.toBase !== 'function') {
    throw new TypeError('money must expose toBase(amount, currency)')
  }
  assertPeriod(from, 'from')
  assertPeriod(to, 'to')
  const first = periodIndex(from)
  const last = periodIndex(to)
  if (first > last) {
    throw new RangeError('from period must not be after to period')
  }

  const events = []
  for (const entry of ledger.entries()) {
    const gated = entry.category === SALARY || entry.category === EDUCATION
    let member = null
    if (gated) {
      if (typeof entry.memberId !== 'string' || entry.memberId.length === 0) {
        throw new Error(`${entry.category} entry ${entry.id} requires a memberId`)
      }
      member = members.find(m => m && m.id === entry.memberId)
      if (!member) {
        throw new Error(`Unknown member "${entry.memberId}" for ${entry.category} entry ${entry.id}`)
      }
    }

    const amount = money.toBase(entry.amount, entry.currency)
    const shape = {
      kind: entry.kind,
      category: entry.category,
      memberId: entry.memberId == null ? null : entry.memberId,
      amount,
      entryId: entry.id,
      optional: Boolean(entry.optional),
      approximate: Boolean(entry.approximate),
      oneOff: entry.mode === ONE_OFF,
    }

    const push = (period) => {
      const index = periodIndex(period)
      if (index < first || index > last) return
      if (gated && !gateActive(member, entry.category, period.year)) return
      events.push({...period, ...shape})
    }

    if (entry.mode === ONE_OFF) {
      assertPeriod(entry.date, `one_off entry ${entry.id} date`)
      push(entry.date)
      continue
    }

    const schedule = entry.schedule || {}
    if (schedule.frequency === MONTHLY) {
      for (let index = first; index <= last; index++) {
        push(periodFromIndex(index))
      }
    } else if (schedule.frequency === ANNUAL) {
      assertPeriod({year: from.year, month: schedule.month}, `annual entry ${entry.id} schedule`)
      for (let year = from.year; year <= to.year; year++) {
        push({year, month: schedule.month})
      }
    } else {
      throw new Error(`Unsupported schedule frequency "${schedule.frequency}" on entry ${entry.id}`)
    }
  }

  events.sort((a, b) => periodIndex(a) - periodIndex(b))
  return events
}
