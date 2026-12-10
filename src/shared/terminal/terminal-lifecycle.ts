/**
 * Der Lebenszyklus der Terminals als reine Funktion: wem ein `claude attach`
 * gehört, welche Größe beim Start gilt, wann zurückgehaltene Ausgabe doch
 * erscheint und wie die App einen Prozess beendet (bitten, nach 3 s hart
 * beenden, nach 1 s nicht mehr warten, nach 5 s als verloren aufgeben). Keine
 * Zeit und kein Node: Ein Zeitgeber ist eine Wirkung, sein Ablauf ein Ereignis.
 * Das gilt auch fürs Start-Terminal (`claude --bg` im Fenster) und für die
 * Shell (ein Terminal ohne Claude, terminal/42), je mit eigener Nummer. Der Hauptprozess führt nur die Wirkungen aus, an einer Stelle:
 * `src/main/terminal/terminals.ts` (technik/129, terminal/29).
 *
 * Invariante: Je Session gibt es höchstens einen Prozess, der in sie schreibt,
 * einen angehängten oder einen endenden. Die Fälle stehen in
 * `fixtures/terminal-lifecycle/cases.json`.
 */
import type { PtyExit, TerminalSize } from '../terminal'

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
  readonly pty: number
  /** Die `id` des Fensters, das das Terminal zeigt. */
  readonly owner: number
  readonly started: boolean
}

interface Detached {
  readonly sessionId: string
  /**
   * Die neue ID derselben Session, zu der das Terminal zog (nach `/clear`). Das
   * neue Anhängen wartet auch auf dieses Ende: Claude Code beendet das alte
   * `claude attach` nicht (terminal/28).
   */
  readonly movedTo?: string
  readonly ending: Ending
}

/** Ein Terminal ohne Session, das seinem Fenster gehört: Start-Terminal oder Shell. */
interface Owned {
  readonly owner: number
  readonly started: boolean
  /** Ab der Bitte zu enden. */
  readonly ending?: Ending
}

/**
 * Ein Start-Terminal: `claude --bg` im Fenster, bevor es eine Session gibt.
 * Je Fenster läuft eine Nummer des Starts höchstens einmal. Endet er, oder gibt
 * die App ihn verloren, endet der Start mit einem Ergebnis.
 */
interface Start extends Owned {
  readonly requestId: number
}

/**
 * Eine Shell (terminal/42): ein Terminal ohne Claude im Fenster. Je Fenster
 * läuft eine Nummer höchstens einmal; sie endet mit dem Bereich des Fensters.
 */
interface Shell extends Owned {
  readonly shellId: string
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
  /** Die Shells, offene und endende, nach PTY. */
  readonly shells: Readonly<Record<string, Shell>>
}

export const noTerminals: Lifecycle = { nextId: 1, attaching: {}, attached: {}, ending: {}, starts: {}, shells: {} }

export type LifecycleEvent =
  /** Das Fenster beginnt, die Session anzuhängen; die kurze ID fehlt noch. */
  | { readonly type: 'attach-starting'; readonly sessionId: string; readonly owner: number }
  | { readonly type: 'attach-done'; readonly sessionId: string; readonly token: number }
  | { readonly type: 'attach'; readonly sessionId: string; readonly owner: number; readonly size: TerminalSize }
  | { readonly type: 'resize'; readonly sessionId: string; readonly owner: number; readonly size: TerminalSize }
  | { readonly type: 'write'; readonly sessionId: string; readonly owner: number; readonly data: string }
  | { readonly type: 'started'; readonly pty: number }
  | { readonly type: 'output'; readonly pty: number; readonly data: string }
  | { readonly type: 'exit'; readonly pty: number; readonly exit: PtyExit }
  /**
   * Das Fenster baut das Terminal ab. `movedTo`: Es zog zu dieser neuen ID der
   * Session, etwa nach `/clear` (terminal/28).
   */
  | { readonly type: 'detach'; readonly sessionId: string; readonly owner: number; readonly movedTo?: string }
  /** Vor dem Beenden der Session: trennen und dem Fenster sagen, warum. */
  | { readonly type: 'close'; readonly sessionId: string }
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
  /** Das Fenster öffnet eine Shell; läuft die Nummer dort schon, startet nichts, die Flusskontrolle beginnt neu. */
  | { readonly type: 'shell-open'; readonly owner: number; readonly shellId: string; readonly size: TerminalSize }
  | { readonly type: 'shell-write'; readonly owner: number; readonly shellId: string; readonly data: string }
  | { readonly type: 'shell-resize'; readonly owner: number; readonly shellId: string; readonly size: TerminalSize }
  /** Das Fenster hat so viele Zeichen der Ausgabe verarbeitet (Flusskontrolle, `output-flow.ts`). */
  | { readonly type: 'shell-ack'; readonly owner: number; readonly shellId: string; readonly chars: number }

