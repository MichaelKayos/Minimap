/**
 * Baustein „Neue Session“: startet mit `claude --bg` eine
 * Session im Hintergrund. Angehängt wird danach wie an jede andere.
 */
import { stripVTControlCharacters } from 'node:util'
import type { WebContents } from 'electron'
import type { NewSessionChoices, NewSessionRequest } from '../shared/new-session'
import type { StartSessionResult } from '../shared/session'
import { resolveFolder } from './folders'
import type { Platform } from './platform'
import { isAttached, workspaceTrustTerminalId } from './terminals'

/** Die laufenden Starts, mit dem Fenster, das sie verlangt hat. */
const pending = new Map<Promise<StartSessionResult>, WebContents>()
/**
 * Neue Sessions, die ihr Fenster noch nicht angehängt hat. Nur dieses darf es:
 * Sonst käme ihm ein anderes Fenster derselben Ordner zuvor.
 */
const reserved = new Map<string, WebContents>()
const trustRequests = new WeakMap<WebContents, { directory: string; terminalId: string }>()

/** Was gestartet wird. Beim Schnellstart gibt es weder Namen noch Nachricht. */
export type StartInput = NewSessionChoices & Partial<Pick<NewSessionRequest, 'name' | 'prompt'>>

type StartPlatform = Pick<Platform, 'runClaude'>

/**
 * Argumente für `claude --bg`. Ohne Wahl fehlt der Schalter.
 */
export function newSessionArguments(input: StartInput): string[] {
  // Ein Nullzeichen passt in keinen Befehl.
  const clean = (text = ''): string => text.replaceAll('\0', '')
  const option = (flag: string, value: string | undefined): string[] =>
    value ? [`${flag}=${value}`] : []
  const prompt = clean(input.prompt)
  const args = [
    '--bg',
    ...option('--model', input.model),
    ...option('--effort', input.effort),
    ...option('--permission-mode', input.permissionMode),
    // `-n` in der Langform: Mit „=“ gilt auch ein Name mit „-“ am Anfang als Name.
    ...option('--name', clean(input.name).trim())
  ]
  if (prompt.trim()) {
    // Nach „--“ ist auch ein Text mit „-“ am Anfang kein Schalter. Ein
    // Unterbefehl wäre ein einzelnes Wort wie „update“ trotzdem: `claude -- mcp`
    // ruft `mcp` auf. Mit dem Leerzeichen ist es keiner.
    const text = /\s/.test(prompt) ? prompt : `${prompt} `
    args.push('--', text)
  }
  return args
}

/** Die kurze ID aus der Zeile „backgrounded · <ID> …“. */
function shortIdOf(output: string): string | undefined {
  return /^backgrounded\W+([\w-]+)/m.exec(stripVTControlCharacters(output))?.[1]
}

class WorkspaceTrustRequired extends Error {
  constructor(readonly directory: string, message: string) {
    super(message)
  }
}

export const pendingWorkspaceTrust = (owner: WebContents): { directory: string } | undefined =>
  trustRequests.get(owner)

export function clearWorkspaceTrust(owner: WebContents): void {
  trustRequests.delete(owner)
}

/**
 * Führt ein `claude --bg …` aus und liest die kurze ID der Session. `name`
 * nennt den Befehl in der Fehlermeldung.
 */
export async function runInBackground(
  platform: StartPlatform,
  args: readonly string[],
  cwd: string,
  name: string
): Promise<{ attachId: string; output: string }> {
  const { stdout, stderr, exitCode } = await platform.runClaude(args, { cwd })
  const output = stripVTControlCharacters([stderr.trim(), stdout.trim()].filter(Boolean).join('\n'))
  const attachId = exitCode === 0 ? shortIdOf(stdout) : undefined
  if (!attachId) {
    const failure = `„${name}“ ist gescheitert (Exit-Code ${exitCode}).\n${output}`
    if (exitCode !== 0 && /^\s*Workspace not trusted\./m.test(output)) {
      throw new WorkspaceTrustRequired(cwd, failure)
    }
    throw new Error(failure)
  }
  return { attachId, output }
}

async function start(
  platform: StartPlatform,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  environmentPath: string,
  input: StartInput
): Promise<string> {
  const cwd = await resolveFolder(environmentPath, input.folder)
  if (!cwd) {
    throw new Error(`Der Startordner „${input.folder}“ ist kein Ordner in der Umgebung.`)
  }
  const { attachId, output } = await runInBackground(platform, newSessionArguments(input), cwd, 'claude --bg')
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
  platform: StartPlatform,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  environmentPath: string,
  input: StartInput,
  owner: WebContents
): Promise<StartSessionResult> {
  const result: Promise<StartSessionResult> = start(platform, sessionIdOf, environmentPath, input)
    .then(
      (sessionId): StartSessionResult => {
        // Ihr Fenster kann sie schon angehängt haben, weil sie im Hintergrund läuft.
        if (!owner.isDestroyed() && !isAttached(sessionId)) reserved.set(sessionId, owner)
        return { ok: true, sessionId }
      },
      (error: unknown): StartSessionResult => {
        if (error instanceof WorkspaceTrustRequired && !owner.isDestroyed()) {
          const workspaceTrust = { directory: error.directory, terminalId: workspaceTrustTerminalId(owner) }
          trustRequests.set(owner, workspaceTrust)
          return { ok: false, failure: 'Claude Code verlangt eine Bestätigung für diesen Ordner.', workspaceTrust }
        }
        return { ok: false, failure: error instanceof Error ? error.message : String(error) }
      }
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
  clearWorkspaceTrust(owner)
  for (const [sessionId, reservedFor] of reserved) {
    if (reservedFor === owner) reserved.delete(sessionId)
  }
}
