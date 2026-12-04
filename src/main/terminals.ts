/**
 * Baustein „Terminal“: je offener Session ein `claude attach` in einer eigenen
 * PTY. Jede Session ist in der ganzen App höchstens einmal offen. Die Sessions
 * selbst laufen weiter, wenn die App einen `attach`-Prozess beendet.
 */
import type { WebContents } from 'electron'
import { Failed } from '../shared/failure'
import { messages } from './messages'
import { spawn, type IPty, type IPtyForkOptions } from 'node-pty'
import { terminal, terminalData, terminalReadScreen } from '../shared/contract/terminal'
import type { EventEntry } from '../shared/contract/define'
import { publish } from './ipc/publish'
import type { TerminalScreen, TerminalScreenRequest, TerminalSize } from '../shared/terminal'
import { attachCommand, type AttachId } from './adapters/claude-cli'
import type { Platform } from './adapters/platform'
import type { RenameTerminal } from './rename/rename'
import { logError } from './logger'
import { scopeOf, WindowPart, type Disposable } from './ipc/window-scope'
import { terminalTimings, type TerminalTimings } from './terminal-timings'

/** Fängt der Befehl so lange nicht an, wird alles gezeigt, etwa eine Rückfrage der Shell. */
const SHOW_ALL_AFTER_MS = 10_000

interface Attachment {
  pty: TerminalProcess
  /** Das Fenster, das dieses Terminal zeigt. */
  owner: WebContents
  /** Ob sich dem Prozess ein Signal schicken lässt. */
  canSignal: boolean
  timings: TerminalTimings
}

type TerminalProcess = Pick<IPty, 'resize' | 'kill' | 'onData' | 'onExit'> & {
  write(data: string): void
  /** Ein ausgelagerter Start kann nach der Rückgabe des Handles noch laufen. */
  ready?: Promise<void>
}

export type TerminalSpawner = (file: string, args: string[] | string, options: IPtyForkOptions) => TerminalProcess

/** Die offenen Terminals, nach der ID der Session. */
const attachments = new Map<string, Attachment>()
/** Die `attach`-Prozesse eines Fensters enden mit seinem Bereich. */
const terminalsOfWindow = new WindowPart<Disposable>()
/** Die getrennten `attach`-Prozesse, die noch nicht zu Ende sind. */
const ending = new Map<string, Set<Promise<void>>>()
let changed: (exitedId?: string) => void = () => {}
/**
 * Anhängen, die noch auf ihre kurze ID warten, nach der ID der Session. Eine
 * Größe, die bis dahin kommt, gilt beim Start der PTY (T10).
 */
const attaching = new Map<string, { owner: WebContents; size?: TerminalSize }>()

/** Das Fenster beginnt, die Session anzuhängen. Das Ergebnis beendet es. */
export function attachStarting(sessionId: string, owner: WebContents): () => void {
  const entry = { owner }
  attaching.set(sessionId, entry)
  return () => {
    if (attaching.get(sessionId) === entry) attaching.delete(sessionId)
  }
}

/**
 * `listener` hört, wenn eine Session in der App auf- oder zugeht. Hat sich ihr
 * `attach` von selbst beendet, bekommt er ihre ID.
 */
export function onAttachmentsChanged(listener: (exitedId?: string) => void): void {
  changed = listener
}

export function isAttached(sessionId: string): boolean {
  return attachments.has(sessionId)
}

/** Auch ein schon getrenntes `attach` kann noch im Anlaufen sein. */
export function hasTerminalWork(sessionId: string): boolean {
  return attachments.has(sessionId) || ending.has(sessionId)
}

/** Das Fenster, in dem die Session offen ist. */
export function terminalOwner(sessionId: string): WebContents | undefined {
  return attachments.get(sessionId)?.owner
}

/**
 * Startet `claude attach <attachId>` für die Session. Hat dieses Fenster sie
 * schon offen, passiert nichts. Hat ein anderes sie offen, ebenso, aber das
 * Ergebnis ist `false`.
 */
