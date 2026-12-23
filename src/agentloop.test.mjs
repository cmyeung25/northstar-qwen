import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {runAgent} from './agentloop.mjs'
import {createToolRegistry} from './toolregistry.mjs'
import {createSessionStore} from './session.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ns-agent-'))

function fakeProvider(script) {
  const calls = []
  return {
    calls,
    chat: async ({messages, tools}) => {
      calls.push({messages, tools})
      return script.shift()
    },
  }
}

function echoRegistry() {
  const r = createToolRegistry()
  r.register({name: 'echo', description: 'd', parameters: {required: ['x']}, handler: (a) => ({echo: a.x})})
  r.register({name: 'boom', description: 'd', parameters: {}, handler: () => {
    throw Error('boom')
  }})
  return r
}

test('tool call loop: dispatch, feed result, final answer', async () => {
  const provider = fakeProvider([
    {content: null, toolCalls: [{id: 'c1', name: 'echo', arguments: {x: 5}}]},
    {content: 'done', toolCalls: []},
  ])
  const store = createSessionStore({dir: tmp()})
  const res = await runAgent({provider, registry: echoRegistry(), systemPrompt: 'S', messages: [{role: 'user', content: 'q'}], store, sessionId: 'ag-1'})
  assert.equal(res.stopReason, 'final')
  assert.equal(res.steps, 2)
  assert.deepEqual(res.messages.map(m => m.role), ['user', 'assistant', 'tool', 'assistant'])
  assert.equal(res.messages[2].content, '{"echo":5}')
  assert.equal(res.messages[2].tool_call_id, 'c1')
  assert.equal(res.messages[3].content, 'done')
  assert.deepEqual(provider.calls[0].tools.map(t => t.name), ['echo', 'boom'])
  assert.equal(provider.calls[1].messages[0].role, 'system')
  assert.equal(provider.calls[1].messages[0].content, 'S')
  const stored = store.load('ag-1')
  assert.deepEqual(stored.map(m => m.role), ['assistant', 'tool', 'assistant'])
})

test('tool error is fed back and loop continues', async () => {
  const provider = fakeProvider([
    {content: null, toolCalls: [{id: 'c1', name: 'boom', arguments: {}}]},
    {content: 'recovered', toolCalls: []},
  ])
  const res = await runAgent({provider, registry: echoRegistry(), systemPrompt: 'S', messages: [{role: 'user', content: 'q'}]})
  assert.equal(res.stopReason, 'final')
  assert.equal(res.messages[2].content, '{"error":"boom"}')
})

test('maxSteps stops the loop', async () => {
  const tool = {content: null, toolCalls: [{id: 'c1', name: 'echo', arguments: {x: 1}}]}
  const provider = fakeProvider([tool, tool, tool])
  const res = await runAgent({provider, registry: echoRegistry(), systemPrompt: 'S', messages: [{role: 'user', content: 'q'}], maxSteps: 2})
  assert.equal(res.stopReason, 'max_steps')
  assert.equal(res.steps, 2)
  assert.equal(provider.calls.length, 2)
})

test('immediate final answer', async () => {
  const provider = fakeProvider([{content: 'hi', toolCalls: []}])
  const res = await runAgent({provider, registry: echoRegistry(), systemPrompt: 'S', messages: [{role: 'user', content: 'q'}]})
  assert.equal(res.stopReason, 'final')
  assert.equal(res.steps, 1)
  assert.equal(res.messages.at(-1).content, 'hi')
})

test('missing system prompt throws', async () => {
  const provider = fakeProvider([])
  await assert.rejects(() => runAgent({provider, registry: echoRegistry(), systemPrompt: '', messages: [{role: 'user', content: 'q'}]}))
})
