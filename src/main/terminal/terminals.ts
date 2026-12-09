/**
 * Baustein „Terminal“: je offener Session ein `claude attach` in einer eigenen
 * PTY. Jede Session ist in der ganzen App höchstens einmal offen. Die Sessions
 * selbst laufen weiter, wenn die App einen `attach`-Prozess beendet. Dazu die
 * Start-Terminals (`claude --bg` im Fenster, `start-terminal.ts`).
 *
 * Was wann geschieht (Besitz, Größe vor dem Start, gestuftes Beenden, Fristen)
 * entscheidet `next` in `shared/terminal/terminal-lifecycle.ts`. Hier stehen nur die
 * Wirkungen: PTYs, Zeitgeber und Meldungen an Fenster, für alle Terminals an
 * dieser einen Stelle (technik/129, terminal/29).
 */
import { Failed } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import { startFilter, steadyCursor, type OutputFilter } from '../../shared/terminal/terminal-output'
import {
  endingOf,
  LOST_AFTER_MS,
  next,
  noTerminals,
  type LifecycleEffect,
  type LifecycleEvent,
  type LifecycleTimer
} from '../../shared/terminal/terminal-lifecycle'
import { terminal } from '../../shared/contract/terminal'
import { publish } from '../page/publish'
import type { Page } from '../ports/page'
import type { PtyExit, TerminalScreen, TerminalScreenRequest, TerminalSize } from '../../shared/terminal'
import { attachCommand, type AttachId } from '../adapters/claude-cli'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { PtyHandle, PtyPort } from '../ports/pty'
import { namedTimers, ptyEnvironment } from './terminal-pty'
import type { RenameTerminal } from '../rename/rename'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import { terminalTimings, type TerminalTimings } from './terminal-timings'

/** Was zu einer PTY gehört, solange der Lebenszyklus sie kennt. */
interface Runtime {
  pty: PtyHandle
  /** Das Fenster, das dieses Terminal zeigt. Verglichen wird seine `id`. */
  owner: Page
  /** Nur beim Anhängen: Die Aufzeichnung misst `claude attach`. */
  timings?: TerminalTimings
  /** Ohne die Startdateien der Shell (terminal/26), dann durch `cursor`. */
  filter: OutputFilter
  cursor: ReturnType<typeof steadyCursor>
  timers: ReturnType<typeof namedTimers<LifecycleTimer>>
  /** Erfüllt sich, sobald niemand mehr auf das Ende warten muss. */
  settled: Promise<void>
  settle(): void
  /** Das Protokoll, das `attachTerminal` bekam. */
  log: Pick<Logger, 'info'>
  /** Nur beim Start-Terminal: sein Ende, ohne `exit`, wenn die App den Prozess verloren gab. */
  ended?(exit?: PtyExit): void
}

/** Was ein Terminal mitbringt; Zeitgeber, das Warten aufs Ende und die Ereignisse der PTY kommen in `track` dazu. */
type RuntimeParts = Omit<Runtime, 'timers' | 'settled' | 'settle'>

/** Der Lebenszyklus aller Terminals (`next`). */
let lifecycle = noTerminals
/** Die PTYs, die der Lebenszyklus kennt, nach ihrer Nummer. */
const runtimes = new Map<number, Runtime>()
/** Die `attach`-Prozesse eines Fensters enden mit seinem Bereich. */
const terminalsOfWindow = new WindowPart<Disposable>()
let changed: (exitedId?: string) => void = () => {}

/** Startet die PTY zur Wirkung `spawn`; nur `attachTerminal` kann sie auslösen. */
type Spawn = (effect: Extract<LifecycleEffect, { kind: 'spawn' }>) => Runtime

type Performers = {
  [K in LifecycleEffect['kind']]: (effect: Extract<LifecycleEffect, { kind: K }>, spawn?: Spawn) => void
}

const runtime = (pty: number): Runtime | undefined => runtimes.get(pty)

const perform: Performers = {
  spawn(effect, spawn) {
    if (spawn) runtimes.set(effect.pty, spawn(effect))
  },
  write: ({ pty, data }) => runtime(pty)?.pty.write(data),
  resize({ pty, size }) {
    const own = runtime(pty)
    own?.timings?.resized()
    own?.pty.resize(size.cols, size.rows)
  },
  kill({ pty, mode }) {
    const own = runtime(pty)
    own?.timings?.killing()
    own?.pty.kill(mode)
  },
  'set-timer': ({ pty, timer, ms }) => runtime(pty)?.timers.set(timer, ms),
  'clear-timer': ({ pty, timer }) => runtime(pty)?.timers.clear(timer),
  show: ({ pty, data }) => runtime(pty)?.filter.receive(data),
  'show-held': ({ pty }) => runtime(pty)?.filter.release(),
  'end-output': ({ pty }) => runtime(pty)?.cursor.end(),
  'report-exit'({ pty, sessionId, exit, stopping }) {
    const owner = runtime(pty)?.owner
    if (owner && !owner.isDestroyed()) publish(owner, terminal.exit, { sessionId, exit, ...(stopping && { stopping }) })
  },
  changed: ({ exitedId }) => changed(exitedId),
  refused() {},
  settled: ({ pty }) => runtime(pty)?.settle(),
  lost: ({ pty }) => runtime(pty)?.log.info('Terminal verloren', { afterForceMs: LOST_AFTER_MS }),
  'start-ended': ({ pty, exit }) => runtime(pty)?.ended?.(exit)
}

