export class ProviderError extends Error {
  constructor(message, cause) {
    super(message)
    this.name = 'ProviderError'
    if (cause !== undefined) this.cause = cause
  }
}

const joinUrl = (baseUrl, path) => `${String(baseUrl).replace(/\/+$/, '')}${path}`

const parseArguments = (raw, id) => {
  if (raw === undefined || raw === null || raw === '') return {}
  if (typeof raw === 'object') return raw
  if (typeof raw !== 'string') throw new ProviderError(`tool call ${id ?? ''} has non-string arguments`)
  try {
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ProviderError(`tool call ${id ?? ''} arguments are not an object`)
    }
    return parsed
  } catch (err) {
    if (err instanceof ProviderError) throw err
    throw new ProviderError(`invalid tool call arguments JSON: ${err.message}`, err)
  }
}

// Wire normalization for the OpenAI-compatible tools array. Registry-style
// definitions ({name, description, parameters}) are wrapped as
// {type:'function', function:{...}}; entries that already carry a type pass
// through unchanged. The caller's array and objects are never mutated.
const toWireTool = (tool) => {
  if (!tool || typeof tool !== 'object' || Array.isArray(tool)) return tool
  if (tool.type !== undefined) return tool
  if (typeof tool.name !== 'string' || tool.name === '') return tool
  const fn = {}
  for (const key of Object.keys(tool)) fn[key] = tool[key]
  return {type: 'function', function: fn}
}

export function createProvider({baseUrl, model, apiKey, transport = fetch} = {}) {
  if (typeof transport !== 'function') throw new ProviderError('transport must be a function')

  async function chat({messages, tools} = {}) {
    const payload = {model, messages}
    if (Array.isArray(tools) && tools.length > 0) payload.tools = tools.map(toWireTool)

    const headers = {'content-type': 'application/json'}
    if (apiKey) headers.authorization = `Bearer ${apiKey}`

    let data
    try {
      const res = await transport(joinUrl(baseUrl, '/chat/completions'), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      })
      data = res && typeof res.json === 'function' ? await res.json() : res
    } catch (err) {
      throw new ProviderError(`chat request failed: ${err.message}`, err)
    }

    const message = data && Array.isArray(data.choices) && data.choices[0] && data.choices[0].message
    if (!message) throw new ProviderError('malformed response: missing choices[0].message')

    const rawCalls = Array.isArray(message.tool_calls) ? message.tool_calls : []
    const toolCalls = rawCalls.map((call) => {
      const fn = (call && call.function) || {}
      return {
        id: call && call.id !== undefined ? call.id : undefined,
        name: fn.name,
        arguments: parseArguments(fn.arguments, call && call.id),
      }
    })

    return {content: message.content === undefined || message.content === null ? '' : message.content, toolCalls}
  }

  return {chat}
}

const FENCE = /```tool[ \t]*\r?\n([\s\S]*?)```/

export function parseReactToolCall(text) {
  if (typeof text !== 'string') return null
  const match = FENCE.exec(text)
  if (!match) return null
  let parsed
  try {
    parsed = JSON.parse(match[1])
  } catch (err) {
    throw new ProviderError(`malformed tool block: ${err.message}`, err)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ProviderError('malformed tool block: expected an object')
  }
  if (typeof parsed.name !== 'string' || parsed.name === '') {
    throw new ProviderError('malformed tool block: missing name')
  }
  const args = parsed.arguments
  if (args === undefined || args === null) return {name: parsed.name, arguments: {}}
  if (typeof args !== 'object' || Array.isArray(args)) {
    throw new ProviderError('malformed tool block: arguments must be an object')
  }
  return {name: parsed.name, arguments: args}
}
