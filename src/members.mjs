const ID_PATTERN = /^[a-z][a-z0-9-]{0,49}$/
const ROLES = ['self', 'spouse', 'child', 'dependent', 'other']

const DEFAULTS = {
  retirementAge: 65,
  educationStartAge: 3,
  educationEndAge: 18
}

function assertInteger(value, field) {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new TypeError(`${field} must be an integer, received ${String(value)}`)
  }
}

function assertPositiveInteger(value, field) {
  assertInteger(value, field)
  if (value <= 0) {
    throw new RangeError(`${field} must be a positive integer, received ${value}`)
  }
}

function requireMember(member) {
  if (member === null || typeof member !== 'object' || typeof member.birthYear !== 'number') {
    throw new TypeError('member must be a member object created by createMember')
  }
}

export function createMember(input) {
  if (input === null || typeof input !== 'object') {
    throw new TypeError('member input must be an object')
  }

  const {id, name, birthYear, role = 'other'} = input

  if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
    throw new RangeError(`id must match ${ID_PATTERN}, received ${String(id)}`)
  }

  if (typeof name !== 'string' || name.trim() === '') {
    throw new TypeError(`name must be a non-blank string, received ${String(name)}`)
  }

  assertInteger(birthYear, 'birthYear')
  if (birthYear < 1900 || birthYear > 2200) {
    throw new RangeError(`birthYear must be between 1900 and 2200, received ${birthYear}`)
  }

  if (typeof role !== 'string' || !ROLES.includes(role)) {
    throw new RangeError(`role must be one of ${ROLES.join(', ')}, received ${String(role)}`)
  }

  return {id, name, birthYear, role}
}

export function ageAt(member, year) {
  requireMember(member)
  assertInteger(year, 'year')
  return year - member.birthYear
}

export function isSalaryActive(member, year, config = {}) {
  requireMember(member)
  const options = config === null || typeof config !== 'object' ? {} : config
  const retirementAge = options.retirementAge === undefined
    ? DEFAULTS.retirementAge
    : options.retirementAge
  assertPositiveInteger(retirementAge, 'retirementAge')
  return ageAt(member, year) < retirementAge
}

export function isEducationActive(member, year, config = {}) {
  requireMember(member)
  const options = config === null || typeof config !== 'object' ? {} : config
  const start = options.educationStartAge === undefined
    ? DEFAULTS.educationStartAge
    : options.educationStartAge
  const end = options.educationEndAge === undefined
    ? DEFAULTS.educationEndAge
    : options.educationEndAge
  assertInteger(start, 'educationStartAge')
  assertInteger(end, 'educationEndAge')
  if (start >= end) {
    throw new RangeError(`educationStartAge (${start}) must be less than educationEndAge (${end})`)
  }
  const age = ageAt(member, year)
  return age >= start && age < end
}
