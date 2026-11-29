/**
 * Baustein „Neue Session“: startet mit `claude --bg` in der Login-Shell eine
 * Session im Hintergrund. Angehängt wird danach wie an jede andere.
 */
import { stripVTControlCharacters } from 'node:util'
import type { WebContents } from 'electron'
import type { StartSessionResult } from '../shared/session'
import type { Platform } from './platform'
import { isAttached } from './terminals'

/** Die laufenden Starts, mit dem Fenster, das sie verlangt hat. */
const pending = new Map<Promise<StartSessionResult>, WebContents>()
/**
 * Neue Sessions, die ihr Fenster noch nicht angehängt hat. Nur dieses darf es:
 * Sonst käme ihm ein anderes Fenster derselben Ordner zuvor.
 */
const reserved = new Map<string, WebContents>()

/** Die kurze ID aus der Zeile „backgrounded · <ID> …“. */
function shortIdOf(output: string): string | undefined {
  return /^backgrounded\W+([\w-]+)/m.exec(stripVTControlCharacters(output))?.[1]
}

async function start(
  platform: Pick<Platform, 'runInLoginShell'>,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  cwd: string
): Promise<string> {
  const { stdout, stderr, exitCode } = await platform.runInLoginShell('claude --bg', { cwd })
  const output = `${stderr}${stdout}`.trim()
  const attachId = exitCode === 0 ? shortIdOf(stdout) : undefined
  if (!attachId) {
    throw new Error(`„claude --bg“ ist gescheitert (Exit-Code ${exitCode}).\n${output}`)
  }
  // Die App führt jede Session unter ihrer vollen ID.
  const started = `Die Session ${attachId} ist gestartet, aber`
  const sessionId = await sessionIdOf(attachId).catch((error: unknown) => {
    throw new Error(`${started} „claude agents --json“ ist gescheitert.\n${String(error)}`)
  })
  if (!sessionId) throw new Error(`${started} „claude agents --json“ nennt sie nicht.\n${output}`)
  return sessionId
}

/** Ein Fehler ist ein normales Ergebnis: Die Oberfläche zeigt seine Meldung. */
export function startNewSession(
  platform: Pick<Platform, 'runInLoginShell'>,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  cwd: string,
  owner: WebContents
): Promise<StartSessionResult> {
  const result: Promise<StartSessionResult> = start(platform, sessionIdOf, cwd)
    .then(
      (sessionId): StartSessionResult => {
        // Ihr Fenster kann sie schon angehängt haben, weil sie im Hintergrund läuft.
        if (!owner.isDestroyed() && !isAttached(sessionId)) reserved.set(sessionId, owner)
        return { ok: true, sessionId }
      },
      (error: unknown): StartSessionResult => ({
        ok: false,
        failure: error instanceof Error ? error.message : String(error)
      })
    )
    .finally(() => pending.delete(result))
  pending.set(result, owner)
  return result
}

/**
 * Darf `asking` die Session anhängen? Läuft gerade ein Start eines anderen
 * Fensters, wartet das darauf: Erst danach steht fest, welche Session neu ist.
 */
export async function mayAttach(sessionId: string, asking: WebContents): Promise<boolean> {
  await Promise.all([...pending].filter(([, owner]) => owner !== asking).map(([result]) => result))
  const owner = reserved.get(sessionId)
  if (owner && owner !== asking) return false
  reserved.delete(sessionId)
  return true
}

/** Gibt frei, was ein Fenster noch nicht angehängt hat. */
export function releaseNewSessionsOf(owner: WebContents): void {
  for (const [sessionId, reservedFor] of reserved) {
    if (reservedFor === owner) reserved.delete(sessionId)
  }
}
