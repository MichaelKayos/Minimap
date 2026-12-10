/**
 * Der Lebenszyklus der Terminals als reine Funktion: wem ein `claude attach`
 * gehört, welche Größe beim Start gilt, wann zurückgehaltene Ausgabe doch
 * erscheint und wie die App einen Prozess beendet (bitten, nach 3 s hart
 * beenden, nach 1 s nicht mehr warten, nach 5 s als verloren aufgeben). Keine
 * Zeit und kein Node: Ein Zeitgeber ist eine Wirkung, sein Ablauf ein Ereignis.
 * Das gilt auch fürs Start-Terminal (`claude --bg` im Fenster), mit eigener
 * Nummer. Der Hauptprozess führt nur die Wirkungen aus, an einer Stelle:
 * `src/main/terminal/terminals.ts` (technik/129, terminal/29).
 *
 * Invariante: Je Session gibt es höchstens einen Prozess, der in sie schreibt,
 * einen angehängten oder einen endenden. Die Fälle stehen in
 * `fixtures/terminal-lifecycle/cases.json`.
 */
import type { PtyExit, TerminalSize } from '../terminal'
import type { SessionId } from '../brands'

type KillMode = 'hangup' | 'terminate' | 'force'

/** Fängt der Befehl so lange nicht an, wird alles gezeigt, etwa eine Rückfrage der Shell. */
export const SHOW_ALL_AFTER_MS = 10_000
/** So lange darf ein Prozess nach der Bitte zum Enden brauchen, bevor die App ihn hart beendet. */
const FORCE_AFTER_MS = 3_000
/** So lange wartet sie danach noch auf sein Ende. */
const GIVE_UP_AFTER_MS = 1_000
/** Nach dem harten Beenden: So lange noch, dann gilt der Prozess als verloren. */
export const LOST_AFTER_MS = 5_000

// --- Beenden: bitten, nach N s hart beenden (Anhängen und Start-Terminal) ---

type EndingTimer = 'force' | 'give-up' | 'lost'

/** Ein Prozess, den die App zu Ende bittet und, endet er nicht, hart beendet. */
interface Ending {
  /** Erst ab dem Start der PTY läuft die Frist: Vorher liest ein ConPTY die Bitte nicht. */
  readonly started: boolean
  /** asked: gebeten; forced: hart beendet; over: zu Ende oder verloren. */
  readonly stage: 'asked' | 'forced' | 'over'
}

type EndingEvent =
  | { readonly type: 'started' }
  | { readonly type: 'timeout'; readonly timer: EndingTimer }
  | { readonly type: 'exit' }

type EndingEffect =
  | { readonly kind: 'kill'; readonly mode: KillMode }
  | { readonly kind: 'set-timer'; readonly timer: EndingTimer; readonly ms: number }
  | { readonly kind: 'clear-timer'; readonly timer: EndingTimer }
  /** Wer auf das Ende wartet, wartet nicht länger: Es kam, oder die App gibt auf. */
  | { readonly kind: 'settled' }
  /** Endete auch nach `force` nicht: gilt als verloren. */
  | { readonly kind: 'lost' }

interface EndingStep {
  readonly ending: Ending
  readonly effects: readonly EndingEffect[]
}

const forceTimer: EndingEffect = { kind: 'set-timer', timer: 'force', ms: FORCE_AFTER_MS }

/**
 * Bittet den Prozess zu enden. Der Kill steht in jeder Folge zuletzt: Endet
 * der Prozess darauf sofort, sind die Zeitgeber schon gesetzt und werden mit
 * dem Ende wieder gelöscht.
 */
export function beginEnding(ask: Exclude<KillMode, 'force'>, started: boolean): EndingStep {
  return {
    ending: { started, stage: 'asked' },
    effects: [...(started ? [forceTimer] : []), { kind: 'kill', mode: ask }]
  }
}

const unchanged = (ending: Ending): EndingStep => ({ ending, effects: [] })

function endingStarted(ending: Ending): EndingStep {
  if (ending.started) return unchanged(ending)
  return { ending: { ...ending, started: true }, effects: ending.stage === 'asked' ? [forceTimer] : [] }
}

