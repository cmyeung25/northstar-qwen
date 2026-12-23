import path from 'node:path'
import {pathToFileURL} from 'node:url'

export class CliError extends Error {
  constructor(message) {
    super(message)
    this.name = 'CliError'
  }
}

const USAGE = [
  'Usage: cli.mjs --mode once --message <text> [--session <safe-slug>]',
  '',
  'Options:',
  '  --mode <mode>         Run mode. Supported: once',
  '  --message <text>      User message (required for --mode once)',
  '  --session <slug>      Session id: letters, digits, dot, underscore, hyphen',
  '  --help, -h            Show this help and exit (provider is never called)',
  '',
  'Environment (program mode):',
  '  NS_PROVIDER_BASE_URL  OpenAI-compatible base URL (default https://qwen4.localhost:1355/v1)',
  '  NS_PROVIDER_MODEL     Model name (default qwen4)',
  '  NS_PROVIDER_API_KEY   Optional API key',
].join('\n')

const SESSION_SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const DEFAULT_BASE_URL = 'https://qwen4.localhost:1355/v1'
const DEFAULT_MODEL = 'qwen4'
const DEFAULT_SESSION_DIR = '.agile/sessions'
const MISSING_SESSION_RE = /ENOENT|no such file|not found|does not exist|missing/i

function parseArgs(argv) {
  if (!Array.isArray(argv)) throw new CliError('argv must be an array of strings')
  const parsed = {help: false, mode: null, message: null, session: null}
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (typeof arg !== 'string') throw new CliError(`Invalid argument: ${String(arg)}`)
    if (arg === '--help' || arg === '-h') {
      parsed.help = true
      continue
    }
    if (!arg.startsWith('--')) throw new CliError(`Unknown argument: ${arg}`)
    const body = arg.slice(2)
    const eq = body.indexOf('=')
    const key = eq === -1 ? body : body.slice(0, eq)
    if (key !== 'mode' && key !== 'message' && key !== 'session') throw new CliError(`Unknown flag: ${arg}`)
    let value = eq === -1 ? undefined : body.slice(eq + 1)
    if (value === undefined) {
      const next = argv[i + 1]
      if (next === undefined || (typeof next === 'string' && next.startsWith('--'))) {
        throw new CliError(`Missing value for --${key}`)
      }
      value = next
      i += 1
    }
    parsed[key] = value
  }
  return parsed
}

function requireStore(platform) {
  const store = platform.store
  if (!store || typeof store !== 'object') {
    throw new CliError('platform.store is required when --session is given')
  }
  if (typeof store.load !== 'function') {
    throw new CliError('session store does not support loading messages')
  }
  if (typeof store.append !== 'function') {
    throw new CliError('session store does not support appending messages')
  }
  return store
}

// Phase 21.2 session restore (acceptance 4). CLI-side contract only:
//   1. platform.store.load(sessionId) returns prior messages; they become the
//      history passed to platform.onboard before the new user message.
//   2. The new user message is appended to the store exactly once.
//   3. The same sessionId is handed to platform.onboard. Reloading the
//      profile snapshot for that sessionId (so get_profile returns members and
//      entries written on earlier turns) is the platform's responsibility;
//      src/platform.mjs is not supplied here, so that reload is not verified
//      by this file (bug cli-3). The CLI never invents profile data and never
//      defaults missing amounts to zero (docs/product-brief.md).
async function loadHistory(store, sessionId) {
  let loaded
  try {
    loaded = await store.load(sessionId)
  } catch (err) {
    if (MISSING_SESSION_RE.test(String(err?.message ?? err))) return []
    throw err
  }
  if (loaded === undefined || loaded === null) return []
  if (!Array.isArray(loaded)) {
    throw new CliError(`platform.store.load("${sessionId}") must return an array of messages`)
  }
  return loaded.filter((message) => message && typeof message === 'object' && typeof message.role === 'string')
}