export type LifecycleEffect =
  /** Ohne `sessionId`: ein Start-Terminal oder eine Shell. */
  | { readonly kind: 'spawn'; readonly sessionId?: string; readonly pty: number; readonly size: TerminalSize }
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
      readonly sessionId: string
      readonly exit: PtyExit
      readonly stopping?: true
    }
  /** Eine Session ging in der App auf oder zu; `exitedId`, wenn ihr `attach` von selbst endete. */
  | { readonly kind: 'changed'; readonly exitedId?: string }
  /** `elsewhere`: Ein anderes Fenster zeigt sie. `ending`: Ihr letztes `attach` endet noch. */
  | { readonly kind: 'refused'; readonly reason: 'elsewhere' | 'ending' }
  | { readonly kind: 'settled'; readonly pty: number }
  | { readonly kind: 'lost'; readonly pty: number }
  /** Der Start ist zu Ende; ohne `exit`, wenn die App den Prozess verloren gab. */
  | { readonly kind: 'start-ended'; readonly pty: number; readonly exit?: PtyExit }
  /** Die Shell endete von selbst; ihr Fenster erfährt es. Kein `changed`: Eine Shell ist keine Session. */
  | { readonly kind: 'shell-exit'; readonly pty: number; readonly exit: PtyExit }
  /** Das Fenster der Shell hat `chars` Zeichen verarbeitet; die PTY liest vielleicht weiter. */
  | { readonly kind: 'shell-acked'; readonly pty: number; readonly chars: number }
  /** Das Fenster öffnet die laufende Shell erneut; was das alte Terminal nicht bestätigt hat, zählt nicht mehr. */
  | { readonly kind: 'shell-reopened'; readonly pty: number }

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
function sessionOf(state: Lifecycle, pty: number): string | undefined {
  return Object.keys(state.attached).find((sessionId) => state.attached[sessionId]!.pty === pty)
}

/** Die endenden PTYs der Session, auch die unter ihrer alten ID (`movedTo`). */
export function endingOf(state: Lifecycle, sessionId: string): number[] {
  return Object.keys(state.ending)
    .map(Number)
    .filter((pty) => [state.ending[pty]!.sessionId, state.ending[pty]!.movedTo].includes(sessionId))
}

function attachStarting(state: Lifecycle, { sessionId, owner }: { sessionId: string; owner: number }): LifecycleStep {
  const waiting: Waiting = { token: state.nextId, owner }
  return {
    state: { ...state, nextId: state.nextId + 1, attaching: { ...state.attaching, [sessionId]: waiting } },
    effects: []
  }
}

function attachDone(state: Lifecycle, { sessionId, token }: { sessionId: string; token: number }): LifecycleStep {
  if (state.attaching[sessionId]?.token !== token) return same(state)
  return { state: { ...state, attaching: without(state.attaching, sessionId) }, effects: [] }
}

/**
 * Jede Session höchstens einmal: Zeigt dieses Fenster sie schon, geschieht
 * nichts; ein anderes Fenster wird abgewiesen, ebenso jedes, solange ihr
 * letztes `attach` noch endet. Eine Größe aus dem Anhängen gilt beim Start.
 */
function attach(
  state: Lifecycle,
  { sessionId, owner, size }: { sessionId: string; owner: number; size: TerminalSize }
): LifecycleStep {
  const open = state.attached[sessionId]
  if (open) return { state, effects: open.owner === owner ? [] : [{ kind: 'refused', reason: 'elsewhere' }] }
  if (endingOf(state, sessionId).length) return { state, effects: [{ kind: 'refused', reason: 'ending' }] }
  const waiting = state.attaching[sessionId]
  const start = waiting?.owner === owner && waiting.size ? waiting.size : size
  const pty = state.nextId
  return {
    state: { ...state, nextId: pty + 1, attached: { ...state.attached, [sessionId]: { pty, owner, started: false } } },
    effects: [
      { kind: 'spawn', sessionId, pty, size: start },
      { kind: 'set-timer', pty, timer: 'show-all', ms: SHOW_ALL_AFTER_MS },
      { kind: 'changed' }
    ]
  }
}

