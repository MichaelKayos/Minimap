/**
 * Die Terminals ohne Session im Lebenszyklus (`terminal-lifecycle.ts`): das
 * Start-Terminal (`claude --bg` im Fenster) und die Shell (terminal/42). Beide
 * gehören ihrem Fenster und enden auf dieselbe Art.
 */
import { CLOUD_SHELL_PREFIX } from './shell-name'
import type { ConnectionId } from '../brands'
import { exitCodeOfPty, type PtyExit, type TerminalSize } from '../terminal'
import { beginEnding, stepEnding, type KillMode, type EndingEffect, type EndingEvent } from './terminal-ending'
import {
  RECONNECT_WITHIN_MS,
  SHOW_ALL_AFTER_MS,
  forPty,
  same,
  without,
  type Lifecycle,
  type LifecycleEffect,
  type LifecycleStep,
  type Of,
  type Owned,
  type Shell,
  type Start
} from './terminal-lifecycle-state'

/** Die Einträge der Terminals ohne Session, nach PTY. */
type OwnedKind = 'starts' | 'shells'

/** Wie die App sie zu enden bittet: Ein Start hört auf `terminate`, eine Shell auf SIGHUP (Entscheidung 15). */
const ASK: Readonly<Record<OwnedKind, Exclude<KillMode, 'force'>>> = { starts: 'terminate', shells: 'hangup' }

