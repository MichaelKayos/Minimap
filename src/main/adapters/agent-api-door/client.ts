/**
 * Adapter „Lokale Tür“, Seite der CLI (agenten-zugriff/16): findet die Adresse der Tür, schickt eine Zeile und liest
 * eine Antwort. Ohne Datei, ohne Adresse oder ohne Gegenstelle antwortet er sofort `app-not-running`; er startet
 * die App nie.
 *
 * Die Adresse kommt aus `MINIMAP_AGENT_DOOR`, wenn gesetzt, sonst aus der Datei der Tür in den Nutzerdaten der App
 * (`<Profil>/Minimap/agent-api/door.json`, dieselben Ordner wie bei Electron und beim Programm `inbox`).
 *
 * Jede Frage hat ihre eigene Verbindung; ein Abbruch schließt sie, und die App bricht den Aufruf ab (agenten-zugriff/30).
 * Das geht auch gegen eine ältere App, die `id` und `cancel` nicht kennt.
 */
import { readFile } from 'node:fs/promises'
import { connect } from 'node:net'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import * as v from 'valibot'
import { doorAnswerWithin } from '../../../shared/agent-api/door-connection'
import { AGENT_DOOR_FILE, AGENT_DOOR_MAX_LINE } from '../../../shared/agent-api/door-frames'
import type { AgentDoorClient } from '../../ports/agent-api-door'
import type { PlatformId } from '../../ports/host-platform'

const doorFileSchema = v.object({ address: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1024)) })

/** Der Ordner der Profile, unter dem Electron `userData` anlegt; `undefined`, wenn er nicht bestimmbar ist. */
function profileFolder(system: PlatformId, env: Readonly<Record<string, string | undefined>>): string | undefined {
  const absolute = (path: string | undefined) => (path && isAbsolute(path) ? path : undefined)
  if (system === 'win32') return absolute(env['APPDATA'])
  if (system === 'darwin') return join(homedir(), 'Library', 'Application Support')
  // XDG: Ein relativer Pfad zählt nicht.
  return absolute(env['XDG_CONFIG_HOME']) ?? join(homedir(), '.config')
}

/** Die Datei der Tür der ausgelieferten App. */
export function defaultDoorFile(system: PlatformId, env: Readonly<Record<string, string | undefined>>) {
  const base = profileFolder(system, env)
  return base === undefined ? undefined : join(base, 'Minimap', ...AGENT_DOOR_FILE)
}

/** Die Adresse aus der Datei der Tür, oder `undefined`. */
export async function doorAddressOf(file: string): Promise<string | undefined> {
  const text = await readFile(file, 'utf8').catch(() => undefined)
  if (text === undefined) return undefined
  try {
    const read = v.safeParse(doorFileSchema, JSON.parse(text))
    return read.success ? read.output.address : undefined
  } catch {
    return undefined
  }
}

interface AgentDoorClientOptions {
  /** Die Adresse selbst (`MINIMAP_AGENT_DOOR`), oder die Datei, aus der sie kommt. */
  address?: string | undefined
  file?: string | undefined
  /** Die Frist über die längste Wartezeit der Operation hinaus. */
  answerWithinMs?: number
}

type Asked = { reply: unknown } | { reason: 'app-not-running' | 'no-answer' }

/** Eine Zeile hin, eine zurück. Ein Fehler vor der Verbindung heißt: keine App. */
function exchange(address: string, frame: object, within: number, signal?: AbortSignal): Promise<Asked> {
  return new Promise((done) => {
    let buffer = ''
    let connected = false
    const socket = connect(address)
    const finish = (asked: Asked) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', given)
      socket.destroy()
      done(asked)
    }
    const given = () => finish({ reason: 'no-answer' })
    signal?.addEventListener('abort', given, { once: true })
    const timer = setTimeout(() => finish({ reason: connected ? 'no-answer' : 'app-not-running' }), within)
    socket.setEncoding('utf8')
    socket.on('error', () => finish({ reason: connected ? 'no-answer' : 'app-not-running' }))
    socket.on('close', () => finish({ reason: connected ? 'no-answer' : 'app-not-running' }))
    socket.on('connect', () => {
      connected = true
      socket.write(`${JSON.stringify(frame)}\n`)
    })
    socket.on('data', (chunk: string) => {
      buffer += chunk
      const at = buffer.indexOf('\n')
      if (at >= 0) finish({ reply: parsed(buffer.slice(0, at)) })
      else if (buffer.length > AGENT_DOOR_MAX_LINE) finish({ reason: 'no-answer' })
    })
  })
}

function parsed(line: string): unknown {
  try {
    return JSON.parse(line) as unknown
  } catch {
    return undefined
  }
}

export function agentDoorClient(options: AgentDoorClientOptions): AgentDoorClient {
  return {
    async ask(frame, { signal, longestWaitMs } = {}) {
      const address = options.address || (options.file === undefined ? undefined : await doorAddressOf(options.file))
      if (!address) return { reason: 'app-not-running' }
      if (signal?.aborted) return { reason: 'no-answer' }
      return exchange(address, frame, doorAnswerWithin(longestWaitMs, options.answerWithinMs), signal)
    }
  }
}