function resize(
  state: Lifecycle,
  { sessionId, owner, size }: { sessionId: string; owner: number; size: TerminalSize }
): LifecycleStep {
  const open = state.attached[sessionId]
  if (open) return { state, effects: open.owner === owner ? [{ kind: 'resize', pty: open.pty, size }] : [] }
  const waiting = state.attaching[sessionId]
  if (waiting?.owner !== owner) return same(state)
  return { state: { ...state, attaching: { ...state.attaching, [sessionId]: { ...waiting, size } } }, effects: [] }
}

function write(
  state: Lifecycle,
  { sessionId, owner, data }: { sessionId: string; owner: number; data: string }
): LifecycleStep {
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
  if (pty in state.shells) return stepOwned(state, 'shells', pty, { type: 'started' }, finishShell)
  const sessionId = sessionOf(state, pty)
  if (sessionId === undefined) return stepDetached(state, pty, { type: 'started' })
  const open = state.attached[sessionId]!
  return { state: { ...state, attached: { ...state.attached, [sessionId]: { ...open, started: true } } }, effects: [] }
}

/** Ausgabe zeigt nur das offene Terminal; ein getrenntes schweigt. */
function output(state: Lifecycle, { pty, data }: { pty: number; data: string }): LifecycleStep {
  // Ein Start zeigt alles bis zu seinem Ende: Das Ergebnis liest daraus die ID der Session.
  if (pty in state.starts) return { state, effects: [{ kind: 'show', pty, data }] }
  // Eine endende Shell hat kein Fenster mehr.
  if (pty in state.shells) return { state, effects: state.shells[pty]!.ending ? [] : [{ kind: 'show', pty, data }] }
  return { state, effects: sessionOf(state, pty) === undefined ? [] : [{ kind: 'show', pty, data }] }
}