/** Die laufende PTY des Fensters, auf die `match` passt; eine endende zählt nicht mehr. */
function liveOwned<K extends OwnedKind>(
  state: Lifecycle,
  kind: K,
  owner: ConnectionId,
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

const withOwned = (state: Lifecycle, kind: OwnedKind, pty: number, entry: Owned | Shell): Lifecycle => ({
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
export function endAll(done: LifecycleStep, kind: OwnedKind, which: (entry: Owned) => boolean): LifecycleStep {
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
export function stepOwned(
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
export const liveStart = (state: Lifecycle, owner: ConnectionId, requestId: number): number | undefined =>
  liveOwned(state, 'starts', owner, (start) => start.requestId === requestId)

/** Bittet den Start zu enden (`terminate`). Endet er schon, geschieht nichts. */
export const endStart = (state: Lifecycle, pty: number | undefined): LifecycleStep => endOwned(state, 'starts', pty)

/** Der Kill eines vorigen Starts steht zuletzt (siehe `beginEnding`). */
export function openStart(
  state: Lifecycle,
  { owner, requestId, size }: { owner: ConnectionId; requestId: number; size: TerminalSize }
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
export function startWrite(
  state: Lifecycle,
  { owner, requestId, data }: { owner: ConnectionId; requestId: number; data: string }
): LifecycleStep {
  const pty = liveStart(state, owner, requestId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'write', pty, data }] }
}

/** Nur das Fenster des Starts bestätigt seine Ausgabe (terminal/78). */
export function startAck(
  state: Lifecycle,
  { owner, requestId, chars }: { owner: ConnectionId; requestId: number; chars: number }
): LifecycleStep {
  const pty = liveStart(state, owner, requestId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'acked', pty, chars }] }
}

export function startResize(
  state: Lifecycle,
  { owner, requestId, size }: { owner: ConnectionId; requestId: number; size: TerminalSize }
): LifecycleStep {
  const pty = liveStart(state, owner, requestId)
  return { state, effects: pty === undefined ? [] : [{ kind: 'resize', pty, size }] }
}

/**
 * Ein Schritt im Leben eines Starts. Er endet mit einem Ergebnis, sobald sein
 * Prozess endet oder die App ihn nach dem harten Beenden verloren gibt: Sonst
 * wartete der Start für immer (terminal/29).
 */
export function stepStart(state: Lifecycle, pty: number, event: EndingEvent, how?: PtyExit): LifecycleStep {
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

/** Die Shell des Fensters mit dieser Nummer, die nicht endet: offen, ohne Fenster oder beendet. */
const liveShell = (state: Lifecycle, owner: ConnectionId, shellId: string): number | undefined =>
  liveOwned(state, 'shells', owner, (shell) => shell.shellId === shellId)

/** Die offene Shell mit dieser Nummer, deren Fenster sie zeigt: Nur sie nimmt Eingabe, Größe und Bestätigung an. */
const shownShell = (state: Lifecycle, owner: ConnectionId, shellId: string): number | undefined =>
  liveOwned(state, 'shells', owner, (shell) => shell.shellId === shellId && !shell.away && !shell.exited)

/** Die Shell, wieder mit Fenster. */
const back = ({ away: _away, ...shell }: Shell): Shell => shell

/**
 * Ohne Startmarke und ohne `changed`: Eine Shell zeigt alles von Anfang an und
 * ist keine Session. Gibt es die Nummer schon, öffnet die neue Seite sie nach
 * dem Neuladen wieder (`reopenShell`).
 */
export function openShell(
  state: Lifecycle,
  { owner, shellId, size, connection, awaitView }: Of<'shell-open'>
): LifecycleStep {
  const known = liveShell(state, owner, shellId)
  if (known !== undefined) return reopenShell(state, known, size, connection)
  const pty = state.nextId
  const shell: Shell = { owner, shellId, started: false, ...(awaitView && { away: true as const }) }
  const effects: LifecycleEffect[] = [{ kind: 'spawn', pty, size }]
  // Bis die Kachel steht, geht die erste Ausgabe durch denselben Puffer wie beim Neuladen.
  if (awaitView) effects.push({ kind: 'set-timer', pty, timer: 'reconnect', ms: RECONNECT_WITHIN_MS })
  return {
    state: withOwned({ ...state, nextId: pty + 1 }, 'shells', pty, shell),
    effects
  }
}

/**
 * Die neue Seite öffnet eine Shell, die es schon gibt (terminal/48): eine ohne
 * Fenster bekommt ihre Größe und schickt ihren Puffer, eine beendete ihren
 * Puffer und ihr Ende. Eine offene, die das Fenster zeigt, bleibt, wie sie
 * ist; nur ihre Flusskontrolle beginnt neu (`shell-reopened`, terminal/42).
 */
function reopenShell(state: Lifecycle, pty: number, size: TerminalSize, connection: string | undefined): LifecycleStep {
  const shell = state.shells[pty]!
  const receiver = connection === undefined ? {} : { connection }
  if (shell.exited)
    return {
      state,
      effects: [
        { kind: 'replay', pty, ...receiver },
        { kind: 'shell-exit', pty, exit: shell.exited }
      ]
    }
  // Das Fenster zeigt sie schon: Nur sein Terminal ist neu, das alte bestätigt nichts mehr (terminal/42).
  if (!shell.away) return { state, effects: [{ kind: 'shell-reopened', pty, ...receiver }] }
  return {
    state: withOwned(state, 'shells', pty, back(shell)),
    effects: [
      { kind: 'clear-timer', pty, timer: 'reconnect' },
      { kind: 'replay', pty, rows: size.rows, ...receiver },
      { kind: 'resize', pty, size }
    ]
  }
}

/** Nur das Fenster, das sie zeigt, tippt und ändert die Größe; eine endende, beendete oder fensterlose nimmt nichts an. */
export function shellWrite(state: Lifecycle, { owner, shellId, data, connection }: Of<'shell-write'>): LifecycleStep {
  const pty = shownShell(state, owner, shellId)
  const receiver = connection === undefined ? {} : { connection }
  return { state, effects: pty === undefined ? [] : [{ kind: 'write', pty, data, ...receiver }] }
}

export function shellResize(state: Lifecycle, { owner, shellId, size, connection }: Of<'shell-resize'>): LifecycleStep {
  const pty = shownShell(state, owner, shellId)
  const receiver = connection === undefined ? {} : { connection }
  return { state, effects: pty === undefined ? [] : [{ kind: 'resize', pty, size, ...receiver }] }
}

export function shellAck(state: Lifecycle, { owner, shellId, chars, connection }: Of<'shell-ack'>): LifecycleStep {
  const pty = shownShell(state, owner, shellId)
  const receiver = connection === undefined ? {} : { connection }
  return { state, effects: pty === undefined ? [] : [{ kind: 'acked', pty, chars, ...receiver }] }
}

/** Eine endende Shell hat kein Fenster mehr; lädt ihr Fenster neu, kommt die Ausgabe nur in den Puffer. */
export function shellOutput(state: Lifecycle, pty: number, data: string): LifecycleStep {
  const shell = state.shells[pty]!
  if (shell.ending || shell.exited) return same(state)
  return { state, effects: [shell.away ? { kind: 'hold', pty, data } : { kind: 'show', pty, data }] }
}

/**
 * Das Fenster lädt neu (terminal/48): Seine offenen Shells laufen weiter, ihre
 * Ausgabe wird gehalten, und die neue Seite hat `RECONNECT_WITHIN_MS`, sie
 * wieder zu öffnen. Beendete bleiben, wie sie sind.
 */
export function holdShells(done: LifecycleStep, owner: ConnectionId): LifecycleStep {
  return Object.keys(done.state.shells)
    .map(Number)
    .filter((pty) => {
      const shell = done.state.shells[pty]!
      return shell.owner === owner && !shell.ending && !shell.exited && !shell.away
    })
    .reduce<LifecycleStep>(
      (step, pty) => ({
        state: withOwned(step.state, 'shells', pty, { ...step.state.shells[pty]!, away: true }),
        effects: [
          ...step.effects,
          { kind: 'set-timer', pty, timer: 'reconnect', ms: RECONNECT_WITHIN_MS },
          { kind: 'away', pty }
        ]
      }),
      done
    )
}

/** Beendet jede Shell, auf die `which` passt; eine beendete fällt heraus, eine ohne Fenster verliert ihre Frist. */
export function endShells(done: LifecycleStep, which: (entry: Owned) => boolean): LifecycleStep {
  return Object.keys(done.state.shells)
    .map(Number)
    .filter((pty) => which(done.state.shells[pty]!))
    .reduce<LifecycleStep>((step, pty) => {
      const shell = step.state.shells[pty]!
      if (shell.exited)
        return { state: { ...step.state, shells: without(step.state.shells, pty) }, effects: step.effects }
      const cleared: LifecycleEffect[] = shell.away ? [{ kind: 'clear-timer', pty, timer: 'reconnect' }] : []
      const ended = endOwned(withOwned(step.state, 'shells', pty, back(shell)), 'shells', pty)
      return { state: ended.state, effects: [...step.effects, ...cleared, ...ended.effects] }
    }, done)
}

/** Die Frist nach dem Neuladen ist um, und keine Seite hat die Shell wieder geöffnet: Sie endet wie beim Schließen. */
export function shellUnclaimed(state: Lifecycle, pty: number): LifecycleStep {
  const shell = state.shells[pty]!
  return shell.away ? endOwned(withOwned(state, 'shells', pty, back(shell)), 'shells', pty) : same(state)
}

/**
 * Das Fenster schließt seine Shell (terminal/43), wie beim Schließen des
 * Fensters (`endShells`): Eine offene endet (`hangup`, nach 3 s `force`), ohne
 * dass ihr Ende noch jemandem gemeldet wird; eine ohne Fenster verliert ihre
 * Frist; eine beendete fällt heraus, auch wenn sie gerade erst endete.
 */
export function shellClose(
  state: Lifecycle,
  { owner, shellId }: { owner: ConnectionId; shellId: string }
): LifecycleStep {
  const pty = liveShell(state, owner, shellId)
  if (pty === undefined) return same(state)
  const shell = state.shells[pty]
  return endShells(same(state), (entry) => entry === shell)
}

/** Verloren nach dem harten Beenden: Die Shell fällt heraus, ohne Meldung ans Fenster (das es nicht mehr gibt). */
export const finishShell: Finish = (state, pty, ending) => ({
  state: { ...state, shells: without(state.shells, pty) },
  effects: forPty(pty, ending)
})

/**
 * Endet sie von selbst, erfährt es ihr Fenster, nach dem Neuladen erst beim
 * Wiederöffnen; endet sie mit Code 0, fällt sie weg wie ihre Kachel
 * (Entscheidung 10). Cloud-Ausgaben bleiben auch nach Erfolg zum Lesen erhalten. Endet sie, weil die App sie beendete, wartet niemand mehr.
 */
export function shellExit(state: Lifecycle, pty: number, how: PtyExit): LifecycleStep {
  const shell = state.shells[pty]!
  if (shell.ending) return finishShell(state, pty, stepEnding(shell.ending, { type: 'exit' }).effects)
  const clean = !shell.shellId.startsWith(CLOUD_SHELL_PREFIX) && how.kind === 'exited' && exitCodeOfPty(how) === 0
  return {
    state: clean
      ? { ...state, shells: without(state.shells, pty) }
      : withOwned(state, 'shells', pty, { ...back(shell), exited: how }),
    effects: [
      { kind: 'end-output', pty },
      shell.away ? { kind: 'clear-timer', pty, timer: 'reconnect' } : { kind: 'shell-exit', pty, exit: how }
    ]
  }
}
