import test from 'node:test'
import assert from 'node:assert/strict'
import {createMoney} from './money.mjs'

const rates = {USD: 7.8, EUR: 8.4}

test('default base currency is HKD', () => {
  const m = createMoney()
  assert.equal(m.baseCurrency, 'HKD')
  assert.equal(m.toBase(50, 'HKD'), 50)
})

test('toBase: base currency passes through', () => {
  const m = createMoney({baseCurrency: 'HKD', rates})
  assert.equal(m.toBase(100, 'HKD'), 100)
})

test('toBase converts and rejects unknown or invalid input', () => {
  const m = createMoney({baseCurrency: 'HKD', rates})
  assert.equal(m.toBase(100, 'USD'), 780)
  assert.throws(() => m.toBase(100, 'JPY'), /Unknown currency/)
  assert.throws(() => m.toBase(NaN, 'USD'))
  assert.throws(() => m.toBase(100, ''))
  assert.throws(() => m.toBase(100, null))
})

test('convert across currencies via base', () => {
  const m = createMoney({baseCurrency: 'HKD', rates})
  assert.equal(m.convert(100, 'USD', 'HKD'), 780)
  assert.equal(m.convert(100, 'HKD', 'HKD'), 100)
  assert.ok(Math.abs(m.convert(100, 'USD', 'EUR') - 780 / 8.4) < 1e-9)
  assert.throws(() => m.convert(100, 'USD', 'JPY'), /Unknown currency/)
})

test('round half away from zero to exactly 2 decimals', () => {
  const m = createMoney()
  assert.equal(m.round(1234.567), 1234.57)
  assert.equal(m.round(-1234.567), -1234.57)
  assert.equal(m.round(2.675), 2.68)
  assert.equal(m.round(-2.675), -2.68)
  assert.equal(m.round(0.125), 0.13)
  assert.equal(m.round(10), 10)
  assert.equal(m.round(0), 0)
  assert.throws(() => m.round('x'))
})

test('custom base currency', () => {
  const m = createMoney({baseCurrency: 'USD', rates: {HKD: 0.128}})
  assert.equal(m.baseCurrency, 'USD')
  assert.equal(m.toBase(1000, 'HKD'), 128)
  assert.equal(m.convert(100, 'USD', 'HKD'), 781.25)
  assert.throws(() => m.toBase(1, 'EUR'), /Unknown currency/)
})
