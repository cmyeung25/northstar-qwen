import test from 'node:test'
import assert from 'node:assert/strict'
import {createMember, ageAt, isSalaryActive, isEducationActive} from './members.mjs'

test('createMember valid with default role', () => {
  const m = createMember({id: 'm1', name: '本人', birthYear: 1990})
  assert.equal(m.id, 'm1')
  assert.equal(m.name, '本人')
  assert.equal(m.birthYear, 1990)
  assert.equal(m.role, 'other')
})

test('createMember explicit role', () => {
  assert.equal(createMember({id: 'm2', name: '太太', birthYear: 1992, role: 'spouse'}).role, 'spouse')
})

test('createMember rejects bad input', () => {
  assert.throws(() => createMember({name: 'x', birthYear: 1990})) // missing id
  assert.throws(() => createMember({id: 'm1', birthYear: 1990})) // missing name
  assert.throws(() => createMember({id: 'm1', name: '   ', birthYear: 1990})) // blank name
  assert.throws(() => createMember({id: 'Bad ID', name: 'x', birthYear: 1990})) // unsafe slug
  assert.throws(() => createMember({id: '1bad', name: 'x', birthYear: 1990})) // must start with letter
  assert.throws(() => createMember({id: 'm1', name: 'x', birthYear: '1990'}))
  assert.throws(() => createMember({id: 'm1', name: 'x', birthYear: 1800}))
  assert.throws(() => createMember({id: 'm1', name: 'x', birthYear: 25}))
  assert.throws(() => createMember({id: 'm1', name: 'x', birthYear: 1990, role: 'king'}))
})

test('ageAt', () => {
  const m = createMember({id: 'm1', name: 'x', birthYear: 1990})
  assert.equal(ageAt(m, 1990), 0)
  assert.equal(ageAt(m, 2026), 36)
  assert.throws(() => ageAt(m, 2026.5))
})

test('isSalaryActive default retirement age 65', () => {
  const m = createMember({id: 'm1', name: 'x', birthYear: 1961})
  assert.equal(isSalaryActive(m, 2025), true) // age 64
  assert.equal(isSalaryActive(m, 2026), false) // age 65
})

test('isSalaryActive custom retirementAge', () => {
  const m = createMember({id: 'm1', name: 'x', birthYear: 1961})
  assert.equal(isSalaryActive(m, 2020, {retirementAge: 60}), true) // age 59
  assert.equal(isSalaryActive(m, 2021, {retirementAge: 60}), false) // age 60
  assert.throws(() => isSalaryActive(m, 2026, {retirementAge: 0}))
})

test('isEducationActive default ages 3..17', () => {
  const m = createMember({id: 'm1', name: 'x', birthYear: 2020})
  assert.equal(isEducationActive(m, 2022), false) // age 2
  assert.equal(isEducationActive(m, 2023), true) // age 3
  assert.equal(isEducationActive(m, 2037), true) // age 17
  assert.equal(isEducationActive(m, 2038), false) // age 18
})

test('isEducationActive custom config and invalid config', () => {
  const m = createMember({id: 'm1', name: 'x', birthYear: 2020})
  assert.equal(isEducationActive(m, 2024, {educationStartAge: 4, educationEndAge: 22}), true) // age 4
  assert.equal(isEducationActive(m, 2023, {educationStartAge: 4, educationEndAge: 22}), false) // age 3 < 4
  assert.throws(() => isEducationActive(m, 2026, {educationStartAge: 10, educationEndAge: 5}))
})