export function attachTerminal(
  platform: Pick<Platform, 'claudeTerminal' | 'canSignalTerminalProcess'>,
  session: { id: string; attachId: AttachId; cwd: string },
  size: TerminalSize,
  owner: WebContents,
  spawnPty: TerminalSpawner = spawn
): boolean {
  const open = attachments.get(session.id)
  if (open) return open.owner === owner
  const waiting = attaching.get(session.id)
  if (waiting?.owner === owner && waiting.size) size = waiting.size

  const command = attachCommand(platform, session.attachId)
  const pty = spawnPty(command.file, command.args, {
    name: 'xterm-256color',
    cols: size.cols,
    rows: size.rows,
    cwd: session.cwd,
    env: command.env
  })
  const timings = terminalTimings(pty.ready)
  const attachment: Attachment = { pty, owner, canSignal: platform.canSignalTerminalProcess, timings }
  attachments.set(session.id, attachment)

  /** `false`, sobald die App diesen Prozess selbst beendet hat. */
  const isCurrent = (): boolean => attachments.get(session.id) === attachment
  const send = <T>(entry: EventEntry<T>, value: T): void => {
    if (!owner.isDestroyed()) publish(owner, entry, value)
  }
  const output = command.outputFilter((data) =>
    send(terminalData, { sessionId: session.id, data })
  )
  const showAllTimeout = setTimeout(output.release, SHOW_ALL_AFTER_MS)
  pty.onData((data) => {
    timings.output(data)
    if (isCurrent()) output.receive(data)
  })
  pty.onExit((exit) => {
    timings.exited()
    clearTimeout(showAllTimeout)
    if (!isCurrent()) return
    // Fing der Befehl nie an, steht der Fehler im Zurückgehaltenen.
    output.release()
    attachments.delete(session.id)
    // Nach einem Signal meldet node-pty den Code 0. Gezählt wird wie in der Shell.
    const exitCode = exit.signal ? 128 + exit.signal : exit.exitCode
    send(terminal.exit, { sessionId: session.id, exitCode })
    changed(session.id)
  })
  changed()
  terminalsOfWindow.of(scopeOf(owner), () => ({ dispose: () => detachTerminalsOf(owner) }))
  return true
}

/** Das Terminal der Session, wenn dieses Fenster es zeigt. */
function ownPty(sessionId: string, owner: WebContents): TerminalProcess | undefined {
  const attachment = attachments.get(sessionId)
  return attachment?.owner === owner ? attachment.pty : undefined
}

export function writeTerminal(sessionId: string, data: string, owner: WebContents): void {
  ownPty(sessionId, owner)?.write(data)
}

export function resizeTerminal(sessionId: string, size: TerminalSize, owner: WebContents): void {
  const attachment = attachments.get(sessionId)
  if (!attachment) {
    const waiting = attaching.get(sessionId)
    if (waiting?.owner === owner) waiting.size = size
    return
  }
  if (attachment.owner !== owner) return
  try {
    attachment.timings.resized()
    attachment.pty.resize(size.cols, size.rows)
  } catch (error) {
    // Der Prozess kann gerade zu Ende gegangen sein.
    logError('Größe des Terminals ändern', error)
  }
}

/** So lange darf ein Fenster brauchen, um zu sagen, was ein Terminal zeigt. */
const SCREEN_TIMEOUT_MS = 1_000

interface ScreenRequest {
  owner: WebContents
  answer(screen: TerminalScreen): void
}

/** Die offenen Fragen nach einem Bildschirm, nach ihrer Nummer. */
const screenRequests = new Map<number, ScreenRequest>()
let lastScreenRequest = 0

/** Nur das Fenster, das gefragt wurde, darf antworten. */
export function terminalScreenReceived(
  requestId: number,
  screen: TerminalScreen,
  from: WebContents
): void {
  const request = screenRequests.get(requestId)
  if (request?.owner === from) request.answer(screen)
}

/** Den Bildschirm kennt nur das Fenster: Dort läuft xterm.js. */
function askScreen(owner: WebContents, sessionId: string): Promise<TerminalScreen | undefined> {
  if (owner.isDestroyed()) return Promise.resolve(undefined)
  const requestId = ++lastScreenRequest
  return new Promise((resolve) => {
    const done = (screen?: TerminalScreen): void => {
      clearTimeout(timer)
      screenRequests.delete(requestId)
      resolve(screen)
    }
    const timer = setTimeout(done, SCREEN_TIMEOUT_MS)
    screenRequests.set(requestId, { owner, answer: done })
    const request: TerminalScreenRequest = { requestId, sessionId }
    publish(owner, terminalReadScreen, request)
  })
}

