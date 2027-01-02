/**
 * Der Lebenszyklus der Terminals als reine Funktion: wem ein `claude attach`
 * gehört, welche Größe beim Start gilt, wann zurückgehaltene Ausgabe doch
 * erscheint und wie die App einen Prozess beendet (bitten, nach 3 s hart
 * beenden, nach 1 s nicht mehr warten, nach 5 s als verloren aufgeben). Keine
 * Zeit und kein Node: Ein Zeitgeber ist eine Wirkung, sein Ablauf ein Ereignis.
 * Das gilt auch fürs Start-Terminal (`claude --bg` im Fenster) und für die
 * Shell (ein Terminal ohne Claude, terminal/42), je mit eigener Nummer. Ein
 * direktes Terminal (Codex, Gemini) ist ein Terminal einer Session, übersteht
 * aber wie die Shell das Neuladen seines Fensters (terminal/73). Der Hauptprozess führt nur die Wirkungen aus, an einer Stelle:
 * `src/main/terminal/terminals.ts` (architecture/70, terminal/29).
 *
 * Invariante: Je Session gibt es höchstens einen Prozess, der in sie schreibt,
 * einen angehängten oder einen endenden. Die Fälle stehen in
 * `fixtures/terminal-lifecycle/cases.json`.
 *
 * Zustand, Ereignisse und Wirkungen stehen in `terminal-lifecycle-state.ts`,
 * die Schritte der Terminals ohne Session (Start und Shell) in
 * `terminal-lifecycle-owned.ts`; hier die Terminals der Sessions und `next`.
 */
import type { ConnectionId, SessionId } from '../brands'
import type { AttachId } from '../claude/claude-cli'
import type { PtyExit, TerminalSize } from '../terminal'
import { beginEnding, stepEnding, type EndingEvent } from './terminal-ending'
import {
  RECONNECT_WITHIN_MS,
  SHOW_ALL_AFTER_MS,
  forPty,
  same,
  without,
  type Attached,
  type Detached,
  type Lifecycle,
  type LifecycleEffect,
  type LifecycleEvent,
  type LifecycleStep,
  type LifecycleTimer,
  type Of,
  type Owned,
  type Waiting
} from './terminal-lifecycle-state'
import {
  endAll,
  endShells,
  endStart,
  finishShell,
  holdShells,
  liveStart,
  openShell,
  openStart,
  shellAck,
  shellClose,
  shellExit,
  shellOutput,
  shellResize,
  shellUnclaimed,
  shellWrite,
  startAck,
  startResize,
  startWrite,
  stepOwned,
  stepStart
} from './terminal-lifecycle-owned'

export { LOST_AFTER_MS } from './terminal-ending'
export {
  RECONNECT_WITHIN_MS,
  SHOW_ALL_AFTER_MS,
  noTerminals,
  type Lifecycle,
  type LifecycleEffect,
  type LifecycleEvent,
  type LifecycleTimer
} from './terminal-lifecycle-state'

/** Das Ende, das die App dem Fenster meldet, wenn sie das Terminal zum Beenden der Session trennt. */
const STOPPING_EXIT: PtyExit = { kind: 'exited', code: 0, beforeOutput: false, killed: true }

/** Die Sessions mit offenem Terminal. */
const openSessions = (state: Lifecycle): SessionId[] => Object.values(state.attached).map((open) => open.sessionId)

/** Die Session, deren offenes Terminal diese PTY ist. */
function sessionOf(state: Lifecycle, pty: number): SessionId | undefined {
  return Object.values(state.attached).find((open) => open.pty === pty)?.sessionId
}

/** Die endenden PTYs der Session, auch die unter ihrer alten ID (`movedTo`). */
export function endingOf(state: Lifecycle, sessionId: SessionId, attachId?: AttachId): number[] {
  return Object.entries(state.ending).flatMap(([pty, ending]) => {
    const sameAttach = attachId !== undefined && ending.attachId === attachId
    return sameAttach || ending.sessionId === sessionId || ending.successors?.includes(sessionId) ? [Number(pty)] : []
  })
}

