import test from 'node:test'
import assert from 'node:assert/strict'
import {createToolRegistry} from './toolregistry.mjs'

test('register, list and dispatch', () => {
  const r = createToolRegistry()
  const parameters = {type: 'object', properties: {x: {type: 'number'}}, required: ['x']}
  r.register({name: 'echo', description: 'echo back', parameters, handler: (a) => ({echo: a.x})})
  assert.deepEqual(r.list(), [{name: 'echo', description: 'echo back', parameters}])
  assert.deepEqual(r.dispatch({name: 'echo', arguments: {x: 5}}), {echo: 5})
})

test('duplicate register throws', () => {
  const r = createToolRegistry()
  const tool = {name: 't', description: 'd', parameters: {}, handler: () => 1}
  r.register(tool)
  assert.throws(() => r.register({...tool}))
})

test('dispatch validates name and arguments', () => {
  const r = createToolRegistry()
  r.register({name: 't', description: 'd', parameters: {required: ['a']}, handler: (x) => x})
  assert.throws(() => r.dispatch({name: 'nope', arguments: {}}), /Unknown tool/)
  assert.throws(() => r.dispatch({name: 't', arguments: {}}), /Missing argument/)
  assert.throws(() => r.dispatch({name: 't', arguments: null}))
  assert.throws(() => r.dispatch({name: 't', arguments: 'x'}))
})

test('dispatch logs success and failure entries', () => {
  const r = createToolRegistry()
  r.register({name: 'ok', description: 'd', parameters: {}, handler: () => 'fine'})
  r.register({name: 'bad', description: 'd', parameters: {}, handler: () => {
    throw Error('boom')
  }})
  r.dispatch({name: 'ok', arguments: {}})
  assert.throws(() => r.dispatch({name: 'bad', arguments: {}}), /boom/)
  assert.deepEqual(r.entries, [
    {seq: 1, name: 'ok', arguments: {}, ok: true, result: 'fine'},
    {seq: 2, name: 'bad', arguments: {}, ok: false, error: 'boom'},
  ])
})

test('unknown tool dispatch is logged as failure', () => {
  const r = createToolRegistry()
  assert.throws(() => r.dispatch({name: 'ghost', arguments: {}}))
  assert.equal(r.entries.length, 1)
  assert.equal(r.entries[0].ok, false)
})

test('onCall sink receives every dispatch', () => {
  const seen = []
  const r = createToolRegistry({onCall: (e) => seen.push(e.name)})
  r.register({name: 't', description: 'd', parameters: {}, handler: () => 1})
  r.dispatch({name: 't', arguments: {}})
  assert.throws(() => r.dispatch({name: 'x', arguments: {}}))
  assert.deepEqual(seen, ['t', 'x'])
})