function endingTimeout(ending: Ending, timer: EndingTimer): EndingStep {
  if (timer === 'force') {
    if (ending.stage !== 'asked') return unchanged(ending)
    return {
      ending: { ...ending, stage: 'forced' },
      effects: [
        { kind: 'set-timer', timer: 'give-up', ms: GIVE_UP_AFTER_MS },
        { kind: 'set-timer', timer: 'lost', ms: LOST_AFTER_MS },
        { kind: 'kill', mode: 'force' }
      ]
    }
  }
  if (timer === 'give-up') return { ending, effects: [{ kind: 'settled' }] }
  return { ending: { ...ending, stage: 'over' }, effects: [{ kind: 'lost' }, { kind: 'settled' }] }
}

/** Die Zeitgeber, die in dieser Stufe noch laufen können. */
function pendingTimers(ending: Ending): EndingTimer[] {
  if (ending.stage === 'forced') return ['give-up', 'lost']
  return ending.started ? ['force'] : []
}

function endingExit(ending: Ending): EndingStep {
  return {
    ending: { ...ending, stage: 'over' },
    effects: [
      ...pendingTimers(ending).map((timer): EndingEffect => ({ kind: 'clear-timer', timer })),
      { kind: 'settled' }
    ]
  }
}

/** Ein Schritt des Beendens. Ist es vorbei, ändert nichts mehr etwas. */
export function stepEnding(ending: Ending, event: EndingEvent): EndingStep {
  if (ending.stage === 'over') return unchanged(ending)
  if (event.type === 'started') return endingStarted(ending)
  if (event.type === 'timeout') return endingTimeout(ending, event.timer)
  return endingExit(ending)
}

// --- Die Terminals zum Anhängen ---

export type LifecycleTimer = EndingTimer | 'show-all'

interface Waiting {
  /** Unterscheidet zwei Anhängen derselben Session nacheinander. */
  readonly token: number
  readonly owner: number
  readonly size?: TerminalSize
}

interface Attached {
  /** Dieselbe ID wie der Schlüssel, als Marke: `Object.keys` kennt nur `string`. */
  readonly sessionId: SessionId
  readonly pty: number
  /** Die `id` des Fensters, das das Terminal zeigt. */
  readonly owner: number
  readonly started: boolean
}

interface Detached {
  readonly sessionId: SessionId
  /**
   * Die neue ID derselben Session, zu der das Terminal zog (nach `/clear`). Das
   * neue Anhängen wartet auch auf dieses Ende: Claude Code beendet das alte
   * `claude attach` nicht (terminal/28).
   */
  readonly movedTo?: SessionId
  readonly ending: Ending
}

/**
 * Ein Start-Terminal: `claude --bg` im Fenster, bevor es eine Session gibt.
 * Je Fenster läuft eine Nummer des Starts höchstens einmal.
 */
interface Start {
  readonly owner: number
  readonly requestId: number
  readonly started: boolean
  /** Ab der Bitte zu enden. Endet er, oder gibt die App ihn verloren, endet der Start mit einem Ergebnis. */
  readonly ending?: Ending
}

export interface Lifecycle {
  /** Die nächste Nummer für eine PTY oder ein Anhängen. */
  readonly nextId: number
  /** Anhängen, die noch auf ihre kurze ID warten, nach Session (T10). */
  readonly attaching: Readonly<Record<string, Waiting>>
  /** Die offenen Terminals, nach Session. */
  readonly attached: Readonly<Record<string, Attached>>
  /** Die getrennten Prozesse, die noch nicht zu Ende sind, nach PTY. */
  readonly ending: Readonly<Record<string, Detached>>
  /** Die Start-Terminals, laufende und endende, nach PTY. */
  readonly starts: Readonly<Record<string, Start>>
}

export const noTerminals: Lifecycle = { nextId: 1, attaching: {}, attached: {}, ending: {}, starts: {} }