/** Wartepartner für einen Schreiber. Nach Fristablauf muss der Aufrufer neu versuchen. */
export function waitingOnWriters(state: Lifecycle, sessionId: SessionId): number[] | 'busy' {
  const ending = endingOf(state, sessionId)
  return ending.some((pty) => state.ending[pty]!.waitExpired) ? 'busy' : ending
}

function attachStarting(state: Lifecycle, { sessionId, owner }: Of<'attach-starting'>): LifecycleStep {
  const waiting: Waiting = { token: state.nextId, owner }
  return same({ ...state, nextId: state.nextId + 1, attaching: { ...state.attaching, [sessionId]: waiting } })
}

function attachDone(state: Lifecycle, { sessionId, token }: { sessionId: SessionId; token: number }): LifecycleStep {
  if (state.attaching[sessionId]?.token !== token) return same(state)
  return { state: { ...state, attaching: without(state.attaching, sessionId) }, effects: [] }
}

/** Die Größe beim Start: eine aus dem Anhängen desselben Fensters, sonst die angefragte. */
function startSize(state: Lifecycle, { sessionId, owner, size }: Of<'attach'>): TerminalSize {
  const waiting = state.attaching[sessionId]
  return waiting?.owner === owner && waiting.size ? waiting.size : size
}

/**
 * Die neue Seite hängt das gehaltene direkte Terminal wieder an (terminal/73):
 * Es startet kein zweiter Prozess; Ausgabe und Ende gehen an ihre Verbindung,
 * sie bekommt den Puffer (terminal/78), ihre Größe gilt.
 */
function reattach(state: Lifecycle, { away: _away, ...open }: Attached, event: Of<'attach'>): LifecycleStep {
  const { pty } = open
  const size = startSize(state, event)
  return {
    state: { ...state, attached: { ...state.attached, [open.sessionId]: open } },
    effects: [
      { kind: 'clear-timer', pty, timer: 'reconnect' },
      {
        kind: 'replay',
        pty,
        rows: size.rows,
        ...(event.connection !== undefined && { connection: event.connection })
      },
      { kind: 'resize', pty, size }
    ]
  }
}

/** Das neue Terminal einer Session, noch nicht gestartet; direkt (terminal/73), wenn das Anhängen es sagt. */
function openedTerminal({ sessionId, attachId, owner, direct }: Of<'attach'>, pty: number): Attached {
  return {
    sessionId,
    ...(attachId !== undefined && { attachId }),
    pty,
    owner,
    started: false,
    ...(direct && { direct })
  }
}

/**
 * Das Terminal gehört dem Fenster und der angefragten Session. Der Schreiber
 * ist zusätzlich durch die wirkliche kurze ID gebunden: Die CLI kann sie
 * zeitweise unter zwei Sessions melden. Eine Größe aus dem Anhängen gilt beim Start.
 */
function attach(state: Lifecycle, event: Of<'attach'>): LifecycleStep {
  const { sessionId, attachId, owner } = event
  const open = state.attached[sessionId]
  if (open?.away && open.owner === owner) return reattach(state, open, event)
  if (open) return { state, effects: open.owner === owner ? [] : [{ kind: 'refused', reason: 'elsewhere' }] }
  if (attachId !== undefined && Object.values(state.attached).some((other) => other.attachId === attachId))
    return { state, effects: [{ kind: 'refused', reason: 'elsewhere' }] }
  if (endingOf(state, sessionId, attachId).length) return { state, effects: [{ kind: 'refused', reason: 'ending' }] }
  const start = startSize(state, event)
  const pty = state.nextId
  const opened = openedTerminal(event, pty)
  return {
    state: { ...state, nextId: pty + 1, attached: { ...state.attached, [sessionId]: opened } },
    effects: [
      { kind: 'spawn', sessionId, pty, size: start },
      { kind: 'set-timer', pty, timer: 'show-all', ms: SHOW_ALL_AFTER_MS },
      { kind: 'changed' }
    ]
  }
}

