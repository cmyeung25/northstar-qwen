import test from 'node:test'
import assert from 'node:assert/strict'
import {createProvider, parseReactToolCall, ProviderError} from './provider.mjs'

test('chat builds OpenAI-compatible request and normalizes response', async () => {
  let captured = null
  const transport = async (url, init) => {
    captured = {url, init}
    return {choices: [{message: {content: 'ok', tool_calls: [{id: 'c1', function: {name: 'echo', arguments: '{"x":5}'}}]}}]}
  }
  const provider = createProvider({baseUrl: 'https://x.test/v1', model: 'qwen4', apiKey: 'k', transport})
  const res = await provider.chat({messages: [{role: 'user', content: 'hi'}], tools: [{type: 'function'}]})
  assert.equal(captured.url, 'https://x.test/v1/chat/completions')
  assert.equal(captured.init.method, 'POST')
  assert.equal(captured.init.headers['content-type'], 'application/json')
  assert.equal(captured.init.headers.authorization, 'Bearer k')
  assert.deepEqual(JSON.parse(captured.init.body), {model: 'qwen4', messages: [{role: 'user', content: 'hi'}], tools: [{type: 'function'}]})
  assert.deepEqual(res, {content: 'ok', toolCalls: [{id: 'c1', name: 'echo', arguments: {x: 5}}]})
})

test('chat omits tools when empty and handles plain text', async () => {
  let body = null
  const transport = async (url, init) => {
    body = JSON.parse(init.body)
    return {choices: [{message: {content: 'hello'}}]}
  }
  const provider = createProvider({baseUrl: 'https://x.test/v1', model: 'qwen4', transport})
  const res = await provider.chat({messages: [{role: 'user', content: 'hi'}]})
  assert.equal('tools' in body, false)
  assert.deepEqual(res, {content: 'hello', toolCalls: []})
})

test('chat throws on malformed response or arguments', async () => {
  const bad = createProvider({baseUrl: 'https://x.test/v1', model: 'qwen4', transport: async () => ({choices: []})})
  await assert.rejects(() => bad.chat({messages: []}), ProviderError)
  const badArgs = createProvider({
    baseUrl: 'https://x.test/v1',
    model: 'qwen4',
    transport: async () => {
      return {choices: [{message: {tool_calls: [{id: 'c', function: {name: 't', arguments: '{"a":}'}}]}}]}
    },
  })
  await assert.rejects(() => badArgs.chat({messages: []}), ProviderError)
})

test('no apiKey means no authorization header', async () => {
  let init = null
  const transport = async (url, i) => {
    init = i
    return {choices: [{message: {content: 'x'}}]}
  }
  const provider = createProvider({baseUrl: 'https://x.test/v1', model: 'qwen4', transport})
  await provider.chat({messages: []})
  assert.equal('authorization' in init.headers, false)
})

test('parseReactToolCall extracts first tool block', () => {
  const text = 'thinking...\n```tool\n{"name":"echo","arguments":{"x":5}}\n```'
  assert.deepEqual(parseReactToolCall(text), {name: 'echo', arguments: {x: 5}})
  assert.equal(parseReactToolCall('no block here'), null)
  assert.throws(() => parseReactToolCall('```tool\nnot json\n```'), ProviderError)
  assert.throws(() => parseReactToolCall('```tool\n{"arguments":{}}\n```'), ProviderError) // missing name
})
