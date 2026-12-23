export function createMoney({ baseCurrency = 'HKD', rates = {} } = {}) {
  const rateTable = { ...rates }

  function assertFiniteAmount(amount) {
    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
      throw new Error(`Amount must be a finite number, got: ${String(amount)}`)
    }
  }

  function assertCurrencyCode(code) {
    if (typeof code !== 'string' || code.trim() === '') {
      throw new Error(`Currency code must be a non-empty string, got: ${String(code)}`)
    }
  }

  function rateFor(code) {
    if (code === baseCurrency) return 1
    if (!Object.prototype.hasOwnProperty.call(rateTable, code)) {
      throw new Error(`Unknown currency: ${code}`)
    }
    return rateTable[code]
  }

  function toBase(amount, code) {
    assertFiniteAmount(amount)
    assertCurrencyCode(code)
    if (code === baseCurrency) return amount
    return amount * rateFor(code)
  }

  function convert(amount, from, to) {
    assertFiniteAmount(amount)
    assertCurrencyCode(from)
    assertCurrencyCode(to)
    if (from === to) return amount
    return (amount * rateFor(from)) / rateFor(to)
  }

  function round(n) {
    if (typeof n !== 'number' || !Number.isFinite(n)) {
      throw new Error(`Cannot round non-finite value: ${String(n)}`)
    }
    const sign = n < 0 ? -1 : 1
    const abs = Math.abs(n)
    // Shift the decimal point via string exponent to avoid binary float
    // representation errors (e.g. 2.675 is stored slightly below 2.675).
    let scaled = Number(`${abs}e2`)
    if (!Number.isFinite(scaled)) scaled = abs * 100
    return (sign * Math.round(scaled)) / 100
  }

  return { baseCurrency, toBase, convert, round }
}