export type LifecycleEvent =
  /** Das Fenster beginnt, die Session anzuhängen; die kurze ID fehlt noch. */
  | { readonly type: 'attach-starting'; readonly sessionId: SessionId; readonly owner: number }
  | { readonly type: 'attach-done'; readonly sessionId: SessionId; readonly token: number }
  | { readonly type: 'attach'; readonly sessionId: SessionId; readonly owner: number; readonly size: TerminalSize }
  | { readonly type: 'resize'; readonly sessionId: SessionId; readonly owner: number; readonly size: TerminalSize }
  | { readonly type: 'write'; readonly sessionId: SessionId; readonly owner: number; readonly data: string }
  | { readonly type: 'started'; readonly pty: number }
  | { readonly type: 'output'; readonly pty: number; readonly data: string }
  | { readonly type: 'exit'; readonly pty: number; readonly exit: PtyExit }
  /**
   * Das Fenster baut das Terminal ab. `movedTo`: Es zog zu dieser neuen ID der
   * Session, etwa nach `/clear` (terminal/28).
   */
  | { readonly type: 'detach'; readonly sessionId: SessionId; readonly owner: number; readonly movedTo?: SessionId }
  /**
   * Der Hauptprozess sah die Session nach `/clear` unter der neuen ID `movedTo`
   * (`clearedFrom`): Ihr `attach` endet, gleich in welchem Fenster, bevor eines
   * für die neue ID startet, auch wenn diese schon offen ist (terminal/32).
   */
  | { readonly type: 'cleared'; readonly sessionId: SessionId; readonly movedTo: SessionId }
  /** Vor dem Beenden der Session: trennen und dem Fenster sagen, warum. */
  | { readonly type: 'close'; readonly sessionId: SessionId }
  /** Der Bereich des Fensters endet. */
  | { readonly type: 'detach-window'; readonly owner: number }
  /** Die App endet. */
  | { readonly type: 'detach-all' }
  | { readonly type: 'timeout'; readonly pty: number; readonly timer: LifecycleTimer }
  /** Das Fenster startet `claude --bg` in seinem Terminal; ein laufender Start mit derselben Nummer endet. */
  | { readonly type: 'start'; readonly owner: number; readonly requestId: number; readonly size: TerminalSize }
  | { readonly type: 'start-write'; readonly owner: number; readonly requestId: number; readonly data: string }
  | { readonly type: 'start-resize'; readonly owner: number; readonly requestId: number; readonly size: TerminalSize }
  /** Das Fenster verlässt die Bestätigung. */
  | { readonly type: 'start-close'; readonly owner: number; readonly requestId: number }
  /** Die App beendet genau diesen Start, etwa sobald der Hinweis bestätigt ist. */
  | { readonly type: 'start-stop'; readonly pty: number }

export type LifecycleEffect =
  /** Ohne `sessionId`: ein Start-Terminal. */
  | { readonly kind: 'spawn'; readonly sessionId?: SessionId; readonly pty: number; readonly size: TerminalSize }
  | { readonly kind: 'write'; readonly pty: number; readonly data: string }
  | { readonly kind: 'resize'; readonly pty: number; readonly size: TerminalSize }
  | { readonly kind: 'kill'; readonly pty: number; readonly mode: KillMode }
  | { readonly kind: 'set-timer'; readonly pty: number; readonly timer: LifecycleTimer; readonly ms: number }
  | { readonly kind: 'clear-timer'; readonly pty: number; readonly timer: LifecycleTimer }
  /** Ausgabe durch den Filter der Startmarke zum Fenster. */
  | { readonly kind: 'show'; readonly pty: number; readonly data: string }
  /** Das vor der Startmarke Zurückgehaltene doch zeigen. */
  | { readonly kind: 'show-held'; readonly pty: number }
  /** Danach zeigt das Fenster von dieser PTY nichts mehr. */
  | { readonly kind: 'end-output'; readonly pty: number }
  | {
      readonly kind: 'report-exit'
      readonly pty: number
      readonly sessionId: SessionId
      readonly exit: PtyExit
      readonly stopping?: true
    }
  /** Eine Session ging in der App auf oder zu; `exitedId`, wenn ihr `attach` von selbst endete. */
  | { readonly kind: 'changed'; readonly exitedId?: SessionId }
  /** `elsewhere`: Ein anderes Fenster zeigt sie. `ending`: Ihr letztes `attach` endet noch. */
  | { readonly kind: 'refused'; readonly reason: 'elsewhere' | 'ending' }
  | { readonly kind: 'settled'; readonly pty: number }
  | { readonly kind: 'lost'; readonly pty: number }
  /** Der Start ist zu Ende; ohne `exit`, wenn die App den Prozess verloren gab. */
  | { readonly kind: 'start-ended'; readonly pty: number; readonly exit?: PtyExit }