/** Endet das offene Terminal von selbst, zeigt es noch das Zurückgehaltene: Darin steht, warum. */
function exit(state: Lifecycle, { pty, exit: how }: { pty: number; exit: PtyExit }): LifecycleStep {
  if (pty in state.starts) return stepStart(state, pty, { type: 'exit' }, how)
  if (pty in state.shells) return shellExit(state, pty, how)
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
  sessionId: string,
  notices: readonly LifecycleEffect[] = [],
  movedTo?: string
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
function detachAll(state: Lifecycle, sessionIds: readonly string[]): LifecycleStep {
  return sessionIds.reduce<LifecycleStep>((done, sessionId) => {
    const step = detach(done.state, sessionId)
    return { state: step.state, effects: [...done.effects, ...step.effects] }
  }, same(state))
}

/** Meldet dem Fenster das Beenden vor dem Kill (siehe `detach`). */
function close(state: Lifecycle, { sessionId }: { sessionId: string }): LifecycleStep {
  const open = state.attached[sessionId]
  if (!open) return same(state)
  return detach(state, sessionId, [
    { kind: 'report-exit', pty: open.pty, sessionId, exit: STOPPING_EXIT, stopping: true },
    { kind: 'changed' }
  ])
}

/** Nur das Fenster, das das Terminal zeigt, baut es ab. */
function detachPane(
  state: Lifecycle,
  { sessionId, owner, movedTo }: { sessionId: string; owner: number; movedTo?: string }
): LifecycleStep {
  if (state.attached[sessionId]?.owner !== owner) return same(state)
  const step = detach(state, sessionId, [], movedTo)
  return { state: step.state, effects: [...step.effects, { kind: 'changed' }] }
}

/** Mit dem Bereich des Fensters enden seine Terminals, seine Starts und seine Shells. */
function detachWindow(state: Lifecycle, { owner }: { owner: number }): LifecycleStep {
  const own = Object.keys(state.attached).filter((sessionId) => state.attached[sessionId]!.owner === owner)
  const step = detachAll(state, own)
  const detached: LifecycleStep = own.length
    ? { state: step.state, effects: [...step.effects, { kind: 'changed' }] }
    : step
  const ofWindow = (entry: Owned): boolean => entry.owner === owner
  return endAll(endAll(detached, 'starts', ofWindow), 'shells', ofWindow)
}

function timeout(state: Lifecycle, { pty, timer }: { pty: number; timer: LifecycleTimer }): LifecycleStep {
  if (pty in state.starts) {
    if (timer === 'show-all') return { state, effects: [{ kind: 'show-held', pty }] }
    return stepStart(state, pty, { type: 'timeout', timer })
  }
  if (pty in state.shells) {
    if (timer === 'show-all') return same(state)
    return stepOwned(state, 'shells', pty, { type: 'timeout', timer }, finishShell)
  }
  if (timer !== 'show-all') return stepDetached(state, pty, { type: 'timeout', timer })
  return { state, effects: sessionOf(state, pty) === undefined ? [] : [{ kind: 'show-held', pty }] }
}

// --- Terminals ohne Session: Start-Terminal und Shell ---

/** Die Einträge der Terminals ohne Session, nach PTY. */
type OwnedKind = 'starts' | 'shells'

/** Wie die App sie zu enden bittet: Ein Start hört auf `terminate`, eine Shell auf SIGHUP (Entscheidung 15). */
const ASK: Readonly<Record<OwnedKind, Exclude<KillMode, 'force'>>> = { starts: 'terminate', shells: 'hangup' }

/** Die laufende PTY des Fensters, auf die `match` passt; eine endende zählt nicht mehr. */
function liveOwned<K extends OwnedKind>(
  state: Lifecycle,
  kind: K,
  owner: number,
  match: (entry: Lifecycle[K][string]) => boolean
): number | undefined {
  const entries = state[kind] as Readonly<Record<string, Lifecycle[K][string]>>
  return Object.keys(entries)
    .map(Number)
    .find((pty) => {
      const entry = entries[pty]!
      return entry.owner === owner && !entry.ending && match(entry)
    })
}

const withOwned = (state: Lifecycle, kind: OwnedKind, pty: number, entry: Owned): Lifecycle => ({
  ...state,
  [kind]: { ...state[kind], [pty]: entry }
})

/** Bittet das Terminal zu enden. Endet es schon, geschieht nichts. */
function endOwned(state: Lifecycle, kind: OwnedKind, pty: number | undefined): LifecycleStep {
  const entry = pty === undefined ? undefined : state[kind][pty]
  if (pty === undefined || !entry || entry.ending) return same(state)
  const begun = beginEnding(ASK[kind], entry.started)
  return { state: withOwned(state, kind, pty, { ...entry, ending: begun.ending }), effects: forPty(pty, begun.effects) }
}

/** Beendet jedes Terminal der Art, auf das `which` passt, und hängt die Wirkungen an. */
function endAll(done: LifecycleStep, kind: OwnedKind, which: (entry: Owned) => boolean): LifecycleStep {
  return Object.keys(done.state[kind])
    .map(Number)
    .filter((pty) => which(done.state[kind][pty]!))
    .reduce<LifecycleStep>((step, pty) => {
      const ended = endOwned(step.state, kind, pty)
      return { state: ended.state, effects: [...step.effects, ...ended.effects] }
    }, done)
}

/** Was geschieht, wenn das Beenden vorbei ist, ohne dass der Prozess endete (verloren). */
type Finish = (state: Lifecycle, pty: number, ending: readonly EndingEffect[]) => LifecycleStep

/** Start und Zeitgeber eines Terminals ohne Session; ist sein Beenden vorbei, `finish`. */
function stepOwned(
  state: Lifecycle,
  kind: OwnedKind,
  pty: number,
  event: Exclude<EndingEvent, { type: 'exit' }>,
  finish: Finish
): LifecycleStep {
  const entry = state[kind][pty]!
  const begun = { ...entry, started: entry.started || event.type === 'started' }
  if (!entry.ending) return { state: withOwned(state, kind, pty, begun), effects: [] }
  const step = stepEnding(entry.ending, event)
  if (step.ending.stage === 'over') return finish(state, pty, step.effects)
  return { state: withOwned(state, kind, pty, { ...begun, ending: step.ending }), effects: forPty(pty, step.effects) }
}

// --- Das Start-Terminal ---

/** Der laufende Start des Fensters mit dieser Nummer; ein endender zählt nicht mehr. */
const liveStart = (state: Lifecycle, owner: number, requestId: number): number | undefined =>
  liveOwned(state, 'starts', owner, (start) => start.requestId === requestId)

/** Bittet den Start zu enden (`terminate`). Endet er schon, geschieht nichts. */
const endStart = (state: Lifecycle, pty: number | undefined): LifecycleStep => endOwned(state, 'starts', pty)

/** Der Kill eines vorigen Starts steht zuletzt (siehe `beginEnding`). */
function openStart(
  state: Lifecycle,
  { owner, requestId, size }: { owner: number; requestId: number; size: TerminalSize }
): LifecycleStep {
  const pty = state.nextId
  const start: Start = { owner, requestId, started: false }
  const opened = withOwned({ ...state, nextId: pty + 1 }, 'starts', pty, start)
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
  return stepOwned(state, 'starts', pty, event, finishStart)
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

// --- Die Shell (terminal/42) ---

/** Die offene Shell des Fensters mit dieser Nummer. */
const liveShell = (state: Lifecycle, owner: number, shellId: string): number | undefined =>
  liveOwned(state, 'shells', owner, (shell) => shell.shellId === shellId)

/** Ohne Startmarke und ohne `changed`: Eine Shell zeigt alles von Anfang an und ist keine Session. */
function openShell(
  state: Lifecycle,
  { owner, shellId, size }: { owner: number; shellId: string; size: TerminalSize }
): LifecycleStep {
  const live = liveShell(state, owner, shellId)
  if (live !== undefined) return { state, effects: [{ kind: 'shell-reopened', pty: live }] }
  const pty = state.nextId
  const shell: Shell = { owner, shellId, started: false }
  return {
    state: withOwned({ ...state, nextId: pty + 1 }, 'shells', pty, shell),
    effects: [{ kind: 'spawn', pty, size }]
  }
}

/** Nur das Fenster, das sie geöffnet hat, tippt und ändert die Größe; eine endende nimmt nichts mehr an. */
function shellWrite(
  state: Lifecycle,
  { owner, shellId, data }: { owner: number; shellId: string; data: string }
): LifecycleStep {
  const pty = liveShell(state, owner, shellId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'write', pty, data }] }
}