/** Gilt das Ereignis und führt aus, was daraus folgt. Danach vergessene PTYs fallen heraus. */
function dispatch(event: LifecycleEvent, spawn?: Spawn): readonly LifecycleEffect[] {
  const step = next(lifecycle, event)
  lifecycle = step.state
  for (const effect of step.effects)
    (perform[effect.kind] as (effect: LifecycleEffect, spawn?: Spawn) => void)(effect, spawn)
  for (const pty of runtimes.keys()) {
    if (!isKnown(pty)) runtimes.delete(pty)
  }
  return step.effects
}

function isKnown(pty: number): boolean {
  return (
    pty in lifecycle.ending ||
    pty in lifecycle.starts ||
    Object.values(lifecycle.attached).some((open) => open.pty === pty)
  )
}

/** Hängt die PTY an den Lebenszyklus: Ihre Ereignisse und Zeitgeber gehen an `dispatch`. */
function track(id: number, parts: RuntimeParts): Runtime {
  const { pty, timings } = parts
  let settle!: () => void
  const settled = new Promise<void>((resolve) => (settle = resolve))
  const timers = namedTimers<LifecycleTimer>((timer) => dispatch({ type: 'timeout', pty: id, timer }))
  pty.onData((data) => {
    timings?.output(data)
    dispatch({ type: 'output', pty: id, data })
  })
  pty.onExit((exit) => {
    timings?.exited()
    dispatch({ type: 'exit', pty: id, exit })
  })
  void pty.started.then(() => dispatch({ type: 'started', pty: id }))
  return { ...parts, timers, settled, settle }
}

/** Die Terminals und Starts eines Fensters enden mit seinem Bereich (Schließen, Absturz, Neuladen). */
function endWithWindow(owner: Page, scopeOf: ScopeOf): void {
  terminalsOfWindow.of(scopeOf(owner), () => ({
    dispose: () => void dispatch({ type: 'detach-window', owner: owner.id })
  }))
}

/** Die PTY, die gerade das offene Terminal der Session ist. */
function attachedRuntime(sessionId: string): Runtime | undefined {
  const open = lifecycle.attached[sessionId]
  return open && runtimes.get(open.pty)
}

/** Das Fenster beginnt, die Session anzuhängen. Das Ergebnis beendet es. */
export function attachStarting(sessionId: string, owner: Page): () => void {
  dispatch({ type: 'attach-starting', sessionId, owner: owner.id })
  const token = lifecycle.attaching[sessionId]!.token
  return () => void dispatch({ type: 'attach-done', sessionId, token })
}

/**
 * `listener` hört, wenn eine Session in der App auf- oder zugeht. Hat sich ihr
 * `attach` von selbst beendet, bekommt er ihre ID. Der Abbau nimmt ihn wieder ab.
 */
export function onAttachmentsChanged(listener: (exitedId?: string) => void): Disposable {
  changed = listener
  return {
    dispose() {
      if (changed === listener) changed = () => {}
    }
  }
}

export function isAttached(sessionId: string): boolean {
  return sessionId in lifecycle.attached
}

/** Auch ein schon getrenntes `attach` kann noch im Anlaufen sein. */
export function hasTerminalWork(sessionId: string): boolean {
  return isAttached(sessionId) || endingOf(lifecycle, sessionId).length > 0
}

/** Das Fenster, in dem die Session offen ist. */
export function terminalOwner(sessionId: string): Page | undefined {
  return attachedRuntime(sessionId)?.owner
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
  ptyPort: PtyPort,
  log: Pick<Logger, 'info'>,
  scopeOf: ScopeOf
): boolean {
  const effects = dispatch({ type: 'attach', sessionId: session.id, owner: owner.id, size }, (effect) =>
    openPty(platform, session, effect, owner, { ptyPort, log })
  )
  const refused = effects.find((effect) => effect.kind === 'refused')
  // Neben einem endenden `claude attach` läuft kein neues: Der Aufrufer wartet vorher mit `terminalsEnded`.
  if (refused?.reason === 'ending') throw new Failed('busy', messages().failures.stop.detachIncomplete)
  if (!refused) endWithWindow(owner, scopeOf)
  return !refused
}

