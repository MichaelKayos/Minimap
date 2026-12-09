/**
 * Baustein „Terminal“: je offener Session ein `claude attach` in einer eigenen
 * PTY. Jede Session ist in der ganzen App höchstens einmal offen. Die Sessions
 * selbst laufen weiter, wenn die App einen `attach`-Prozess beendet.
 */
import { Failed } from '../shared/failure'
import { messages } from '../shared/i18n/current'
import { terminalNotice } from '../shared/terminal-notice'
import { steadyCursor } from '../shared/terminal-output'
import { terminal, terminalData, terminalReadScreen } from '../shared/contract/terminal'
import type { EventEntry } from '../shared/contract/define'
import { publish } from './ipc/publish'
import type { Page } from './ports/page'
import type { TerminalScreen, TerminalScreenRequest, TerminalSize } from '../shared/terminal'
import { attachCommand, type AttachId } from './adapters/claude-cli'
import type { HostPlatform } from './ports/host-platform'
import type { PtyHandle, PtyPort } from './ports/pty'
import { exitCodeOfPty, ptyEnvironment } from './terminal-pty'
import type { RenameTerminal } from './rename/rename'
import { scopeOf, WindowPart, type Disposable } from './ipc/window-scope'
import { logInfo } from './logger'
import { terminalTimings, type TerminalTimings } from './terminal-timings'

/** Fängt der Befehl so lange nicht an, wird alles gezeigt, etwa eine Rückfrage der Shell. */
const SHOW_ALL_AFTER_MS = 10_000

interface Attachment {
  pty: PtyHandle
  /** Das Fenster, das dieses Terminal zeigt. Verglichen wird seine `id`. */
  owner: Page
  timings: TerminalTimings
  /** Hält Zeitgeber an, die nach dem Trennen nichts mehr zeigen dürfen. */
  stopOutput?: () => void
}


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
const attaching = new Map<string, { owner: Page; size?: TerminalSize }>()

