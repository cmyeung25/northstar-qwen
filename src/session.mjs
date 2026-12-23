import fs from 'node:fs'
import path from 'node:path'

const ID_RE = /^[a-z][a-z0-9-]{0,49}$/
const ROLES = new Set(['system', 'user', 'assistant', 'tool'])

export class SessionError extends Error {
  constructor(message, options) {
    super(message, options)
    this.name = 'SessionError'
  }
}

function assertSessionId(sessionId) {
  if (typeof sessionId !== 'string' || !ID_RE.test(sessionId)) {
    throw new SessionError(`invalid session id: ${String(sessionId)}`)
  }
}

function assertRole(role) {
  if (!ROLES.has(role)) {
    throw new SessionError(`invalid role: ${String(role)}`)
  }
}

export function createSessionStore({dir} = {}) {
  if (typeof dir !== 'string' || dir.length === 0) {
    throw new SessionError('createSessionStore requires a dir')
  }

  const fileFor = (sessionId) => path.join(dir, `${sessionId}.jsonl`)

  function readLines(sessionId) {
    const file = fileFor(sessionId)
    if (!fs.existsSync(file)) return []
    let text
    try {
      text = fs.readFileSync(file, 'utf8')
    } catch (err) {
      throw new SessionError(`cannot read session file: ${file}`, {cause: err})
    }
    return text.split('\n')
  }

  function parseEntries(sessionId) {
    const entries = []
    const lines = readLines(sessionId)
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim()
      if (line === '') continue
      let parsed
      try {
        parsed = JSON.parse(line)
      } catch (err) {
        throw new SessionError(
          `corrupt JSON in session ${sessionId} at line ${i + 1}`,
          {cause: err},
        )
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new SessionError(
          `corrupt entry in session ${sessionId} at line ${i + 1}`,
        )
      }
      entries.push(parsed)
    }
    return entries
  }

  function nextSeq(sessionId) {
    let max = 0
    for (const entry of parseEntries(sessionId)) {
      if (typeof entry.seq === 'number' && Number.isFinite(entry.seq) && entry.seq > max) {
        max = entry.seq
      }
    }
    return max + 1
  }

  function append(sessionId, message) {
    assertSessionId(sessionId)
    if (message === null || typeof message !== 'object' || Array.isArray(message)) {
      throw new SessionError('append requires a message object')
    }
    assertRole(message.role)
    const seq = nextSeq(sessionId)
    const entry = {seq, ...message}
    try {
      fs.mkdirSync(dir, {recursive: true})
      fs.appendFileSync(fileFor(sessionId), `${JSON.stringify(entry)}\n`, 'utf8')
    } catch (err) {
      throw new SessionError(`cannot append to session ${sessionId}`, {cause: err})
    }
    return entry
  }

  function load(sessionId) {
    assertSessionId(sessionId)
    return parseEntries(sessionId)
  }

  function listSessions() {
    let names
    try {
      names = fs.readdirSync(dir)
    } catch (err) {
      if (err && err.code === 'ENOENT') return []
      throw new SessionError(`cannot list sessions in ${dir}`, {cause: err})
    }
    return names
      .filter((name) => name.endsWith('.jsonl'))
      .map((name) => name.slice(0, -'.jsonl'.length))
      .filter((id) => id.length > 0)
      .sort()
  }

  return {append, load, listSessions}
}