/** Ein Ereignis dieser Art. */
type Of<K extends LifecycleEvent['type']> = Extract<LifecycleEvent, { type: K }>

interface LifecycleStep {
  readonly state: Lifecycle
  readonly effects: readonly LifecycleEffect[]
}

/** Das Ende, das die App dem Fenster meldet, wenn sie das Terminal zum Beenden der Session trennt. */
const STOPPING_EXIT: PtyExit = { kind: 'exited', code: 0, beforeOutput: false, killed: true }

const same = (state: Lifecycle): LifecycleStep => ({ state, effects: [] })

function without<T>(record: Readonly<Record<string, T>>, key: string | number): Record<string, T> {
  const { [key]: _gone, ...rest } = record
  return rest
}

/** Die Session, deren offenes Terminal diese PTY ist. */
/** Die Sessions mit offenem Terminal. */
const openSessions = (state: Lifecycle): SessionId[] => Object.values(state.attached).map((open) => open.sessionId)

function sessionOf(state: Lifecycle, pty: number): SessionId | undefined {
  return Object.values(state.attached).find((open) => open.pty === pty)?.sessionId
}

/** Die endenden PTYs der Session, auch die unter ihrer alten ID (`movedTo`). */
export function endingOf(state: Lifecycle, sessionId: SessionId): number[] {
  return Object.keys(state.ending)
    .map(Number)
    .filter((pty) => [state.ending[pty]!.sessionId, state.ending[pty]!.movedTo].includes(sessionId))
}

function attachStarting(state: Lifecycle, { sessionId, owner }: Of<'attach-starting'>): LifecycleStep {
  const waiting: Waiting = { token: state.nextId, owner }
  return same({ ...state, nextId: state.nextId + 1, attaching: { ...state.attaching, [sessionId]: waiting } })
}

function attachDone(state: Lifecycle, { sessionId, token }: { sessionId: SessionId; token: number }): LifecycleStep {
  if (state.attaching[sessionId]?.token !== token) return same(state)
  return { state: { ...state, attaching: without(state.attaching, sessionId) }, effects: [] }
}

/**
 * Jede Session höchstens einmal: Zeigt dieses Fenster sie schon, geschieht
 * nichts; ein anderes Fenster wird abgewiesen, ebenso jedes, solange ihr
 * letztes `attach` noch endet. Eine Größe aus dem Anhängen gilt beim Start.
 */
function attach(state: Lifecycle, { sessionId, owner, size }: Of<'attach'>): LifecycleStep {
  const open = state.attached[sessionId]
  if (open) return { state, effects: open.owner === owner ? [] : [{ kind: 'refused', reason: 'elsewhere' }] }
  if (endingOf(state, sessionId).length) return { state, effects: [{ kind: 'refused', reason: 'ending' }] }
  const waiting = state.attaching[sessionId]
  const start = waiting?.owner === owner && waiting.size ? waiting.size : size
  const pty = state.nextId
  const opened: Attached = { sessionId, pty, owner, started: false }
  return {
    state: { ...state, nextId: pty + 1, attached: { ...state.attached, [sessionId]: opened } },
    effects: [
      { kind: 'spawn', sessionId, pty, size: start },
      { kind: 'set-timer', pty, timer: 'show-all', ms: SHOW_ALL_AFTER_MS },
      { kind: 'changed' }
    ]
  }
}

