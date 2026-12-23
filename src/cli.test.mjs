import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {runCli} from './cli.mjs'
import {createPlatform} from './platform.mjs'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ns-cli-'))
const platform = () => createPlatform({sessionDir: tmp()})

test('once mode runs agent, prints output and persists session', async () => {
  const plat = platform()
  const provider = {chat: async () => ({content: '已幫你記錄。', toolCalls: []})}
  const res = await runCli({argv: ['--mode', 'once', '--message', '屋企有兩個人', '--session', 'cli-1'], provider, platform: plat})
  assert.equal(res.exitCode, 0)
  assert.ok(res.output.includes('已幫你記錄。'))
  const stored = plat.store.load('cli-1')
  assert.deepEqual(stored.map(m => m.role), ['user', 'assistant'])
  assert.equal(stored[0].content, '屋企有兩個人')
})

test('help mode never calls provider', async () => {
  const provider = {chat: async () => {
    throw Error('should not call')
  }}
  const res = await runCli({argv: ['--help'], provider, platform: platform()})
  assert.equal(res.exitCode, 0)
  assert.ok(res.output.length > 0)
})

test('invalid arguments throw', async () => {
  const provider = {chat: async () => ({content: 'x', toolCalls: []})}
  await assert.rejects(() => runCli({argv: ['--mode', 'once'], provider, platform: platform()})) // missing message
  await assert.rejects(() => runCli({argv: ['--bogus'], provider, platform: platform()})) // unknown flag
  await assert.rejects(() => runCli({argv: ['--mode', 'bogus', '--message', 'x'], provider, platform: platform()})) // unknown mode
  await assert.rejects(() => runCli({argv: ['--mode', 'once', '--message', 'x', '--session', 'Bad ID!'], provider, platform: platform()})) // bad session
})

test('tool-calling flow prints final and stores tool messages', async () => {
  const plat = platform()
  let n = 0
  const provider = {chat: async () => {
    n++
    if (n === 1) return {content: null, toolCalls: [{id: 'c1', name: 'audit_profile', arguments: {}}]}
    return {content: 'Profile 未完成，請補充。', toolCalls: []}
  }}
  const res = await runCli({argv: ['--mode', 'once', '--message', '你好', '--session', 'cli-2'], provider, platform: plat})
  assert.equal(res.exitCode, 0)
  assert.ok(res.output.includes('Profile 未完成'))
  const roles = plat.store.load('cli-2').map(m => m.role)
  assert.deepEqual(roles, ['user', 'assistant', 'tool', 'assistant'])
})
