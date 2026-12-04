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
import type { Platform, ShellResult } from './platform'
import { isAttached } from './terminals'
import { scopeOf, WindowPart, type Disposable } from './ipc/window-scope'

/** Die laufenden Starts, mit dem Fenster, das sie verlangt hat. */
const pending = new Map<Promise<StartSessionResult>, WebContents>()
/**
 * Neue Sessions, die ihr Fenster noch nicht angehängt hat. Nur dieses darf es:
 * Sonst käme ihm ein anderes Fenster derselben Ordner zuvor. Dazu die kurze
 * ID aus dem Start: `claude agents` nennt eine frische Session oft noch nicht.
 */
const reserved = new Map<string, { owner: WebContents; attachId: string }>()

/** Was gestartet wird. Beim Schnellstart gibt es weder Namen noch Nachricht. */
export type StartInput = NewSessionChoices & Partial<Pick<NewSessionRequest, 'name' | 'prompt'>>

type StartPlatform = Pick<Platform, 'runClaude'>
type NewSessionPlatform = StartPlatform & Pick<Platform, 'claudeDir'>

interface JobState {
  sessionId?: unknown
  cwd?: unknown
  createdAt?: unknown
  state?: unknown
}

/**
 * Der Datensatz eines Jobs von `claude --bg`, wie ihn die Windows-CLI unter
 * seiner kurzen ID ablegt. Andere CLI-Versionen und nicht lesbare Daten geben
 * `undefined`: Dann gilt `claude agents`.
 */
async function readJob(claudeDir: string, attachId: string): Promise<JobState | undefined> {
  if (!/^[\da-f]{8}$/i.test(attachId)) return
  try {
    const file = await open(join(claudeDir, 'jobs', attachId, 'state.json'), 'r')
    try {
      const buffer = Buffer.alloc(64 * 1024)
      const { bytesRead } = await file.read(buffer)
      if (bytesRead === buffer.length) return
      const job: unknown = JSON.parse(buffer.toString('utf8', 0, bytesRead))
      return typeof job === 'object' && job !== null ? job : undefined
    } finally {
      await file.close()
    }
  } catch {
    return undefined
  }
}

const isLive = (job: JobState): boolean => job.state === 'working' || job.state === 'idle'

/** Die Windows-CLI hinterlegt die volle ID im Datensatz des soeben gestarteten Jobs. */
async function windowsStartedSessionId(
  claudeDir: string,
  cwd: string,
  attachId: string,
  launchedAt: number
): Promise<string | undefined> {
  const job = await readJob(claudeDir, attachId)
  if (!job) return
  const { sessionId, cwd: directory, createdAt } = job
  if (typeof sessionId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(sessionId)) return
  if (sessionId.slice(0, 8).toLowerCase() !== attachId.toLowerCase()) return
  if (typeof directory !== 'string' || !isAbsolute(directory) || relative(cwd, directory) !== '') return
  const created = typeof createdAt === 'string' ? Date.parse(createdAt) : NaN
  if (!(created >= launchedAt && created <= Date.now())) return
  return isLive(job) ? sessionId : undefined
}

/**
 * Die kurze ID einer frisch gestarteten Session aus ihrem Job, solange
 * `claude agents` sie noch nicht nennt. Ein neuer Job trägt den Anfang der
 * vollen ID als kurze ID.
 */
export async function liveJobAttachId(claudeDir: string, sessionId: string): Promise<string | undefined> {
  const attachId = sessionId.slice(0, 8)
  const job = await readJob(claudeDir, attachId)
  if (!job || typeof job.sessionId !== 'string' || job.sessionId.toLowerCase() !== sessionId.toLowerCase()) return
  return isLive(job) ? attachId : undefined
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

/**
 * Die kurze ID aus der Zeile „backgrounded · <ID> …“. Aus einem Terminal steht
 * davor oft noch der Fenstertitel oder eine Bewegung der Schreibmarke statt
 * eines Zeilenumbruchs; dort gilt sie auch mitten in der Zeile.
 */
function shortIdOf(output: string, fromTerminal = false): string | undefined {
  const text = stripVTControlCharacters(withoutOsc(output))
  return (fromTerminal ? /backgrounded\W+([\w-]+)/ : /^backgrounded\W+([\w-]+)/m).exec(text)?.[1]
}

/**
 * Ohne Fenstertitel und andere OSC-Folgen samt Inhalt. `stripVTControlCharacters`
 * lässt einen Titel mit „\“ halb stehen, etwa den Pfad unter Windows.
 */
function withoutOsc(output: string): string {
  const [first = '', ...rest] = output.split('\u001b]')
  return first + rest.map((part) => {
    const ends = [part.indexOf('\u0007'), part.indexOf('\u001b\\')].filter((index) => index >= 0)
    if (!ends.length) return ''
    const end = Math.min(...ends)
    return part.slice(end + (part[end] === '\u0007' ? 1 : 2))
  }).join('')
}

/** `claude --bg` in einem Terminal, das das Fenster zeigt (start-terminal.ts). */
export type RunInTerminal = (args: readonly string[], cwd: string) => Promise<ShellResult>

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
      throw new Failed('workspace-trust', 'Claude Code verlangt eine Bestätigung für diesen Ordner.')
    }
    if (exitCode !== 0 && /bypassPermissions requires accepting the disclaimer/.test(output)) {
      throw new Failed(
        'bypass-disclaimer',
        'Claude Code verlangt eine Bestätigung, bevor es ohne jede Rückfrage arbeitet.'
      )
    }
    throw new Failed('cli-failed', failure)
  }
  return { attachId, output }
}