function shellResize(
  state: Lifecycle,
  { owner, shellId, size }: { owner: number; shellId: string; size: TerminalSize }
): LifecycleStep {
  const pty = liveShell(state, owner, shellId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'resize', pty, size }] }
}

function shellAck(
  state: Lifecycle,
  { owner, shellId, chars }: { owner: number; shellId: string; chars: number }
): LifecycleStep {
  const pty = liveShell(state, owner, shellId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'shell-acked', pty, chars }] }
}

/** Verloren nach dem harten Beenden: Die Shell fällt heraus, ohne Meldung ans Fenster (das es nicht mehr gibt). */
const finishShell: Finish = (state, pty, ending) => ({
  state: { ...state, shells: without(state.shells, pty) },
  effects: forPty(pty, ending)
})

/** Endet sie von selbst, erfährt es ihr Fenster; endet sie, weil die App sie beendete, wartet niemand mehr. */
function shellExit(state: Lifecycle, pty: number, how: PtyExit): LifecycleStep {
  const shell = state.shells[pty]!
  if (shell.ending) return finishShell(state, pty, stepEnding(shell.ending, { type: 'exit' }).effects)
  return {
    state: { ...state, shells: without(state.shells, pty) },
    effects: [
      { kind: 'end-output', pty },
      { kind: 'shell-exit', pty, exit: how }
    ]
  }
}

type Handlers = {
  [K in LifecycleEvent['type']]: (state: Lifecycle, event: Extract<LifecycleEvent, { type: K }>) => LifecycleStep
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
  close,
  'detach-window': detachWindow,
  'detach-all': (state) =>
    endAll(
      endAll(detachAll(state, Object.keys(state.attached)), 'starts', () => true),
      'shells',
      () => true
    ),
  timeout,
  start: openStart,
  'start-write': startWrite,
  'start-resize': startResize,
  'start-close': (state, { owner, requestId }) => endStart(state, liveStart(state, owner, requestId)),
  'start-stop': (state, { pty }) => endStart(state, pty),
  'shell-open': openShell,
  'shell-write': shellWrite,
  'shell-resize': shellResize,
  'shell-ack': shellAck
}

/** Ein Ereignis, und was daraufhin geschieht. */
export function next(state: Lifecycle, event: LifecycleEvent): LifecycleStep {
  const handle = handlers[event.type] as (state: Lifecycle, event: LifecycleEvent) => LifecycleStep
  return handle(state, event)
}
