/**
 * Baustein „Neue Session“: startet mit `claude --bg` eine
 * Session im Hintergrund. Angehängt wird danach wie an jede andere.
 */
import { stripVTControlCharacters } from 'node:util'
import { open } from 'node:fs/promises'
import { isAbsolute, join, relative } from 'node:path'
import type { WebContents } from 'electron'
import type { NewSessionChoices, NewSessionRequest } from '../shared/new-session'
import type { StartSessionResult } from '../shared/session'
import type { StartPhase } from '../shared/session-progress'
import { Failed, failureOf } from './failed'
import { resolveFolder } from './folders'
import { timeOperation } from './performance'
import type { Platform } from './platform'
import { isAttached } from './terminals'
import { scopeOf, WindowPart, type Disposable } from './ipc/window-scope'

/** Die laufenden Starts, mit dem Fenster, das sie verlangt hat. */
const pending = new Map<Promise<StartSessionResult>, WebContents>()
/**
 * Neue Sessions, die ihr Fenster noch nicht angehängt hat. Nur dieses darf es:
 * Sonst käme ihm ein anderes Fenster derselben Ordner zuvor.
 */
const reserved = new Map<string, WebContents>()

/** Was gestartet wird. Beim Schnellstart gibt es weder Namen noch Nachricht. */
export type StartInput = NewSessionChoices & Partial<Pick<NewSessionRequest, 'name' | 'prompt'>>

type StartPlatform = Pick<Platform, 'runClaude'>
type NewSessionPlatform = StartPlatform & Pick<Platform, 'claudeDir' | 'claudeInFolderCommand'>

/** Die Windows-CLI hinterlegt die volle ID im Datensatz des soeben gestarteten Jobs. */
async function windowsStartedSessionId(
  claudeDir: string,
  cwd: string,
  attachId: string,
  launchedAt: number
): Promise<string | undefined> {
  if (!/^[\da-f]{8}$/i.test(attachId)) return
  try {
    const file = await open(join(claudeDir, 'jobs', attachId, 'state.json'), 'r')
    try {
      const buffer = Buffer.alloc(64 * 1024)
      const { bytesRead } = await file.read(buffer)
      if (bytesRead === buffer.length) return
      const { sessionId, cwd: directory, createdAt, state } = JSON.parse(buffer.toString('utf8', 0, bytesRead))
      if (typeof sessionId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId)) return
      if (sessionId.slice(0, 8).toLowerCase() !== attachId.toLowerCase()) return
      if (typeof directory !== 'string' || !isAbsolute(directory) || relative(cwd, directory) !== '') return
      const created = typeof createdAt === 'string' ? Date.parse(createdAt) : NaN
      if (!(created >= launchedAt && created <= Date.now())) return
      if (state !== 'working' && state !== 'idle') return
      return sessionId
    } finally {
      await file.close()
    }
  } catch {
    // Andere CLI-Versionen und nicht verfügbare Daten gehen über `agents`.
    return undefined
  }
}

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

/** `--bg` mit `bypassPermissions`, bevor der Hinweis dazu bestätigt ist. */
class BypassDisclaimerRequired extends Error {}

/** Der Befehl, den Claude Code in seiner Meldung dafür nennt. */
const BYPASS_DISCLAIMER_COMMAND = 'claude --dangerously-skip-permissions'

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
    if (exitCode !== 0 && /bypassPermissions requires accepting the disclaimer/.test(output)) {
      throw new BypassDisclaimerRequired(failure)
    }
    throw new Failed('cli-failed', failure)
  }
  return { attachId, output }
}

async function start(
  platform: NewSessionPlatform,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  environmentPath: string,
  input: StartInput,
  progress: (phase: StartPhase) => void
): Promise<string> {
  const cwd = await resolveFolder(environmentPath, input.folder)
  if (!cwd) {
    throw new Failed('invalid-input', `Der Startordner „${input.folder}“ ist kein Ordner in der Umgebung.`)
  }
  progress('launching')
  const launchedAt = Date.now()
  const { attachId, output } = await timeOperation('sessions:start.cli', () =>
    runInBackground(platform, newSessionArguments(input), cwd, 'claude --bg')
  )
  // Die App führt jede Session unter ihrer vollen ID.
  const started = `Die Session ${attachId} ist gestartet, aber`
  progress('discovering')
  if (process.platform === 'win32') {
    const found = await timeOperation('sessions:start.job-state', () =>
      windowsStartedSessionId(platform.claudeDir(), cwd, attachId, launchedAt)
    )
    if (found) return found
  }
  const sessionId = await timeOperation('sessions:start.identify', () => sessionIdOf(attachId))
    .catch((error: unknown) => {
      throw new Failed('cli-failed', `${started} „claude agents --json“ ist gescheitert.\n${String(error)}`)
    })
  if (!sessionId) throw new Failed('cli-failed', `${started} „claude agents --json“ nennt sie nicht.\n${output}`)
  return sessionId
}

/** Ein Fehler ist ein normales Ergebnis: Die Oberfläche zeigt seine Meldung. */
export function startNewSession(
  platform: NewSessionPlatform,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  environmentPath: string,
  input: StartInput,
  owner: WebContents,
  progress: (phase: StartPhase) => void = () => {}
): Promise<StartSessionResult> {
  const result: Promise<StartSessionResult> = start(platform, sessionIdOf, environmentPath, input, progress)
    .then(
      (sessionId): StartSessionResult => {
        // Ihr Fenster kann sie schon angehängt haben, weil sie im Hintergrund läuft.
        if (!owner.isDestroyed() && !isAttached(sessionId)) {
          reserved.set(sessionId, owner)
          reservedOfWindow.of(scopeOf(owner), () => ({ dispose: () => releaseNewSessionsOf(owner) }))
        }
        return { ok: true, sessionId }
      },
      (error: unknown): StartSessionResult => ({
        ok: false,
        failure: error instanceof WorkspaceTrustRequired
          ? {
              kind: 'workspace-trust',
              message: 'Claude Code verlangt eine Bestätigung für diesen Ordner.',
              command: platform.claudeInFolderCommand(error.directory)
            }
          : error instanceof BypassDisclaimerRequired
            ? {
                kind: 'bypass-disclaimer',
                message: 'Claude Code verlangt eine Bestätigung, bevor es ohne jede Rückfrage arbeitet.',
                command: BYPASS_DISCLAIMER_COMMAND
              }
            : failureOf(error)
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

/** Was ein Fenster reserviert hat, endet mit seinem Bereich. */
const reservedOfWindow = new WindowPart<Disposable>()

/** Gibt frei, was ein Fenster noch nicht angehängt hat. */
export function releaseNewSessionsOf(owner: WebContents): void {
  for (const [sessionId, reservedFor] of reserved) {
    if (reservedFor === owner) reserved.delete(sessionId)
  }
}
