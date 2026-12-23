export const INCOME_CATEGORIES = ['salary', 'non_salary_income']
export const EXPENSE_CATEGORIES = ['food', 'transport', 'travel', 'education', 'loan_payment', 'regular_investment', 'housing', 'insurance', 'tax', 'other']

const ALL_CATEGORIES = new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES])
const MODES = new Set(['one_off', 'recurring'])

function isInt(n) {
  return typeof n === 'number' && Number.isInteger(n)
}

function validateDate(date) {
  if (date === undefined || date === null || typeof date !== 'object' || Array.isArray(date)) {
    throw new TypeError('one_off entry requires a date object')
  }
  if (!isInt(date.year)) throw new TypeError('date.year must be an integer')
  if (!isInt(date.month) || date.month < 1 || date.month > 12) {
    throw new RangeError('date.month must be between 1 and 12')
  }
  return {year: date.year, month: date.month}
}

function validateSchedule(schedule) {
  if (schedule === undefined || schedule === null || typeof schedule !== 'object' || Array.isArray(schedule)) {
    throw new TypeError('recurring entry requires a schedule object')
  }
  if (schedule.frequency === 'monthly') {
    return {frequency: 'monthly'}
  }
  if (schedule.frequency === 'annual') {
    if (!isInt(schedule.month) || schedule.month < 1 || schedule.month > 12) {
      throw new RangeError('annual schedule requires month between 1 and 12')
    }
    return {frequency: 'annual', month: schedule.month}
  }
  throw new RangeError('schedule.frequency must be monthly or annual')
}

export function createLedger() {
  const entries = []
  let counter = 0

  function addEntry(input) {
    if (input === undefined || input === null || typeof input !== 'object') {
      throw new TypeError('entry input must be an object')
    }
    const {kind, category, amount, currency, memberId, mode, date, schedule, optional, approximate, note} = input

    if (!ALL_CATEGORIES.has(category)) {
      throw new RangeError('unknown category: ' + String(category))
    }
    if (kind === 'income') {
      if (!INCOME_CATEGORIES.includes(category)) {
        throw new RangeError('category ' + category + ' is not an income category')
      }
    } else if (kind === 'expense') {
      if (!EXPENSE_CATEGORIES.includes(category)) {
        throw new RangeError('category ' + category + ' is not an expense category')
      }
    } else {
      throw new RangeError('kind must be income or expense')
    }

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      throw new RangeError('amount must be a finite number greater than 0')
    }
    if (typeof currency !== 'string' || currency.length === 0) {
      throw new TypeError('currency must be a non-empty string')
    }
    if (memberId !== undefined && memberId !== null && typeof memberId !== 'string') {
      throw new TypeError('memberId must be a string when provided')
    }
    if (!MODES.has(mode)) {
      throw new RangeError('mode must be one_off or recurring')
    }

    let storedDate = null
    let storedSchedule = null
    if (mode === 'one_off') {
      storedDate = validateDate(date)
    } else {
      storedSchedule = validateSchedule(schedule)
    }

    counter += 1
    const entry = {
      id: 'e' + counter,
      kind,
      category,
      amount,
      currency,
      memberId: memberId === undefined ? null : memberId,
      mode,
      date: storedDate,
      schedule: storedSchedule,
      optional: optional === true,
      approximate: approximate === true,
      note: note === undefined ? '' : String(note)
    }
    entries.push(entry)
    return {...entry}
  }

  function listEntries(filters) {
    const f = filters === undefined || filters === null ? {} : filters
    return entries.filter((e) => {
      if (f.memberId !== undefined && e.memberId !== f.memberId) return false
      if (f.category !== undefined && e.category !== f.category) return false
      if (f.kind !== undefined && e.kind !== f.kind) return false
      return true
    }).map((e) => ({...e}))
  }

  function removeEntry(id) {
    const idx = entries.findIndex((e) => e.id === id)
    if (idx === -1) return false
    entries.splice(idx, 1)
    return true
  }

  return {
    addEntry,
    listEntries,
    entries: () => entries.map((e) => ({...e})),
    removeEntry
  }
}