import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createSessionStore, SessionError} from './session.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ns-session-'))

test('append and load round trip in order', () => {
  const store = createSessionStore({dir: tmp()})
  const a = store.append('s-1', {role: 'user', content: '你好'})
  const b = store.append('s-1', {role: 'assistant', content: 'hi', toolCalls: [{id: 'c1', name: 'echo', arguments: {}}]})
  assert.equal(a.seq, 1)
  assert.equal(b.seq, 2)
  assert.deepEqual(store.load('s-1'), [
    {seq: 1, role: 'user', content: '你好'},
    {seq: 2, role: 'assistant', content: 'hi', toolCalls: [{id: 'c1', name: 'echo', arguments: {}}]},
  ])
})

test('tool message fields persist', () => {
  const store = createSessionStore({dir: tmp()})
  store.append('s-1', {role: 'tool', tool_call_id: 'c1', content: '{"ok":1}'})
  assert.deepEqual(store.load('s-1')[0], {seq: 1, role: 'tool', tool_call_id: 'c1', content: '{"ok":1}'})
})

test('load missing session returns empty', () => {
  const store = createSessionStore({dir: tmp()})
  assert.deepEqual(store.load('ghost'), [])
})

test('invalid session id throws', () => {
  const store = createSessionStore({dir: tmp()})
  assert.throws(() => store.append('Bad ID!', {role: 'user', content: 'x'}), SessionError)
  assert.throws(() => store.load('../etc'), SessionError)
})

test('invalid role throws', () => {
  const store = createSessionStore({dir: tmp()})
  assert.throws(() => store.append('s-1', {role: 'king', content: 'x'}), SessionError)
})

test('listSessions sorted', () => {
  const dir = tmp()
  fs.writeFileSync(path.join(dir, 'b-1.jsonl'), '')
  fs.writeFileSync(path.join(dir, 'a-1.jsonl'), '')
  const store = createSessionStore({dir})
  assert.deepEqual(store.listSessions(), ['a-1', 'b-1'])
})

test('corrupt line throws', () => {
  const dir = tmp()
  fs.writeFileSync(path.join(dir, 's-1.jsonl'), '{"seq":1,"role":"user","content":"x"}\nnotjson\n')
  const store = createSessionStore({dir})
  assert.throws(() => store.load('s-1'), SessionError)
})

test('seq continues after reopening existing file', () => {
  const dir = tmp()
  const s1 = createSessionStore({dir})
  s1.append('s-1', {role: 'user', content: 'a'})
  const s2 = createSessionStore({dir})
  const e = s2.append('s-1', {role: 'user', content: 'b'})
  assert.equal(e.seq, 2)
})