/** Nur das Fenster, das das Terminal zeigt, tippt und ändert die Größe; ein gehaltenes nimmt nichts an. */
const shown = (open: Attached, owner: ConnectionId): boolean => open.owner === owner && !open.away

function resize(state: Lifecycle, { sessionId, owner, size }: Of<'resize'>): LifecycleStep {
  const open = state.attached[sessionId]
  if (open) return { state, effects: shown(open, owner) ? [{ kind: 'resize', pty: open.pty, size }] : [] }
  const waiting = state.attaching[sessionId]
  if (waiting?.owner !== owner) return same(state)
  return { state: { ...state, attaching: { ...state.attaching, [sessionId]: { ...waiting, size } } }, effects: [] }
}

function write(state: Lifecycle, { sessionId, owner, data }: Of<'write'>): LifecycleStep {
  const open = state.attached[sessionId]
  return { state, effects: open && shown(open, owner) ? [{ kind: 'write', pty: open.pty, data }] : [] }
}

/** Nur das Fenster, das das Terminal zeigt, bestätigt seine Ausgabe (terminal/78). */
function ack(state: Lifecycle, { sessionId, owner, chars, connection }: Of<'ack'>): LifecycleStep {
  const open = state.attached[sessionId]
  if (!open || !shown(open, owner)) return same(state)
  return { state, effects: [{ kind: 'acked', pty: open.pty, chars, ...(connection !== undefined && { connection }) }] }
}

/** Der Wartezustand kann enden, während der Prozess noch ungeklärt ist. */
function stepDetached(state: Lifecycle, pty: number, event: EndingEvent, processEnded?: true): LifecycleStep {
  const detached = state.ending[pty]
  if (!detached) return same(state)
  // Eine direkte Session ist selbst der Schreiber. Die Frist beendet nur das Warten (E399).
  const expired = !detached.attachId && event.type === 'timeout' && event.timer === 'force'
  const step = expired
    ? { ending: detached.ending, effects: [{ kind: 'settled' } as const] }
    : stepEnding(detached.ending, event)
  const effects = detached.waitExpired ? step.effects.filter(({ kind }) => kind !== 'settled') : step.effects
  if (!processEnded && step.ending === detached.ending && !effects.length) return same(state)
  const waitExpired = detached.waitExpired || effects.some(({ kind }) => kind === 'settled')
  const ending = processEnded
    ? without(state.ending, pty)
    : {
        ...state.ending,
        [pty]: { ...detached, ending: step.ending, ...(waitExpired && { waitExpired: true as const }) }
      }
  return { state: { ...state, ending }, effects: forPty(pty, effects) }
}

function started(state: Lifecycle, { pty }: { pty: number }): LifecycleStep {
  if (pty in state.starts) return stepStart(state, pty, { type: 'started' })
  if (pty in state.shells) return stepOwned(state, 'shells', pty, { type: 'started' }, finishShell)
  const sessionId = sessionOf(state, pty)
  if (sessionId === undefined) return stepDetached(state, pty, { type: 'started' })
  const open = state.attached[sessionId]!
  return { state: { ...state, attached: { ...state.attached, [sessionId]: { ...open, started: true } } }, effects: [] }
}

/** Ausgabe zeigt nur das offene Terminal; ein getrenntes schweigt, ein gehaltenes schreibt in seinen Puffer (terminal/78). */
function output(state: Lifecycle, { pty, data }: { pty: number; data: string }): LifecycleStep {
  // Ein Start zeigt alles bis zu seinem Ende: Das Ergebnis liest daraus die ID der Session.
  if (pty in state.starts) return { state, effects: [{ kind: 'show', pty, data }] }
  if (pty in state.shells) return shellOutput(state, pty, data)
  const sessionId = sessionOf(state, pty)
  if (sessionId === undefined) return same(state)
  return { state, effects: [{ kind: state.attached[sessionId]!.away ? 'hold' : 'show', pty, data }] }
}