function resize(state: Lifecycle, { sessionId, owner, size }: Of<'resize'>): LifecycleStep {
  const open = state.attached[sessionId]
  if (open) return { state, effects: open.owner === owner ? [{ kind: 'resize', pty: open.pty, size }] : [] }
  const waiting = state.attaching[sessionId]
  if (waiting?.owner !== owner) return same(state)
  return { state: { ...state, attaching: { ...state.attaching, [sessionId]: { ...waiting, size } } }, effects: [] }
}

function write(state: Lifecycle, { sessionId, owner, data }: Of<'write'>): LifecycleStep {
  const open = state.attached[sessionId]
  return { state, effects: open?.owner === owner ? [{ kind: 'write', pty: open.pty, data }] : [] }
}

/** Die Wirkungen des Beendens, für diese PTY. */
function forPty(pty: number, effects: readonly EndingEffect[]): LifecycleEffect[] {
  return effects.map((effect) => ({ ...effect, pty }))
}

/** Ein Schritt des Beendens einer getrennten PTY; ist es vorbei, fällt sie heraus. */
function stepDetached(state: Lifecycle, pty: number, event: EndingEvent): LifecycleStep {
  const detached = state.ending[pty]
  if (!detached) return same(state)
  const step = stepEnding(detached.ending, event)
  const ending =
    step.ending.stage === 'over'
      ? without(state.ending, pty)
      : { ...state.ending, [pty]: { ...detached, ending: step.ending } }
  return { state: { ...state, ending }, effects: forPty(pty, step.effects) }
}

function started(state: Lifecycle, { pty }: { pty: number }): LifecycleStep {
  if (pty in state.starts) return stepStart(state, pty, { type: 'started' })
  const sessionId = sessionOf(state, pty)
  if (sessionId === undefined) return stepDetached(state, pty, { type: 'started' })
  const open = state.attached[sessionId]!
  return { state: { ...state, attached: { ...state.attached, [sessionId]: { ...open, started: true } } }, effects: [] }
}

/** Ausgabe zeigt nur das offene Terminal; ein getrenntes schweigt. */
function output(state: Lifecycle, { pty, data }: { pty: number; data: string }): LifecycleStep {
  // Ein Start zeigt alles bis zu seinem Ende: Das Ergebnis liest daraus die ID der Session.
  if (pty in state.starts) return { state, effects: [{ kind: 'show', pty, data }] }
  return { state, effects: sessionOf(state, pty) === undefined ? [] : [{ kind: 'show', pty, data }] }
}

/** Endet das offene Terminal von selbst, zeigt es noch das Zurückgehaltene: Darin steht, warum. */
function exit(state: Lifecycle, { pty, exit: how }: { pty: number; exit: PtyExit }): LifecycleStep {
  if (pty in state.starts) return stepStart(state, pty, { type: 'exit' }, how)
  const sessionId = sessionOf(state, pty)
  if (sessionId === undefined) return stepDetached(state, pty, { type: 'exit' })
  return {
    state: { ...state, attached: without(state.attached, sessionId) },
    effects: [
      { kind: 'clear-timer', pty, timer: 'show-all' },
      { kind: 'show-held', pty },
      { kind: 'end-output', pty },
      { kind: 'report-exit', pty, sessionId, exit: how },
      { kind: 'changed', exitedId: sessionId }
    ]
  }
}

/**
 * Trennt das Terminal der Session: Es beendet nur den `attach`-Prozess, nie die Session.
 * `notices` stehen vor dem Beenden: Endet der Prozess sofort auf den Kill, räumt
 * sein Ende die PTY schon darin weg, und was danach käme, fände sie nicht mehr.
 */
function detach(
  state: Lifecycle,
  sessionId: SessionId,
  notices: readonly LifecycleEffect[] = [],
  movedTo?: SessionId
): LifecycleStep {
  const open = state.attached[sessionId]
  if (!open) return same(state)
  const { pty } = open
  const begun = beginEnding('hangup', open.started)
  const detached: Detached = { sessionId, ...(movedTo !== undefined && { movedTo }), ending: begun.ending }
  return {
    state: {
      ...state,
      attached: without(state.attached, sessionId),
      ending: { ...state.ending, [pty]: detached }
    },
    effects: [
      { kind: 'clear-timer', pty, timer: 'show-all' },
      { kind: 'end-output', pty },
      ...notices,
      ...forPty(pty, begun.effects)
    ]
  }
}

