export function createToolRegistry(options = {}) {
  const {onCall} = options
  const tools = new Map()
  const entries = []

  function register(tool) {
    const {name, description, parameters, handler} = tool || {}
    if (typeof name !== 'string' || name.trim() === '') {
      throw Error('Tool name must be a non-empty string')
    }
    if (tools.has(name)) {
      throw Error(`Duplicate tool: ${name}`)
    }
    if (typeof handler !== 'function') {
      throw Error(`Tool ${name} must have a function handler`)
    }
    tools.set(name, {name, description, parameters, handler})
  }

  function list() {
    return [...tools.values()].map(({name, description, parameters}) => ({
      name,
      description,
      parameters,
    }))
  }

  function dispatch({name, arguments: args} = {}) {
    const tool = tools.get(name)
    if (!tool) {
      return log({name, arguments: args, ok: false, error: `Unknown tool: ${name}`})
    }
    if (args === null || typeof args !== 'object' || Array.isArray(args)) {
      return log({name, arguments: args, ok: false, error: 'Arguments must be an object'})
    }
    const required = (tool.parameters && tool.parameters.required) || []
    for (const key of required) {
      if (!(key in args)) {
        return log({name, arguments: args, ok: false, error: `Missing argument: ${key}`})
      }
    }
    try {
      const result = tool.handler(args)
      return log({name, arguments: args, ok: true, result})
    } catch (e) {
      return log({name, arguments: args, ok: false, error: e.message})
    }
  }

  function log(partial) {
    const full = {seq: entries.length + 1, ...partial}
    entries.push(full)
    if (typeof onCall === 'function') onCall(full)
    if (!full.ok) throw Error(full.error)
    return full.result
  }

  return {register, list, dispatch, entries}
}
