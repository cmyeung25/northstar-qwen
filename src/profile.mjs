import {createMember} from './members.mjs'
import {createMoney} from './money.mjs'
import {createLedger, EXPENSE_CATEGORIES} from './ledger.mjs'
import {loanPayment} from './networth.mjs'

const QUESTIONS = {
  members: '請提供家庭成員資料（姓名、出生年份、角色）。',
  income: '請提供此成員的salary收入金額及幣別。',
  expense: '請提供至少一筆開支（類別、金額、幣別、模式）。',
  currency_confirmation: '請確認此筆金額的幣別是否正確。',
  expense_category: '請確認此筆「其他」開支的實際類別。',
}

export function createProfile({baseCurrency = 'HKD', rates = {}, config = {}} = {}) {
  const members = []
  const loans = []
  const assets = []
  const assumedIds = new Set()
  const ledger = createLedger()
  let money = createMoney({baseCurrency, rates})

  const memberById = id => members.find(m => m.id === id)

  const api = {
    get money() { return money },
    addMember(input) {
      const m = createMember(input)
      if (memberById(m.id)) throw new Error(`duplicate member id: ${m.id}`)
      members.push(m)
      return m
    },
    setIncome({memberId, amount, currency}) {
      if (!memberById(memberId)) throw new Error(`unknown memberId: ${memberId}`)
      const assumed = currency === undefined
      const entry = ledger.addEntry({
        kind: 'income',
        category: 'salary',
        amount,
        currency: assumed ? baseCurrency : currency,
        memberId,
        mode: 'recurring',
        schedule: {frequency: 'monthly'},
      })
      if (assumed) assumedIds.add(entry.id)
      return entry
    },
    addExpense({category, amount, currency, mode, month, date, optional, approximate, note}) {
      if (!EXPENSE_CATEGORIES.includes(category)) throw new Error(`not an expense category: ${category}`)
      const assumed = currency === undefined
      const entryInput = {
        kind: 'expense',
        category,
        amount,
        currency: assumed ? baseCurrency : currency,
        mode: 'recurring',
      }
      if (mode === 'monthly') {
        entryInput.schedule = {frequency: 'monthly'}
      } else if (mode === 'annual') {
        if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error('annual expense requires month 1-12')
        entryInput.schedule = {frequency: 'annual', month}
      } else if (mode === 'one_off') {
        entryInput.mode = 'one_off'
        entryInput.date = date
      } else {
        throw new Error(`invalid mode: ${mode}`)
      }
      if (optional !== undefined) entryInput.optional = optional
      if (approximate !== undefined) entryInput.approximate = approximate
      if (note !== undefined) entryInput.note = note
      const entry = ledger.addEntry(entryInput)
      if (assumed) assumedIds.add(entry.id)
      return entry
    },
    addLoan(loan) {
      loanPayment(loan.principal, loan.annualRatePercent, loan.years)
      loans.push({...loan})
      return loan
    },
    addAsset(a) {
      const asset = {name: a.name, value: a.value, currency: a.currency}
      assets.push(asset)
      return asset
    },
    setBaseCurrency(c) {
      baseCurrency = c
      money = createMoney({baseCurrency, rates})
    },
    setRates(r) {
      rates = r
      money = createMoney({baseCurrency, rates})
    },
    getProfile() {
      return {
        baseCurrency,
        config,
        members: [...members],
        entries: ledger.entries().map(e => ({...e, currencyAssumed: assumedIds.has(e.id)})),
        loans: [...loans],
        assets: [...assets],
      }
    },
    audit() {
      const p = api.getProfile()
      const missing = []
      if (p.members.length === 0) missing.push({field: 'members', question: QUESTIONS.members})
      for (const m of p.members) {
        if (m.role !== 'self' && m.role !== 'spouse') continue
        const hasSalary = p.entries.some(e => e.kind === 'income' && e.category === 'salary' && e.memberId === m.id)
        if (!hasSalary) missing.push({field: 'income', memberId: m.id, question: QUESTIONS.income})
      }
      const expenses = p.entries.filter(e => e.kind === 'expense')
      if (expenses.length === 0) missing.push({field: 'expense', question: QUESTIONS.expense})
      for (const e of p.entries.filter(e => e.currencyAssumed)) {
        missing.push({field: 'currency_confirmation', entryId: e.id, question: QUESTIONS.currency_confirmation})
      }
      for (const e of expenses.filter(e => e.category === 'other')) {
        missing.push({field: 'expense_category', entryId: e.id, question: QUESTIONS.expense_category})
      }
      return {complete: missing.length === 0, missing}
    },
  }
  return api
}
