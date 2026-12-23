function requireFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`)
  }
}

function requirePositivePrincipal(principal) {
  requireFiniteNumber(principal, 'principal')
  if (principal <= 0) throw new RangeError('principal must be greater than 0')
}

function requireRate(annualRatePercent) {
  requireFiniteNumber(annualRatePercent, 'annualRatePercent')
  if (annualRatePercent < 0) throw new RangeError('annualRatePercent must be >= 0')
}

function requireYears(years) {
  requireFiniteNumber(years, 'years')
  if (!Number.isInteger(years) || years <= 0) {
    throw new RangeError('years must be a positive integer')
  }
}

export function loanPayment(principal, annualRatePercent, years) {
  requirePositivePrincipal(principal)
  requireRate(annualRatePercent)
  requireYears(years)
  const r = annualRatePercent / 12 / 100
  const n = years * 12
  if (r === 0) return principal / n
  return (principal * r) / (1 - Math.pow(1 + r, -n))
}

export function loanBalanceAt(loan, monthsElapsed) {
  if (!loan || typeof loan !== 'object') throw new TypeError('loan object is required')
  const {principal, annualRatePercent, years} = loan
  requirePositivePrincipal(principal)
  requireRate(annualRatePercent)
  requireYears(years)
  requireFiniteNumber(monthsElapsed, 'monthsElapsed')
  if (!Number.isInteger(monthsElapsed)) throw new RangeError('monthsElapsed must be an integer')
  const n = years * 12
  if (monthsElapsed < 0 || monthsElapsed > n) {
    throw new RangeError(`monthsElapsed must be between 0 and ${n}`)
  }
  const r = annualRatePercent / 12 / 100
  if (r === 0) {
    return principal - (principal / n) * monthsElapsed
  }
  const payment = (principal * r) / (1 - Math.pow(1 + r, -n))
  const growth = Math.pow(1 + r, monthsElapsed)
  return principal * growth - (payment * (growth - 1)) / r
}

function sumItems(items, money, label) {
  let total = 0
  for (const item of items) {
    if (!item || typeof item !== 'object') throw new TypeError(`${label} item must be an object`)
    requireFiniteNumber(item.value, `${label}.value`)
    if (item.value < 0) throw new RangeError(`${label}.value must be >= 0`)
    const currency = item.currency === undefined ? money.baseCurrency : item.currency
    total += money.toBase(item.value, currency)
  }
  return total
}

export function netWorth({assets, liabilities, money}) {
  if (!money || typeof money.toBase !== 'function') throw new TypeError('money with toBase is required')
  const assetTotal = sumItems(assets || [], money, 'asset')
  const liabilityTotal = sumItems(liabilities || [], money, 'liability')
  return {assets: assetTotal, liabilities: liabilityTotal, net: assetTotal - liabilityTotal}
}

export function netWorthSeries({assets, loans, start, months, money}) {
  if (!money || typeof money.toBase !== 'function') throw new TypeError('money with toBase is required')
  requireFiniteNumber(months, 'months')
  if (!Number.isInteger(months) || months <= 0) throw new RangeError('months must be a positive integer')
  if (!start || typeof start !== 'object') throw new TypeError('start object is required')
  requireFiniteNumber(start.year, 'start.year')
  requireFiniteNumber(start.month, 'start.month')
  if (!Number.isInteger(start.year) || !Number.isInteger(start.month)) {
    throw new RangeError('start.year and start.month must be integers')
  }
  const assetItems = assets || []
  const loanItems = loans || []
  const series = []
  let year = start.year
  let month = start.month
  for (let i = 0; i < months; i++) {
    const assetTotal = sumItems(assetItems, money, 'asset')
    let liabilityTotal = 0
    for (const loan of loanItems) {
      if (!loan || !loan.start) throw new TypeError('loan.start is required')
      const monthsElapsed = (year - loan.start.year) * 12 + (month - loan.start.month)
      const term = loan.years * 12
      if (monthsElapsed >= 0 && monthsElapsed <= term) {
        liabilityTotal += loanBalanceAt(loan, monthsElapsed)
      }
    }
    series.push({year, month, assets: assetTotal, liabilities: liabilityTotal, net: assetTotal - liabilityTotal})
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return series
}