/** Trennt die Sessions nacheinander und sammelt die Wirkungen. */
function detachAll(state: Lifecycle, sessionIds: readonly SessionId[]): LifecycleStep {
  return sessionIds.reduce<LifecycleStep>((done, sessionId) => {
    const step = detach(done.state, sessionId)
    return { state: step.state, effects: [...done.effects, ...step.effects] }
  }, same(state))
}

/** Meldet dem Fenster das Beenden vor dem Kill (siehe `detach`). */
function close(state: Lifecycle, { sessionId }: { sessionId: SessionId }): LifecycleStep {
  const open = state.attached[sessionId]
  if (!open) return same(state)
  return detach(state, sessionId, [
    { kind: 'report-exit', pty: open.pty, sessionId, exit: STOPPING_EXIT, stopping: true },
    { kind: 'changed' }
  ])
}

/** Nur das Fenster, das das Terminal zeigt, baut es ab; ohne `owner` der Hauptprozess (`cleared`). */
function detachPane(
  state: Lifecycle,
  { sessionId, owner, movedTo }: { sessionId: SessionId; owner?: number; movedTo?: SessionId }
): LifecycleStep {
  const open = state.attached[sessionId]
  if (!open || open.owner !== (owner ?? open.owner)) return same(state)
  const step = detach(state, sessionId, [], movedTo)
  return { state: step.state, effects: [...step.effects, { kind: 'changed' }] }
}

/** Mit dem Bereich des Fensters enden seine Terminals und seine Starts. */
function detachWindow(state: Lifecycle, { owner }: { owner: number }): LifecycleStep {
  const own = Object.values(state.attached).flatMap((open) => (open.owner === owner ? [open.sessionId] : []))
  const step = detachAll(state, own)
  const detached: LifecycleStep = own.length
    ? { state: step.state, effects: [...step.effects, { kind: 'changed' }] }
    : step
  return endStarts(detached, (start) => start.owner === owner)
}

function timeout(state: Lifecycle, { pty, timer }: { pty: number; timer: LifecycleTimer }): LifecycleStep {
  if (pty in state.starts) {
    if (timer === 'show-all') return { state, effects: [{ kind: 'show-held', pty }] }
    return stepStart(state, pty, { type: 'timeout', timer })
  }
  if (timer !== 'show-all') return stepDetached(state, pty, { type: 'timeout', timer })
  return { state, effects: sessionOf(state, pty) === undefined ? [] : [{ kind: 'show-held', pty }] }
}

// --- Das Start-Terminal ---

/** Der laufende Start des Fensters mit dieser Nummer; ein endender zählt nicht mehr. */
function liveStart(state: Lifecycle, owner: number, requestId: number): number | undefined {
  return Object.keys(state.starts)
    .map(Number)
    .find((pty) => {
      const start = state.starts[pty]!
      return start.owner === owner && start.requestId === requestId && !start.ending
    })
}

const withStart = (state: Lifecycle, pty: number, start: Start): Lifecycle => ({
  ...state,
  starts: { ...state.starts, [pty]: start }
})

/** Bittet den Start zu enden (`terminate`). Endet er schon, geschieht nichts. */
function endStart(state: Lifecycle, pty: number | undefined): LifecycleStep {
  const start = pty === undefined ? undefined : state.starts[pty]
  if (pty === undefined || !start || start.ending) return same(state)
  const begun = beginEnding('terminate', start.started)
  return { state: withStart(state, pty, { ...start, ending: begun.ending }), effects: forPty(pty, begun.effects) }
}

/** Beendet jeden Start, auf den `which` passt, und hängt die Wirkungen an. */
function endStarts(done: LifecycleStep, which: (start: Start) => boolean): LifecycleStep {
  return Object.keys(done.state.starts)
    .map(Number)
    .filter((pty) => which(done.state.starts[pty]!))
    .reduce<LifecycleStep>((step, pty) => {
      const ended = endStart(step.state, pty)
      return { state: ended.state, effects: [...step.effects, ...ended.effects] }
    }, done)
}

