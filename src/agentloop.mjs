// src/agentloop.mjs
// Agent loop harness: provider adapter + tool registry + JSONL session store.
// Contract sources seen: docs/living/usage.md (registry.list()/dispatch() rethrows
// handler errors; provider.chat({messages, tools?}); session append) and the
// agentloop sprint acceptance (system prompt first, tool messages, stopReason).

export class AgentError extends Error {
  constructor(message) {
    super(message)
    this.name = 'AgentError'
  }
}

const DEFAULT_MAX_STEPS = 8

function errorMessage(err) {
  if (err instanceof Error && typeof err.message === 'string' && err.message !== '') return err.message
  return String(err)
}

function jsonContent(value) {
  if (value === undefined) return 'null'
  try {
    const text = JSON.stringify(value)
    return text === undefined ? 'null' : text
  } catch {
    return JSON.stringify({ error: 'tool result is not JSON-serializable' })
  }
}

/**
 * runAgent({provider, registry, systemPrompt, messages, store?, sessionId?, maxSteps?})
 * -> Promise<{stopReason: 'final'|'max_steps', steps: number, messages: Array>}.
 * steps counts provider.chat calls. Only messages appended by the loop are
 * persisted to store when both store and sessionId are supplied.
 */
export async function runAgent(options = {}) {
  const {
    provider,
    registry,
    systemPrompt,
    messages = [],
    store = null,
    sessionId = null,
    maxSteps = DEFAULT_MAX_STEPS,
  } = options || {}

  if (typeof systemPrompt !== 'string' || systemPrompt.trim() === '') {
    throw new AgentError('systemPrompt must be a non-empty string')
  }
  if (!provider || typeof provider.chat !== 'function') {
    throw new AgentError('provider.chat must be a function')
  }
  if (!registry || typeof registry.list !== 'function' || typeof registry.dispatch !== 'function') {
    throw new AgentError('registry must expose list() and dispatch()')
  }
  if (!Number.isInteger(maxSteps) || maxSteps < 0) {
    throw new AgentError('maxSteps must be a non-negative integer')
  }
  if (!Array.isArray(messages)) {
    throw new AgentError('messages must be an array')
  }

  const history = messages.slice()
  const tools = registry.list()
  let steps = 0
  let stopReason = 'max_steps'

  const append = (message) => {
    history.push(message)
    if (store && sessionId) store.append(sessionId, message)
    return message
  }

  for (let step = 1; step <= maxSteps; step += 1) {
    steps += 1
    const reply = await provider.chat({
      messages: [{ role: 'system', content: systemPrompt }, ...history],
      tools,
    })

    const content = reply && typeof reply.content === 'string' ? reply.content : null
    const toolCalls = reply && Array.isArray(reply.toolCalls) ? reply.toolCalls : []

    if (toolCalls.length === 0) {
      append({ role: 'assistant', content })
      stopReason = 'final'
      break
    }

    append({ role: 'assistant', content, toolCalls })

    for (let i = 0; i < toolCalls.length; i += 1) {
      const call = toolCalls[i] || {}
      const id = call.id !== undefined && call.id !== null ? String(call.id) : `call_${step}_${i}`
      let payload
      try {
        if (typeof call.name !== 'string' || call.name === '') {
          throw new AgentError('tool call is missing a name')
        }
        payload = registry.dispatch({ name: call.name, arguments: call.arguments ?? {} })
      } catch (err) {
        payload = { error: errorMessage(err) }
      }
      append({ role: 'tool', tool_call_id: id, content: jsonContent(payload) })
    }
  }

  return { stopReason, steps, messages: history }
}

export default runAgent
