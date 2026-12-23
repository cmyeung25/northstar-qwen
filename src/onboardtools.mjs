export function registerOnboardTools({registry, profile}) {
  let memberCount = 0

  const entryIdOf = (entry) => {
    const id = entry && (entry.entry_id ?? entry.id)
    return id || `e${profile.getProfile().entries.length}`
  }

  registry.register({
    name: 'add_member',
    description: 'Add a family member with a deterministic id (m1, m2, ...).',
    parameters: {
      type: 'object',
      properties: {
        name: {type: 'string', description: 'Member name'},
        birth_year: {type: 'integer', description: 'Birth year'},
        role: {type: 'string', description: 'Role, e.g. self or spouse'}
      },
      required: ['name', 'birth_year']
    },
    handler: (args) => {
      const id = `m${memberCount + 1}`
      const input = {id, name: args.name, birthYear: args.birth_year}
      if (args.role !== undefined) input.role = args.role
      profile.addMember(input)
      memberCount += 1
      return {id, name: args.name}
    }
  })

  registry.register({
    name: 'set_income',
    description: 'Record a member income; omitted currency defaults to base and is flagged assumed.',
    parameters: {
      type: 'object',
      properties: {
        member_id: {type: 'string', description: 'Member id'},
        amount: {type: 'number', description: 'Income amount'},
        currency: {type: 'string', description: 'Currency code; defaults to base'}
      },
      required: ['member_id', 'amount']
    },
    handler: (args) => {
      const input = {memberId: args.member_id, amount: args.amount}
      if (args.currency !== undefined) input.currency = args.currency
      const entry = profile.setIncome(input)
      return {entry_id: entryIdOf(entry)}
    }
  })

  registry.register({
    name: 'add_expense',
    description: 'Record an expense for a category on a monthly, annual or one-off schedule.',
    parameters: {
      type: 'object',
      properties: {
        category: {type: 'string', description: 'Expense category'},
        amount: {type: 'number', description: 'Expense amount'},
        mode: {type: 'string', enum: ['monthly', 'annual', 'one_off'], description: 'Schedule mode'},
        currency: {type: 'string'},
        month: {type: 'integer'},
        date: {type: 'object', description: 'One-off date {year, month}'},
        optional: {type: 'boolean'},
        approximate: {type: 'boolean'}
      },
      required: ['category', 'amount', 'mode']
    },
    handler: (args) => {
      const input = {category: args.category, amount: args.amount, mode: args.mode}
      if (args.currency !== undefined) input.currency = args.currency
      if (args.month !== undefined) input.month = args.month
      if (args.date !== undefined) input.date = args.date
      if (args.optional !== undefined) input.optional = args.optional
      if (args.approximate !== undefined) input.approximate = args.approximate
      const entry = profile.addExpense(input)
      return {entry_id: entryIdOf(entry)}
    }
  })

  registry.register({
    name: 'add_loan',
    description: 'Add a loan with amortization inputs.',
    parameters: {
      type: 'object',
      properties: {
        start: {type: 'object', description: 'Start {year, month}'},
        principal: {type: 'number', description: 'Loan principal'},
        annualRatePercent: {type: 'number', description: 'Annual rate in percent'},
        years: {type: 'number', description: 'Term in years'}
      },
      required: ['start', 'principal', 'annualRatePercent', 'years']
    },
    handler: (args) => {
      profile.addLoan({
        start: args.start,
        principal: args.principal,
        annualRatePercent: args.annualRatePercent,
        years: args.years
      })
      return {ok: true}
    }
  })

  registry.register({
    name: 'add_asset',
    description: 'Add an asset with its value and currency.',
    parameters: {
      type: 'object',
      properties: {
        name: {type: 'string', description: 'Asset name'},
        value: {type: 'number', description: 'Asset value'},
        currency: {type: 'string', description: 'Currency code'}
      },
      required: ['name', 'value']
    },
    handler: (args) => {
      const input = {name: args.name, value: args.value}
      if (args.currency !== undefined) input.currency = args.currency
      profile.addAsset(input)
      const result = {name: args.name, value: args.value}
      if (args.currency !== undefined) result.currency = args.currency
      return result
    }
  })

  registry.register({
    name: 'set_base_currency',
    description: 'Set the profile base currency.',
    parameters: {
      type: 'object',
      properties: {code: {type: 'string', description: 'Currency code'}},
      required: ['code']
    },
    handler: (args) => {
      profile.setBaseCurrency(args.code)
      return {baseCurrency: args.code}
    }
  })

  registry.register({
    name: 'get_profile',
    description: 'Return the current family profile.',
    parameters: {type: 'object', properties: {}, required: []},
    handler: () => profile.getProfile()
  })

  registry.register({
    name: 'audit_profile',
    description: 'Audit the profile and return missing-data questions instead of inventing numbers.',
    parameters: {type: 'object', properties: {}, required: []},
    handler: () => profile.audit()
  })
}