/** Ein gehaltenes Terminal verliert seine Frist, wenn es vorher endet. */
const heldTimer = (open: Attached): LifecycleEffect[] =>
  open.away ? [{ kind: 'clear-timer', pty: open.pty, timer: 'reconnect' }] : []

/** Endet das offene Terminal von selbst, zeigt es noch das Zurückgehaltene: Darin steht, warum. */
function exit(state: Lifecycle, { pty, exit: how, processEnded }: Of<'exit'>): LifecycleStep {
  if (pty in state.starts) return stepStart(state, pty, { type: 'exit' }, how)
  if (pty in state.shells) return shellExit(state, pty, how)
  const sessionId = sessionOf(state, pty)
  if (sessionId === undefined) return stepDetached(state, pty, { type: 'exit' }, processEnded)
  const open = state.attached[sessionId]!
  const { attachId, started } = open
  const ending = processEnded
    ? state.ending
    : {
        ...state.ending,
        [pty]: {
          sessionId,
          ...(attachId !== undefined && { attachId }),
          ending: { stage: 'over' as const, started },
          waitExpired: true as const
        }
      }
  return {
    state: { ...state, attached: without(state.attached, sessionId), ending },
    effects: [
      ...heldTimer(open),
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
  const detached: Detached = {
    sessionId,
    ...(open.attachId !== undefined && { attachId: open.attachId }),
    ...(movedTo !== undefined && { successors: [movedTo] }),
    ending: begun.ending
  }
  return {
    state: {
      ...state,
      attached: without(state.attached, sessionId),
      ending: { ...state.ending, [pty]: detached }
    },
    effects: [
      ...heldTimer(open),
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
  { sessionId, owner, movedTo }: { sessionId: SessionId; owner?: ConnectionId; movedTo?: SessionId }
): LifecycleStep {
  const open = state.attached[sessionId]
  if (!open || open.owner !== (owner ?? open.owner)) return same(state)
  const step = detach(state, sessionId, [], movedTo)
  return { state: step.state, effects: [...step.effects, { kind: 'changed' }] }
}

/** Merkt die neue ID auch dann, wenn das alte Terminal schon endet. */
function cleared(state: Lifecycle, event: Of<'cleared'>): LifecycleStep {
  const { sessionId, movedTo } = event
  const pending = endingOf(state, sessionId)
  if (!pending.length) return detachPane(state, event)

  const ending = { ...state.ending }
  for (const pty of pending) {
    const own = ending[pty]!
    if (own.sessionId !== movedTo && !own.successors?.includes(movedTo))
      ending[pty] = { ...own, successors: [...(own.successors ?? []), movedTo] }
  }
  return detachPane({ ...state, ending }, event)
}

/**
 * Das Fenster lädt neu (terminal/73): Seine direkten Terminals laufen weiter
 * wie seine Shells, und die neue Seite hat `RECONNECT_WITHIN_MS`, sie wieder
 * anzuhängen. Ein schon gehaltenes behält seine Frist. Was das alte Fenster
 * nicht bestätigt hat, zählt nicht mehr (`away`, terminal/78).
 */
function holdDirect(done: LifecycleStep, owner: ConnectionId): LifecycleStep {
  return Object.values(done.state.attached)
    .filter((open) => open.owner === owner && open.direct && !open.away)
    .reduce<LifecycleStep>(
      (step, open) => ({
        state: { ...step.state, attached: { ...step.state.attached, [open.sessionId]: { ...open, away: true } } },
        effects: [
          ...step.effects,
          { kind: 'set-timer', pty: open.pty, timer: 'reconnect', ms: RECONNECT_WITHIN_MS },
          { kind: 'away', pty: open.pty }
        ]
      }),
      done
    )
}

/**
 * Mit dem Bereich des Fensters enden seine Terminals, seine Starts und seine
 * Shells; lädt es neu, bleiben die Shells (terminal/48) und die direkten
 * Terminals (terminal/73): Ein `claude attach` endet, Claude Code hält die
 * Session, und ein neues Anhängen zeichnet sie neu.
 */
function detachWindow(state: Lifecycle, { owner, reload }: { owner: ConnectionId; reload?: true }): LifecycleStep {
  const own = Object.values(state.attached).flatMap((open) =>
    open.owner === owner && !(reload && open.direct) ? [open.sessionId] : []
  )
  const step = detachAll(state, own)
  const detached: LifecycleStep = own.length
    ? { state: step.state, effects: [...step.effects, { kind: 'changed' }] }
    : step
  const ofWindow = (entry: Owned): boolean => entry.owner === owner
  const starts = endAll(reload ? holdDirect(detached, owner) : detached, 'starts', ofWindow)
  return reload ? holdShells(starts, owner) : endShells(starts, ofWindow)
}

/** Die Frist nach dem Neuladen ist um, und keine Seite hat das direkte Terminal wieder angehängt: Es endet wie beim Schließen. */
function directUnclaimed(state: Lifecycle, pty: number): LifecycleStep {
  const sessionId = sessionOf(state, pty)
  const open = sessionId === undefined ? undefined : state.attached[sessionId]
  if (!open?.away) return same(state)
  const { away: _away, ...back } = open
  const step = detach({ ...state, attached: { ...state.attached, [open.sessionId]: back } }, open.sessionId)
  return { state: step.state, effects: [...step.effects, { kind: 'changed' }] }
}

function timeout(state: Lifecycle, { pty, timer }: { pty: number; timer: LifecycleTimer }): LifecycleStep {
  // Nur eine Shell und ein direktes Terminal haben eine Frist nach dem Neuladen.
  if (timer === 'reconnect') return pty in state.shells ? shellUnclaimed(state, pty) : directUnclaimed(state, pty)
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

type Handlers = {
  [K in LifecycleEvent['type']]: (state: Lifecycle, event: Of<K>) => LifecycleStep
}

const handlers: Handlers = {
  'attach-starting': attachStarting,
  'attach-done': attachDone,
  attach,
  resize,
  write,
  ack,
  started,
  output,
  exit,
  detach: detachPane,
  cleared,
  close,
  'force-session': (state, { sessionId, pty }) => {
    const pending = state.ending[pty]
    if (
      !pending?.waitExpired ||
      pending.attachId ||
      pending.sessionId !== sessionId ||
      pending.ending.stage !== 'asked'
    )
      return same(state)
    return { state, effects: [{ kind: 'kill', pty, mode: 'force' }] }
  },
  'detach-window': detachWindow,
  'detach-all': (state) =>
    endShells(
      endAll(detachAll(state, openSessions(state)), 'starts', () => true),
      () => true
    ),
  timeout,
  start: openStart,
  'start-write': startWrite,
  'start-resize': startResize,
  'start-ack': startAck,
  'start-close': (state, { owner, requestId }) => endStart(state, liveStart(state, owner, requestId)),
  'start-stop': (state, { pty }) => endStart(state, pty),
  'shell-open': openShell,
  'shell-write': shellWrite,
  'shell-resize': shellResize,
  'shell-ack': shellAck,
  'shell-close': shellClose
}

/** Ein Ereignis, und was daraufhin geschieht. */
export function next(state: Lifecycle, event: LifecycleEvent): LifecycleStep {
  const handle = handlers[event.type] as (state: Lifecycle, event: LifecycleEvent) => LifecycleStep
  return handle(state, event)
}
