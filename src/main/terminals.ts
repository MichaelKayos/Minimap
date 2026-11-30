/**
 * Baustein „Terminal“: je offener Session ein `claude attach` in einer eigenen
 * PTY. Jede Session ist in der ganzen App höchstens einmal offen. Die Sessions
 * selbst laufen weiter, wenn die App einen `attach`-Prozess beendet.
 */
import type { WebContents } from 'electron'
import { spawn, type IPty } from 'node-pty'
import { channels } from '../shared/channels'
import {
  workspaceTrustTerminalPrefix,
  type TerminalData,
  type TerminalExit,
  type TerminalScreen,
  type TerminalScreenRequest,
  type TerminalSize
} from '../shared/terminal'
import type { Platform, TerminalCommand } from './platform'
import type { RenameTerminal } from './rename/rename'

/** Fängt der Befehl so lange nicht an, wird alles gezeigt, etwa eine Rückfrage der Shell. */
const SHOW_ALL_AFTER_MS = 10_000

interface Attachment {
  pty: IPty
  /** Das Fenster, das dieses Terminal zeigt. */
  owner: WebContents
}

/** Die offenen Terminals, nach der ID der Session. */
const attachments = new Map<string, Attachment>()
/** Die getrennten `attach`-Prozesse, die noch nicht zu Ende sind. */
const ending = new Map<string, Promise<void>>()
let changed: (exitedId?: string) => void = () => {}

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

/** Das Fenster, in dem die Session offen ist. */
export function terminalOwner(sessionId: string): WebContents | undefined {
  if (sessionId.startsWith(workspaceTrustTerminalPrefix)) return undefined
  return attachments.get(sessionId)?.owner
}

/**
 * Startet `claude attach <attachId>` für die Session. Hat dieses Fenster sie
 * schon offen, passiert nichts. Hat ein anderes sie offen, ebenso, aber das
 * Ergebnis ist `false`.
 */
export function attachTerminal(
  platform: Pick<Platform, 'claudeTerminal'>,
  session: { id: string; attachId: string; cwd: string },
  size: TerminalSize,
  owner: WebContents
): boolean {
  const open = attachments.get(session.id)
  if (open) return open.owner === owner
  // Eine kurze ID enthält weder Leerzeichen noch sonstige Sonderzeichen.
  if (!/^[\w-]+$/.test(session.attachId)) throw new Error(`Unerwartete ID: ${session.attachId}`)

  startTerminal(platform.claudeTerminal(['attach', session.attachId]), session.id, session.cwd, size, owner)
  return true
}

export const workspaceTrustTerminalId = (owner: WebContents): string =>
  `${workspaceTrustTerminalPrefix}${owner.id}`

export function openWorkspaceTrustTerminal(
  platform: Pick<Platform, 'claudeTerminal'>, cwd: string, size: TerminalSize, owner: WebContents
): void {
  const id = workspaceTrustTerminalId(owner)
  if (!attachments.has(id)) startTerminal(platform.claudeTerminal([]), id, cwd, size, owner)
}

export function closeWorkspaceTrustTerminal(owner: WebContents): Promise<void> | undefined {
  const id = workspaceTrustTerminalId(owner)
  const attachment = attachments.get(id)
  if (attachment?.owner === owner) detach(id, attachment)
  return ending.get(id)
}

function startTerminal(
  command: TerminalCommand, id: string, cwd: string, size: TerminalSize, owner: WebContents
): void {
  const isSession = !id.startsWith(workspaceTrustTerminalPrefix)
  const pty = spawn(command.file, command.args, {
    name: 'xterm-256color',
    cols: size.cols,
    rows: size.rows,
    cwd,
    env: command.env
  })
  const attachment: Attachment = { pty, owner }
  attachments.set(id, attachment)

  /** `false`, sobald die App diesen Prozess selbst beendet hat. */
  const isCurrent = (): boolean => attachments.get(id) === attachment
  const send = (channel: string, value: TerminalData | TerminalExit): void => {
    if (!owner.isDestroyed()) owner.send(channel, value)
  }
  const output = command.outputFilter((data) =>
    send(channels.terminalData, { sessionId: id, data })
  )
  const showAllTimeout = setTimeout(output.release, SHOW_ALL_AFTER_MS)
  pty.onData((data) => {
    if (isCurrent()) output.receive(data)
  })
  pty.onExit((exit) => {
    clearTimeout(showAllTimeout)
    if (!isCurrent()) return
    // Fing der Befehl nie an, steht der Fehler im Zurückgehaltenen.
    output.release()
    attachments.delete(id)
    // Nach einem Signal meldet node-pty den Code 0. Gezählt wird wie in der Shell.
    const exitCode = exit.signal ? 128 + exit.signal : exit.exitCode
    send(channels.terminalExit, { sessionId: id, exitCode })
    if (isSession) changed(id)
  })
  if (isSession) changed()
}

/** Das Terminal der Session, wenn dieses Fenster es zeigt. */
function ownPty(sessionId: string, owner: WebContents): IPty | undefined {
  const attachment = attachments.get(sessionId)
  return attachment?.owner === owner ? attachment.pty : undefined
}

export function writeTerminal(sessionId: string, data: string, owner: WebContents): void {
  ownPty(sessionId, owner)?.write(data)
}

export function resizeTerminal(sessionId: string, size: TerminalSize, owner: WebContents): void {
  try {
    ownPty(sessionId, owner)?.resize(size.cols, size.rows)
  } catch (error) {
    // Der Prozess kann gerade zu Ende gegangen sein.
    console.error('Größe des Terminals ändern:', error)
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
    owner.send(channels.readTerminalScreen, request)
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

function kill(pty: IPty, signal?: string): void {
  try {
    // Ohne Angabe schickt node-pty SIGHUP. Eine Angabe gäbe es unter Windows nicht.
    pty.kill(process.platform === 'win32' ? undefined : signal)
  } catch (error) {
    console.error('attach beenden:', error)
  }
}

function exitOf(pty: IPty): Promise<void> {
  return new Promise((resolve) => {
    let timer = setTimeout(() => {
      kill(pty, 'SIGKILL')
      timer = setTimeout(resolve, GIVE_UP_AFTER_MS)
    }, KILL_AFTER_MS)
    pty.onExit(() => {
      clearTimeout(timer)
      resolve()
    })
  })
}

/** Beendet nur den `attach`-Prozess, nie die Session. */
function detach(sessionId: string, { pty }: Attachment): void {
  attachments.delete(sessionId)
  const exited: Promise<void> = Promise.all([ending.get(sessionId), exitOf(pty)]).then(() => {
    if (ending.get(sessionId) === exited) ending.delete(sessionId)
  })
  ending.set(sessionId, exited)
  kill(pty)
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
      owner.send(channels.terminalExit, { sessionId, exitCode: 0, stopping: true })
    }
    changed()
  }
  await ending.get(sessionId)
}

/** Beendet die `attach`-Prozesse eines Fensters, ohne Rückfrage. */
export function detachTerminalsOf(owner: WebContents): void {
  const own = [...attachments].filter(([, attachment]) => attachment.owner === owner)
  for (const [sessionId, attachment] of own) detach(sessionId, attachment)
  if (own.length) changed()
}

export function detachAllTerminals(): void {
  for (const [sessionId, attachment] of attachments) detach(sessionId, attachment)
}