/**
 * Das `attach` der Session zum Umbenennen. Lesen und Tippen gelten nur diesem:
 * Ist es durch ein anderes ersetzt, geschieht nichts mehr.
 */
export function terminalForRenaming(sessionId: string): RenameTerminal | undefined {
  const attachment = attachments.get(sessionId)
  if (!attachment) return undefined
  const isCurrent = (): boolean => attachments.get(sessionId) === attachment
  return {
    screen: async () =>
      isCurrent() ? askScreen(attachment.owner, sessionId) : undefined,
    write(data) {
      if (!isCurrent()) return false
      attachment.pty.write(data)
      return true
    }
  }
}

/** So lange darf ein `attach` zum Enden brauchen, bevor die App ihn abschießt. */
const KILL_AFTER_MS = 3_000
/** So lange wartet sie danach noch auf sein Ende. */
const GIVE_UP_AFTER_MS = 1_000

function kill({ pty, canSignal, timings }: Attachment, signal?: string): void {
  timings.killing()
  try {
    // Ohne Angabe schickt node-pty SIGHUP.
    pty.kill(canSignal ? signal : undefined)
  } catch (error) {
    logError('attach beenden', error)
  }
}

function waitForExit(attachment: Attachment, onExit: () => void): Promise<void> {
  return new Promise((resolve) => {
    let timer: NodeJS.Timeout | undefined
    let done = false
    const schedule = (): void => {
      if (done) return
      timer = setTimeout(() => {
        kill(attachment, 'SIGKILL')
        timer = setTimeout(resolve, GIVE_UP_AFTER_MS)
      }, KILL_AFTER_MS)
    }
    attachment.pty.onExit(() => {
      done = true
      clearTimeout(timer)
      onExit()
      resolve()
    })
    // Ein anlaufendes attach kann die Kill-Nachricht erst nach ConPTY-Start lesen.
    // Vorher darf ein Stop die Session nicht beenden und dadurch wieder aufwecken.
    if (attachment.pty.ready) void attachment.pty.ready.then(schedule)
    else schedule()
  })
}

/** Beendet nur den `attach`-Prozess, nie die Session. */
function detach(sessionId: string, attachment: Attachment): void {
  attachments.delete(sessionId)
  const pending = ending.get(sessionId) ?? new Set<Promise<void>>()
  const wait = waitForExit(attachment, () => {
    pending.delete(wait)
    if (!pending.size) ending.delete(sessionId)
  })
  pending.add(wait)
  ending.set(sessionId, pending)
  kill(attachment)
}

/**
 * Beendet vor dem Beenden der Session ihr `attach`, in welchem Fenster es auch
 * ist, und wartet auf sein Ende, auch wenn die App es schon vorher getrennt hat:
 * Fängt `claude attach` erst danach an, weckt es die Session wieder auf.
 */
export async function closeTerminal(sessionId: string): Promise<void> {
  const attachment = attachments.get(sessionId)
  if (attachment) {
    const { owner } = attachment
    detach(sessionId, attachment)
    if (!owner.isDestroyed()) {
      publish(owner, terminal.exit, { sessionId, exitCode: 0, stopping: true })
    }
    changed()
  }
  await Promise.all(ending.get(sessionId) ?? [])
  if (ending.has(sessionId)) throw new Failed('busy', messages().failures.stop.detachIncomplete)
}

/** Beendet die `attach`-Prozesse eines Fensters, ohne Rückfrage. */
function detachTerminalsOf(owner: WebContents): void {
  const own = [...attachments].filter(([, attachment]) => attachment.owner === owner)
  for (const [sessionId, attachment] of own) detach(sessionId, attachment)
  if (own.length) changed()
}

export function detachAllTerminals(): void {
  for (const [sessionId, attachment] of attachments) detach(sessionId, attachment)
}

export function pendingTerminalExits(): Promise<void>[] {
  return [...ending.values()].flatMap((pending) => [...pending])
}