async function appendMessages(store, sessionId, messages) {
  for (const message of messages) {
    await store.append(sessionId, message)
  }
}

async function restoreSession(store, sessionId, incoming) {
  const history = await loadHistory(store, sessionId)
  await appendMessages(store, sessionId, incoming)
  return [...history, ...incoming]
}

export async function runCli({argv = [], provider, platform, log} = {}) {
  const chunks = []
  const sink = typeof log === 'function' ? log : (text) => { process.stdout.write(`${text}\n`) }
  const emit = (text) => {
    chunks.push(text)
    sink(text)
  }
  const parsed = parseArgs(argv)
  if (parsed.help) {
    emit(USAGE)
    return {exitCode: 0, output: chunks.join('\n'), messages: []}
  }
  if (parsed.mode !== 'once') {
    throw new CliError(parsed.mode === null ? 'Missing --mode (supported: once)' : `Unknown mode: ${parsed.mode}`)
  }
  if (parsed.message === null || String(parsed.message).trim() === '') throw new CliError('Missing --message')
  if (parsed.session !== null && !SESSION_SLUG_RE.test(parsed.session)) {
    throw new CliError(`Invalid session id: ${parsed.session}`)
  }
  if (!platform || typeof platform.onboard !== 'function') throw new CliError('platform with onboard() is required')
  if (!provider || typeof provider.chat !== 'function') throw new CliError('provider with chat() is required')

  const incoming = [{role: 'user', content: parsed.message}]
  let messages = incoming
  if (parsed.session !== null) {
    const store = requireStore(platform)
    messages = await restoreSession(store, parsed.session, incoming)
  }
  // Phase 21.2 defect regression: record the incoming history length before the
  // call so emission covers only this turn's messages. Restored prior-turn
  // history must never be re-emitted on a resumed session.
  const incomingLength = messages.length
  const result = await platform.onboard({provider, messages, sessionId: parsed.session ?? undefined})
  const finalMessages = Array.isArray(result?.messages) ? result.messages : messages
  for (const message of finalMessages.slice(incomingLength)) {
    if (message && message.role === 'assistant' && typeof message.content === 'string' && message.content !== '') {
      emit(message.content)
    }
  }
  return {exitCode: 0, output: chunks.join('\n'), messages: finalMessages}
}

async function createProviderFromEnv(env = process.env) {
  const baseUrl = env.NS_PROVIDER_BASE_URL || DEFAULT_BASE_URL
  const model = env.NS_PROVIDER_MODEL || DEFAULT_MODEL
  const mod = await import('./provider.mjs')
  const factory = mod.createProvider ?? mod.createOpenAiProvider ?? mod.createLLMProvider ?? mod.createChatProvider ?? mod.default
  if (typeof factory !== 'function') throw new CliError('src/provider.mjs does not export a provider factory')
  const provider = await factory({baseUrl, baseURL: baseUrl, model, apiKey: env.NS_PROVIDER_API_KEY})
  if (!provider || typeof provider.chat !== 'function') throw new CliError('provider factory did not return a chat provider')
  return provider
}

async function main() {
  const argv = process.argv.slice(2)
  const wantsHelp = argv.includes('--help') || argv.includes('-h')
  const provider = wantsHelp ? undefined : await createProviderFromEnv()
  const {createPlatform} = await import('./platform.mjs')
  const platform = createPlatform({sessionDir: DEFAULT_SESSION_DIR})
  const res = await runCli({argv, provider, platform})
  if (typeof res.exitCode === 'number' && res.exitCode !== 0) process.exitCode = res.exitCode
}

const isDirectRun = (() => {
  const entry = process.argv?.[1]
  if (!entry) return false
  try {
    return import.meta.url === pathToFileURL(path.resolve(entry)).href
  } catch {
    return false
  }
})()

if (isDirectRun) {
  main().catch((err) => {
    process.stderr.write(`${err?.message ?? err}\n`)
    process.exitCode = 1
  })
}