/** Der Kill eines vorigen Starts steht zuletzt (siehe `beginEnding`). */
function openStart(
  state: Lifecycle,
  { owner, requestId, size }: { owner: number; requestId: number; size: TerminalSize }
): LifecycleStep {
  const pty = state.nextId
  const opened = withStart({ ...state, nextId: pty + 1 }, pty, { owner, requestId, started: false })
  const previous = endStart(opened, liveStart(state, owner, requestId))
  return {
    state: previous.state,
    effects: [
      { kind: 'spawn', pty, size },
      { kind: 'set-timer', pty, timer: 'show-all', ms: SHOW_ALL_AFTER_MS },
      ...previous.effects
    ]
  }
}

/** Nur das Fenster, das gestartet hat, tippt und ändert die Größe; ein endender Start nimmt nichts mehr an. */
function startWrite(
  state: Lifecycle,
  { owner, requestId, data }: { owner: number; requestId: number; data: string }
): LifecycleStep {
  const pty = liveStart(state, owner, requestId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'write', pty, data }] }
}

function startResize(
  state: Lifecycle,
  { owner, requestId, size }: { owner: number; requestId: number; size: TerminalSize }
): LifecycleStep {
  const pty = liveStart(state, owner, requestId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'resize', pty, size }] }
}

/**
 * Ein Schritt im Leben eines Starts. Er endet mit einem Ergebnis, sobald sein
 * Prozess endet oder die App ihn nach dem harten Beenden verloren gibt: Sonst
 * wartete der Start für immer (terminal/29).
 */
function stepStart(state: Lifecycle, pty: number, event: EndingEvent, how?: PtyExit): LifecycleStep {
  const start = state.starts[pty]!
  if (event.type === 'exit')
    return finishStart(state, pty, start.ending ? stepEnding(start.ending, event).effects : [], how)
  const begun = { ...start, started: start.started || event.type === 'started' }
  if (!start.ending) return { state: withStart(state, pty, begun), effects: [] }
  const step = stepEnding(start.ending, event)
  if (step.ending.stage === 'over') return finishStart(state, pty, step.effects)
  return { state: withStart(state, pty, { ...begun, ending: step.ending }), effects: forPty(pty, step.effects) }
}

/** Das Ende des Starts, mit den letzten Wirkungen seines Beendens. Ohne `how`: verloren. */
function finishStart(state: Lifecycle, pty: number, ending: readonly EndingEffect[], how?: PtyExit): LifecycleStep {
  return {
    state: { ...state, starts: without(state.starts, pty) },
    effects: [
      { kind: 'clear-timer', pty, timer: 'show-all' },
      { kind: 'show-held', pty },
      { kind: 'end-output', pty },
      { kind: 'start-ended', pty, ...(how && { exit: how }) },
      ...forPty(pty, ending)
    ]
  }
}

type Handlers = {
  [K in LifecycleEvent['type']]: (state: Lifecycle, event: Of<K>) => LifecycleStep
}

const handlers: Handlers = {
  'attach-starting': attachStarting,
  'attach-done': attachDone,
  attach,
  resize,
  write,
  started,
  output,
  exit,
  detach: detachPane,
  cleared: detachPane,
  close,
  'detach-window': detachWindow,
  'detach-all': (state) => endStarts(detachAll(state, openSessions(state)), () => true),
  timeout,
  start: openStart,
  'start-write': startWrite,
  'start-resize': startResize,
  'start-close': (state, { owner, requestId }) => endStart(state, liveStart(state, owner, requestId)),
  'start-stop': (state, { pty }) => endStart(state, pty)
}

/** Ein Ereignis, und was daraufhin geschieht. */
export function next(state: Lifecycle, event: LifecycleEvent): LifecycleStep {
  const handle = handlers[event.type] as (state: Lifecycle, event: LifecycleEvent) => LifecycleStep
  return handle(state, event)
}