/** Wie `runInBackground`, aber im Terminal: Rückfragen beantwortet der Nutzer dort. */
async function runInTerminal(
  run: RunInTerminal,
  args: readonly string[],
  cwd: string
): Promise<{ attachId: string; output: string }> {
  const { stdout, exitCode } = await run(args, cwd)
  const attachId = exitCode === 0 ? shortIdOf(stdout, true) : undefined
  if (!attachId) {
    throw new Failed('ended-in-terminal', `„claude --bg“ hat ohne neue Session aufgehört (Exit-Code ${exitCode}).`)
  }
  return { attachId, output: stripVTControlCharacters(stdout) }
}

async function start(
  platform: NewSessionPlatform,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  environmentPath: string,
  input: StartInput,
  progress: (phase: StartPhase) => void,
  viaTerminal: RunInTerminal | undefined
): Promise<{ sessionId: string; attachId: string }> {
  const cwd = await resolveFolder(environmentPath, input.folder)
  if (!cwd) {
    throw new Failed('invalid-input', `Der Startordner „${input.folder}“ ist kein Ordner in der Umgebung.`)
  }
  progress('launching')
  const launchedAt = Date.now()
  const args = newSessionArguments(input)
  const { attachId, output } = await timeOperation('sessions:start.cli', () =>
    viaTerminal ? runInTerminal(viaTerminal, args, cwd) : runInBackground(platform, args, cwd, 'claude --bg')
  )
  // Die App führt jede Session unter ihrer vollen ID.
  const started = `Die Session ${attachId} ist gestartet, aber`
  progress('discovering')
  if (process.platform === 'win32') {
    const found = await timeOperation('sessions:start.job-state', () =>
      windowsStartedSessionId(platform.claudeDir(), cwd, attachId, launchedAt)
    )
    if (found) return { sessionId: found, attachId }
  }
  const sessionId = await timeOperation('sessions:start.identify', () => sessionIdOf(attachId))
    .catch((error: unknown) => {
      throw new Failed('cli-failed', `${started} „claude agents --json“ ist gescheitert.\n${String(error)}`)
    })
  if (!sessionId) throw new Failed('cli-failed', `${started} „claude agents --json“ nennt sie nicht.\n${output}`)
  return { sessionId, attachId }
}

/**
 * Ein Fehler ist ein normales Ergebnis: Die Oberfläche zeigt seine Meldung.
 * Mit `viaTerminal` läuft `claude --bg` in einem Terminal, das das Fenster
 * zeigt, damit Claude Code dort selbst nach einer Bestätigung fragen kann.
 */
export function startNewSession(
  platform: NewSessionPlatform,
  sessionIdOf: (attachId: string) => Promise<string | undefined>,
  environmentPath: string,
  input: StartInput,
  owner: WebContents,
  progress: (phase: StartPhase) => void = () => {},
  viaTerminal?: RunInTerminal
): Promise<StartSessionResult> {
  const result: Promise<StartSessionResult> = start(platform, sessionIdOf, environmentPath, input, progress, viaTerminal)
    .then(
      ({ sessionId, attachId }): StartSessionResult => {
        // Ihr Fenster kann sie schon angehängt haben, weil sie im Hintergrund läuft.
        if (!owner.isDestroyed() && !isAttached(sessionId)) {
          reserved.set(sessionId, { owner, attachId })
          reservedOfWindow.of(scopeOf(owner), () => ({ dispose: () => releaseNewSessionsOf(owner) }))
        }
        return { ok: true, sessionId }
      },
      (error: unknown): StartSessionResult => ({
        ok: false,
        failure: failureOf(error)
      })
    )
    .finally(() => pending.delete(result))
  pending.set(result, owner)
  return result
}

/**
 * Darf `asking` die Session anhängen? Läuft gerade ein Start eines anderen
 * Fensters, wartet das darauf: Erst danach steht fest, welche Session neu ist.
 * Hat `asking` sie gerade gestartet, kommt ihre kurze ID aus dem Start mit.
 */
export async function mayAttach(
  sessionId: string,
  asking: WebContents
): Promise<false | { attachId?: string | undefined }> {
  await Promise.all([...pending].filter(([, owner]) => owner !== asking).map(([result]) => result))
  const reservation = reserved.get(sessionId)
  if (reservation && reservation.owner !== asking) return false
  reserved.delete(sessionId)
  return { attachId: reservation?.attachId }
}

/** Was ein Fenster reserviert hat, endet mit seinem Bereich. */
const reservedOfWindow = new WindowPart<Disposable>()

/** Gibt frei, was ein Fenster noch nicht angehängt hat. */
export function releaseNewSessionsOf(owner: WebContents): void {
  for (const [sessionId, reservation] of reserved) {
    if (reservation.owner === owner) reserved.delete(sessionId)
  }
}