/** Das Fenster beginnt, die Session anzuhängen. Das Ergebnis beendet es. */
export function attachStarting(sessionId: string, owner: Page): () => void {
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
export function terminalOwner(sessionId: string): Page | undefined {
  return attachments.get(sessionId)?.owner
}

/**
 * Startet `claude attach <attachId>` für die Session. Hat dieses Fenster sie
 * schon offen, passiert nichts. Hat ein anderes sie offen, ebenso, aber das
 * Ergebnis ist `false`.
 */
export function attachTerminal(
  platform: Pick<HostPlatform, 'claudeTerminal'>,
  session: { id: string; attachId: AttachId; cwd: string },
  size: TerminalSize,
  owner: Page,
  ptyPort: PtyPort
): boolean {
  const open = attachments.get(session.id)
  if (open) return open.owner.id === owner.id
  // Neben einem endenden `claude attach` läuft kein neues: Der Aufrufer wartet vorher mit `terminalsEnded`.
  if (ending.has(session.id)) throw new Failed('busy', messages().failures.stop.detachIncomplete)
  const waiting = attaching.get(session.id)
  if (waiting?.owner.id === owner.id && waiting.size) size = waiting.size

  const command = attachCommand(platform, session.attachId)
  const pty = ptyPort.spawn({
    file: command.file,
    args: command.args,
    cwd: session.cwd,
    env: ptyEnvironment(command.env),
    cols: size.cols,
    rows: size.rows
  })
  const timings = terminalTimings(pty.started)
  const attachment: Attachment = { pty, owner, timings }
  attachments.set(session.id, attachment)

  /** `false`, sobald die App diesen Prozess selbst beendet hat. */
  const isCurrent = (): boolean => attachments.get(session.id) === attachment
  const send = <T>(entry: EventEntry<T>, value: T): void => {
    if (!owner.isDestroyed()) publish(owner, entry, value)
  }
  // Hinter dem Filter: Die Login-Shell vor der Startmarke zählt nicht (terminal/26).
  const cursor = steadyCursor((data) => {
    if (isCurrent()) send(terminalData, { sessionId: session.id, data })
  })
  const output = command.outputFilter((data) => cursor.push(data))
  const showAllTimeout = setTimeout(output.release, SHOW_ALL_AFTER_MS)
  attachment.stopOutput = () => {
    clearTimeout(showAllTimeout)
    cursor.end()
  }
  pty.onData((data) => {
    timings.output(data)
    if (isCurrent()) output.receive(data)
  })
  pty.onExit((exit) => {
    timings.exited()
    clearTimeout(showAllTimeout)
    if (!isCurrent()) return
    // Ging es nicht wie gewohnt zu Ende, steht der Grund im Terminal.
    const notice = terminalNotice(exit)
    if (notice) output.receive(notice)
    // Fing der Befehl nie an, steht der Fehler im Zurückgehaltenen.
    output.release()
    cursor.end()
    attachments.delete(session.id)
    send(terminal.exit, { sessionId: session.id, exitCode: exitCodeOfPty(exit) })
    changed(session.id)
  })
  changed()
  terminalsOfWindow.of(scopeOf(owner), () => ({ dispose: () => detachTerminalsOf(owner) }))
  return true
}

/** Das Terminal der Session, wenn dieses Fenster es zeigt. */
function ownPty(sessionId: string, owner: Page): PtyHandle | undefined {
  const attachment = attachments.get(sessionId)
  return attachment?.owner.id === owner.id ? attachment.pty : undefined
}

export function writeTerminal(sessionId: string, data: string, owner: Page): void {
  ownPty(sessionId, owner)?.write(data)
}

export function resizeTerminal(sessionId: string, size: TerminalSize, owner: Page): void {
  const attachment = attachments.get(sessionId)
  if (!attachment) {
    const waiting = attaching.get(sessionId)
    if (waiting?.owner.id === owner.id) waiting.size = size
    return
  }
  if (attachment.owner.id !== owner.id) return
  attachment.timings.resized()
  attachment.pty.resize(size.cols, size.rows)
}

/** So lange darf ein Fenster brauchen, um zu sagen, was ein Terminal zeigt. */
const SCREEN_TIMEOUT_MS = 1_000

interface ScreenRequest {
  owner: Page
  answer(screen: TerminalScreen): void
}

/** Die offenen Fragen nach einem Bildschirm, nach ihrer Nummer. */
const screenRequests = new Map<number, ScreenRequest>()
let lastScreenRequest = 0

/** Nur das Fenster, das gefragt wurde, darf antworten. */
export function terminalScreenReceived(
  requestId: number,
  screen: TerminalScreen,
  from: Page
): void {
  const request = screenRequests.get(requestId)
  if (request?.owner.id === from.id) request.answer(screen)
}

/** Den Bildschirm kennt nur das Fenster: Dort läuft xterm.js. */
function askScreen(owner: Page, sessionId: string): Promise<TerminalScreen | undefined> {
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
/** Nach dem harten Beenden: So lange noch, dann gilt das Terminal als verloren. */
const LOST_AFTER_MS = 5_000

function kill({ pty, timings }: Attachment, mode: 'hangup' | 'force'): void {
  timings.killing()
  pty.kill(mode)
}

function waitForExit(attachment: Attachment, onExit: () => void): Promise<void> {
  return new Promise((resolve) => {
    let timer: NodeJS.Timeout | undefined
    let lostTimer: NodeJS.Timeout | undefined
    let done = false
    const schedule = (): void => {
      if (done) return
      timer = setTimeout(() => {
        kill(attachment, 'force')
        timer = setTimeout(resolve, GIVE_UP_AFTER_MS)
        // Endet der Prozess auch nach `force` nie, bliebe `ending` sonst für immer stehen.
        lostTimer = setTimeout(() => {
          done = true
          logInfo('Terminal verloren', { afterForceMs: LOST_AFTER_MS })
          onExit()
          resolve()
        }, LOST_AFTER_MS)
      }, KILL_AFTER_MS)
    }
    attachment.pty.onExit(() => {
      if (done) return
      done = true
      clearTimeout(timer)
      clearTimeout(lostTimer)
      onExit()
      resolve()
    })
    // Ein anlaufendes attach kann die Kill-Nachricht erst nach ConPTY-Start lesen.
    // Vorher darf ein Stop die Session nicht beenden und dadurch wieder aufwecken.
    void attachment.pty.started.then(schedule)
  })
}

/** Beendet nur den `attach`-Prozess, nie die Session. */
function detach(sessionId: string, attachment: Attachment): void {
  attachments.delete(sessionId)
  attachment.stopOutput?.()
  const pending = ending.get(sessionId) ?? new Set<Promise<void>>()
  const wait = waitForExit(attachment, () => {
    pending.delete(wait)
    if (!pending.size) ending.delete(sessionId)
  })
  pending.add(wait)
  ending.set(sessionId, pending)
  kill(attachment, 'hangup')
}

/** Wartet, bis ein getrenntes `attach` der Session zu Ende ist (oder als verloren gilt). */
export async function terminalsEnded(sessionId: string): Promise<void> {
  await Promise.all(ending.get(sessionId) ?? [])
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
function detachTerminalsOf(owner: Page): void {
  const own = [...attachments].filter(([, attachment]) => attachment.owner.id === owner.id)
  for (const [sessionId, attachment] of own) detach(sessionId, attachment)
  if (own.length) changed()
}

export function detachAllTerminals(): void {
  for (const [sessionId, attachment] of attachments) detach(sessionId, attachment)
}

export function pendingTerminalExits(): Promise<void>[] {
  return [...ending.values()].flatMap((pending) => [...pending])
}