function openPty(
  platform: Pick<HostPlatform, 'claudeTerminal'>,
  session: { id: string; attachId: AttachId; cwd: string },
  { pty: id, size }: { pty: number; size: TerminalSize },
  owner: Page,
  { ptyPort, log }: { ptyPort: PtyPort; log: Pick<Logger, 'info'> }
): Runtime {
  const command = attachCommand(platform, session.attachId)
  const pty = ptyPort.spawn({
    file: command.file,
    args: command.args,
    cwd: session.cwd,
    env: ptyEnvironment(command.env),
    cols: size.cols,
    rows: size.rows
  })
  const cursor = steadyCursor((data) => {
    if (!owner.isDestroyed()) publish(owner, terminal.data, { sessionId: session.id, data })
  })
  // Hinter dem Filter: Die Login-Shell vor der Startmarke zählt nicht (terminal/26).
  return track(id, {
    pty,
    owner,
    timings: terminalTimings(pty.started),
    filter: startFilter(command.startMarker, (data) => cursor.push(data)),
    cursor,
    log
  })
}

export function writeTerminal(sessionId: string, data: string, owner: Page): void {
  dispatch({ type: 'write', sessionId, owner: owner.id, data })
}

/** Das Fenster baut das Terminal ab, auf Wunsch zur neuen ID `movedTo` (siehe `terminal.detach`). */
export function detachTerminal(sessionId: string, owner: Page, movedTo?: string): void {
  dispatch({ type: 'detach', sessionId, owner: owner.id, ...(movedTo !== undefined && { movedTo }) })
}

export function resizeTerminal(sessionId: string, size: TerminalSize, owner: Page): void {
  dispatch({ type: 'resize', sessionId, owner: owner.id, size })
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
export function terminalScreenReceived(requestId: number, screen: TerminalScreen, from: Page): void {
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
    publish(owner, terminal.readScreen, request)
  })
}

/**
 * Das `attach` der Session zum Umbenennen. Lesen und Tippen gelten nur diesem:
 * Ist es durch ein anderes ersetzt, geschieht nichts mehr.
 */
export function terminalForRenaming(sessionId: string): RenameTerminal | undefined {
  const attachment = attachedRuntime(sessionId)
  if (!attachment) return undefined
  const isCurrent = (): boolean => attachedRuntime(sessionId) === attachment
  return {
    screen: async () => (isCurrent() ? askScreen(attachment.owner, sessionId) : undefined),
    write(data) {
      if (!isCurrent()) return false
      attachment.pty.write(data)
      return true
    }
  }
}

/** Wartet, bis ein getrenntes `attach` der Session zu Ende ist (oder die App nicht länger wartet). */
export async function terminalsEnded(sessionId: string): Promise<void> {
  await Promise.all(endingOf(lifecycle, sessionId).map((pty) => runtimes.get(pty)?.settled))
}

/**
 * Beendet vor dem Beenden der Session ihr `attach`, in welchem Fenster es auch
 * ist, und wartet auf sein Ende, auch wenn die App es schon vorher getrennt hat:
 * Fängt `claude attach` erst danach an, weckt es die Session wieder auf.
 */
export async function closeTerminal(sessionId: string): Promise<void> {
  dispatch({ type: 'close', sessionId })
  await terminalsEnded(sessionId)
  if (endingOf(lifecycle, sessionId).length) throw new Failed('busy', messages().failures.stop.detachIncomplete)
}

export function detachAllTerminals(): void {
  dispatch({ type: 'detach-all' })
}

export function pendingTerminalExits(): Promise<void>[] {
  const endingStarts = Object.keys(lifecycle.starts).filter((pty) => lifecycle.starts[pty]!.ending)
  return [...Object.keys(lifecycle.ending), ...endingStarts].flatMap((pty) => runtimes.get(Number(pty))?.settled ?? [])
}

/**
 * Öffnet das Start-Terminal `requestId` des Fensters; ein laufendes mit
 * derselben Nummer endet. `open` startet die PTY. Es endet mit dem Bereich des
 * Fensters. Das Ergebnis ist seine Nummer für `stopStartTerminal`.
 */
export function openStartTerminal(
  owner: Page,
  requestId: number,
  size: TerminalSize,
  scopeOf: ScopeOf,
  open: (size: TerminalSize) => RuntimeParts
): number {
  const effects = dispatch({ type: 'start', owner: owner.id, requestId, size }, (effect) =>
    track(effect.pty, open(effect.size))
  )
  endWithWindow(owner, scopeOf)
  return effects.find((effect): effect is Extract<LifecycleEffect, { kind: 'spawn' }> => effect.kind === 'spawn')!.pty
}

/** Nur das Fenster, das gestartet hat, tippt und ändert die Größe. */
export function writeStartTerminal(owner: Page, requestId: number, data: string): void {
  dispatch({ type: 'start-write', owner: owner.id, requestId, data })
}

export function resizeStartTerminal(owner: Page, requestId: number, size: TerminalSize): void {
  dispatch({ type: 'start-resize', owner: owner.id, requestId, size })
}

/** Das Fenster verlässt die Bestätigung: Claude Code hört auf, ohne Session. */
export function closeStartTerminal(owner: Page, requestId: number): void {
  dispatch({ type: 'start-close', owner: owner.id, requestId })
}

/** Die App beendet genau diesen Start (`openStartTerminal`). */
export function stopStartTerminal(pty: number): void {
  dispatch({ type: 'start-stop', pty })
}
