/**
 * Der Zugang zu einer Session als reine Funktion (sessions/48): wer sie
 * anhängen, fortsetzen, beenden oder umbenennen darf und worauf er dafür
 * wartet. Der Zustand enthält den Lebenszyklus der Terminals
 * (`terminal-lifecycle.ts`); dessen Ereignisse kommen als `terminal` herein,
 * seine Wirkungen gehen unverändert hinaus. Keine Zeit, kein Node, keine
 * Seiten: Fenster sind Zahlen, Starts, Fortsetzen und Anhängen tragen Nummern
 * des Aufrufers. Ausgeführt in `src/main/terminal/terminals.ts`.
 *
 * Ein Anhängen geht durch Stufen: auf Starts anderer Fenster warten, die zur
 * Umgebung gehören können (sessions/46); die Reservierung einer neuen Session
 * prüfen; auf jedes laufende Fortsetzen warten; auf das Beenden der Session
 * warten und die kurze ID nachschlagen, ohne dass ein Beenden dazwischenkommt;
 * prüfen (Umgebung, anderes Fenster, im Aufrufer); auf ein endendes `attach`
 * der Session warten (auch unter alter ID nach `/clear`, terminal/28); dann
 * die aktuelle Prüfung atomar freigeben, sofern die Seite und die Stopprunde
 * noch gelten (terminal/23, sessions/61).
 *
 * Invariante: Je Session höchstens ein Prozess, der in sie schreibt: ein
 * angehängtes `claude attach`, ein endendes oder ein laufendes Fortsetzen.
 * Die Fälle stehen in `fixtures/session-access/cases.json`.
 */
import { cwdMatches, type PathPlatform } from '../path-containment'
import { waitingOnWriters, next as nextTerminals, type LifecycleEvent } from '../terminal/terminal-lifecycle'
import type {
  AccessEffect,
  AccessEvent,
  AccessOwnEffect,
  AccessStep,
  Attempt,
  AttemptPhase,
  Of,
  Resume,
  SessionAccess
} from './session-access-model'
import type { ConnectionId, SessionId } from '../brands'

import { beginTyping, endTyping } from './session-typing'
import { cancelResume, resumeBegin } from './session-resume-access'

export type { AccessEffect, AccessEvent, SessionAccess } from './session-access-model'

export { noAccess } from './session-access-model'

const same = (state: SessionAccess): AccessStep => ({ state, effects: [] })

function without<T>(record: Readonly<Record<string, T>>, key: string | number): Record<string, T> {
  const { [key]: _gone, ...rest } = record
  return rest
}

/** Hängt die Wirkungen eines Schritts an. */
function andThen(done: AccessStep, step: (state: SessionAccess) => AccessStep): AccessStep {
  const next = step(done.state)
  return { state: next.state, effects: [...done.effects, ...next.effects] }
}

// --- Abfragen ---

/** Ein Fortsetzen, das noch kein Ergebnis hat. */
const inProgress = (resume: Resume | undefined): boolean => !!resume && resume.stage !== 'done'

// --- Das Anhängen in Stufen ---

/**
 * Kann eine Session aus einem Start in den Ordnern `started` auch zur Umgebung
 * mit den Ordnern `asking` gehören? Ja, wenn ein Ordner der einen Seite einen
 * der anderen enthält (`cwdMatches`): Der Startordner kann ein Unterordner
 * sein, und eine Umgebung zählt die Sessions ihrer Worktrees mit, wo diese auch
 * liegen (worktree-management/08). Zu den Ordnern gehört je Seite die Umgebung selbst.
 */
function mayShareSessions(started: readonly string[], asking: readonly string[], platform: PathPlatform): boolean {
  return started.some((one) =>
    asking.some((other) => cwdMatches(one, other, platform) || cwdMatches(other, one, platform))
  )
}

const withAttempt = (state: SessionAccess, id: number, attempt: Attempt): SessionAccess => ({
  ...state,
  attaching: { ...state.attaching, [id]: attempt }
})

/** Die Fortsetzen ohne Ergebnis, nach Nummer. */
const resumesInProgress = (state: SessionAccess): number[] =>
  Object.values(state.resuming)
    .filter(inProgress)
    .map((resume) => resume.id)

/** Beendet das Anhängen ohne PTY. */
function deny(
  state: SessionAccess,
  id: number,
  reason: Extract<AccessEffect, { kind: 'denied' }>['reason']
): AccessStep {
  const attempt = state.attaching[id]!
  return {
    state: withAttempt(state, id, { ...attempt, phase: 'over' }),
    effects: [{ kind: 'denied', attempt: id, reason }]
  }
}

/** Übernimmt `attachId` und `direct` aus einer Reservierung oder einem Fortsetzen. */
const directOrAttach = (source: { attachId?: Attempt['attachId']; direct?: true | undefined }) => ({
  ...(source.attachId !== undefined && { attachId: source.attachId }),
  ...(source.direct && { direct: true as const })
})

/** Die neue Session gehört einem anderen Fenster; sonst nimmt das Anhängen die Reservierung. */
function afterStarts(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  const reservation = state.reserved[attempt.sessionId]
  if (reservation && reservation.owner !== attempt.owner) return deny(state, id, 'reserved')
  const taken = { ...state, reserved: without(state.reserved, attempt.sessionId) }
  const own = reservation && { ...directOrAttach(reservation), own: true as const, launch: reservation.launch }
  return advance(
    withAttempt(taken, id, { ...attempt, ...own, phase: 'resumes', resumes: resumesInProgress(state) }),
    id
  )
}

/** Ein anderes Fenster hat sie fortgesetzt; ein eigenes Fortsetzen gibt die kurze ID. */
function afterResumes(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  const resume = state.resuming[attempt.sessionId]
  if (resume && resume.owner !== attempt.owner) return deny(state, id, 'resuming')
  const own = (resume?.attachId !== undefined || resume?.direct) && {
    ...directOrAttach(resume),
    own: true as const,
    launch: undefined
  }
  return advance(
    withAttempt(state, id, { ...attempt, ...own, ...(resume && { resumeClaim: resume.id }), phase: 'stop' }),
    id
  )
}

function lookUp(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  const currentRound = state.rounds[attempt.sessionId] ?? 0
  const fresh = currentRound === attempt.beganDuring ? attempt : forgetCheck(attempt)
  const generation = fresh.generation + 1
  return {
    state: withAttempt(state, id, { ...fresh, phase: 'lookup', generation }),
    effects: [{ kind: 'look-up', attempt: id, generation, ...directOrAttach(fresh) }]
  }
}

/** Prüft die Reservierung und ein Fortsetzen, die seit der letzten Prüfung hinzugekommen sein können. */
function admissionBlocked(state: SessionAccess, id: number, attempt: Attempt): AccessStep | undefined {
  const reserved = state.reserved[attempt.sessionId]
  if (reserved && reserved.owner !== attempt.owner) return deny(state, id, 'reserved')
  if (reserved) return afterStarts(state, id, attempt)
  const resume = state.resuming[attempt.sessionId]
  if (resume && inProgress(resume))
    return same(withAttempt(state, id, { ...forgetCheck(attempt), phase: 'resumes', resumes: [resume.id] }))
  if (resume && resume.id !== attempt.resumeClaim) return afterResumes(state, id, attempt)
}

function forgetCheck(attempt: Attempt): Attempt {
  return { ...attempt, attachId: undefined, direct: undefined, own: undefined, launch: undefined }
}

function beforeReady(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  return (
    admissionBlocked(state, id, attempt) ?? {
      state: withAttempt(state, id, { ...attempt, phase: 'ready' }),
      effects: [{ kind: 'ready', attempt: id, generation: attempt.generation }]
    }
  )
}

type Stage = (state: SessionAccess, id: number, attempt: Attempt) => AccessStep

/** Hier wartet es auf eine Antwort des Hauptprozesses oder auf sein Ende. */
const waits: Stage = (state) => same(state)

/** Je Stufe: weiter, sobald nichts mehr aufhält. */
const stages: Record<AttemptPhase, Stage> = {
  starts: (state, id, attempt) =>
    attempt.starts.some((start) => start in state.starts) ? same(state) : afterStarts(state, id, attempt),
  resumes: (state, id, attempt) =>
    attempt.resumes.some((resume) => resumesInProgress(state).includes(resume))
      ? same(state)
      : afterResumes(state, id, attempt),
  stop: (state, id, attempt) => (attempt.sessionId in state.stopping ? same(state) : lookUp(state, id, attempt)),
  ending: (state, id, attempt) => (attempt.ending.length ? same(state) : beforeReady(state, id, attempt)),
  lookup: waits,
  check: waits,
  ready: waits,
  over: waits
}

/** Geht so weit, wie nichts mehr aufhält. */
function advance(state: SessionAccess, id: number): AccessStep {
  const attempt = state.attaching[id]
  return attempt ? stages[attempt.phase](state, id, attempt) : same(state)
}

/** Jedes Anhängen, das in dieser Stufe wartet, einen Schritt weiter. */
function advanceAll(state: SessionAccess, phase: AttemptPhase): AccessStep {
  return Object.keys(state.attaching)
    .map(Number)
    .filter((id) => state.attaching[id]!.phase === phase)
    .reduce<AccessStep>((done, id) => andThen(done, (current) => advance(current, id)), same(state))
}

function attachBegin(
  state: SessionAccess,
  { attempt: id, sessionId, owner, connection, environment, folders = [] }: Of<'attach-begin'>
): AccessStep {
  // Die Größe, die während des Wartens kommt, gilt beim Start der PTY.
  const starting = nextTerminals(state.terminals, { type: 'attach-starting', sessionId, owner })
  const token = starting.state.attaching[sessionId]!.token
  const starts = Object.keys(state.starts)
    .map(Number)
    .filter((start) => {
      const { owner: starter, environment: path, folders: started = [], platform } = state.starts[start]!
      // Ohne bekannte Umgebung wartet es sicherheitshalber auf jeden Start.
      if (starter === owner) return false
      return environment === undefined || mayShareSessions([path, ...started], [environment, ...folders], platform)
    })
  const attempt: Attempt = {
    sessionId,
    owner,
    ...(connection !== undefined && { connection }),
    token,
    phase: 'starts',
    starts,
    resumes: [],
    ending: [],
    beganDuring: state.rounds[sessionId] ?? 0,
    generation: 0
  }
  return advance(withAttempt({ ...state, terminals: starting.state }, id, attempt), id)
}

function lookedUp(state: SessionAccess, { attempt: id, generation, attachId, failed }: Of<'looked-up'>): AccessStep {
  const attempt = state.attaching[id]
  if (attempt?.phase !== 'lookup' || attempt.generation !== generation) return same(state)
  if (failed) return rejected(state, id, attempt)
  const found = { ...attempt, ...(attachId !== undefined && { attachId }), phase: 'check' as const }
  return {
    state: withAttempt(state, id, found),
    effects: [
      {
        kind: 'check',
        ...(found.launch && { launch: found.launch }),
        attempt: id,
        generation,
        ...directOrAttach(found),
        own: !!found.own
      }
    ]
  }
}

function rejected(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  return {
    state: withAttempt(state, id, { ...attempt, phase: 'over' }),
    effects: [{ kind: 'attach-rejected' }]
  }
}

/** Ein endendes `attach` der Session läuft erst zu Ende, dann kommt das neue. */
function checked(state: SessionAccess, { attempt: id, generation, failed }: Of<'checked'>): AccessStep {
  const attempt = state.attaching[id]
  if (attempt?.phase !== 'check' || attempt.generation !== generation) return same(state)
  if (failed) return rejected(state, id, attempt)
  const ending = waitingOnWriters(state.terminals, attempt.sessionId)
  if (ending === 'busy') return deny(state, id, 'busy')
  return advance(withAttempt(state, id, { ...attempt, phase: 'ending', ending }), id)
}

function admit(state: SessionAccess, { attempt: id, generation, attachId, size }: Of<'attach-admit'>): AccessStep {
  const attempt = state.attaching[id]
  if (attempt?.phase !== 'ready' || attempt.generation !== generation) return same(state)
  const blocked = admissionBlocked(state, id, attempt)
  if (blocked) return blocked
  const { sessionId, owner, direct, connection } = attempt
  const admitted = terminal(withAttempt(state, id, { ...attempt, phase: 'over' }), {
    type: 'attach',
    sessionId,
    ...(attachId !== undefined && { attachId }),
    owner,
    size,
    ...(direct && { direct }),
    ...(connection !== undefined && { connection })
  })
  return { state: admitted.state, effects: [...admitted.effects, { kind: 'attach-admitted' }] }
}

/** Nach dem Anhängen, gelungen oder nicht, ist die Session nicht mehr für das Fortsetzen reserviert. */
function attachEnd(state: SessionAccess, { attempt: id }: { attempt: number }): AccessStep {
  const attempt = state.attaching[id]
  if (!attempt) return same(state)
  const { sessionId, token } = attempt
  const resume = state.resuming[sessionId]
  const release = resume?.id === attempt.resumeClaim && resume?.stage === 'done'
  const done = nextTerminals(state.terminals, { type: 'attach-done', sessionId, token })
  return {
    state: {
      ...state,
      terminals: done.state,
      attaching: without(state.attaching, id),
      resuming: release ? without(state.resuming, sessionId) : state.resuming
    },
    effects: done.effects
  }
}

// --- Starts, Fortsetzen, Beenden, Umbenennen ---

function startDone(state: SessionAccess, { start, session }: Of<'start-done'>): AccessStep {
  const owner = state.starts[start]?.owner
  const remaining = { ...state, starts: without(state.starts, start) }
  // Ihr Fenster kann sie schon angehängt haben, weil sie im Hintergrund läuft.
  const reserve = owner !== undefined && session && !(session.id in state.terminals.attached)
  const reserved = reserve
    ? {
        ...remaining,
        reserved: {
          ...state.reserved,
          [session.id]: { owner, ...directOrAttach(session), ...(session.launch && { launch: session.launch }) }
        }
      }
    : remaining
  return advanceAll(reserved, 'starts')
}

function resumeDone(
  state: SessionAccess,
  { resume: id, sessionId, keep, attachId, direct }: Of<'resume-done'>
): AccessStep {
  const resume = state.resuming[sessionId]
  if (resume?.id !== id) return same(state)
  // Hat ihr Fenster sie inzwischen angehängt, ist nichts mehr zu reservieren.
  const stays = keep && !resume.abandoned && !(sessionId in state.terminals.attached)
  const resuming = stays
    ? { ...state.resuming, [sessionId]: { ...resume, stage: 'done' as const, ...directOrAttach({ attachId, direct }) } }
    : without(state.resuming, sessionId)
  return advanceAll({ ...state, resuming }, 'resumes')
}

/** Der Eintrag entsteht ohne Warten: So kommt kein Anhängen dazwischen. */
function stopBegin(state: SessionAccess, { sessionId }: { sessionId: SessionId }): AccessStep {
  if (sessionId in state.stopping) return { state, effects: [{ kind: 'stop-joined', sessionId }] }
  const resume = state.resuming[sessionId]
  if (resume?.stage === 'running') return { state, effects: [{ kind: 'stop-refused', sessionId }] }
  const cancelling = resume?.stage === 'waiting'
  const stopping: SessionAccess = {
    ...state,
    stopping: { ...state.stopping, [sessionId]: true as const },
    resuming: cancelling ? without(state.resuming, sessionId) : state.resuming,
    rounds: { ...state.rounds, [sessionId]: (state.rounds[sessionId] ?? 0) + 1 }
  }
  const waiting = Object.entries(stopping.attaching).reduce((current, [id, attempt]) => {
    if (attempt.sessionId !== sessionId || !canWaitForStop(attempt.phase)) return current
    return withAttempt(current, Number(id), { ...forgetCheck(attempt), phase: 'stop', ending: [] })
  }, stopping)
  const stoppingStep: AccessStep = { state: waiting, effects: [{ kind: 'stop-run', sessionId }] }
  if (!cancelling) return stoppingStep
  return andThen({ state: waiting, effects: [...stoppingStep.effects, cancelResume(resume)] }, (current) =>
    advanceAll(current, 'resumes')
  )
}

function canWaitForStop(phase: AttemptPhase): boolean {
  return phase === 'lookup' || phase === 'check' || phase === 'ending' || phase === 'ready'
}

function denyAttempts(
  state: SessionAccess,
  reason: Extract<AccessEffect, { kind: 'denied' }>['reason'],
  matches: (attempt: Attempt) => boolean
): AccessStep {
  return Object.entries(state.attaching)
    .filter(([, attempt]) => attempt.phase !== 'over' && matches(attempt))
    .reduce<AccessStep>((done, [id]) => andThen(done, (current) => deny(current, Number(id), reason)), same(state))
}

function stopDone(state: SessionAccess, { sessionId, stopped }: Of<'stop-done'>): AccessStep {
  if (!(sessionId in state.stopping)) return same(state)
  const waiting = { ...state, stopping: without(state.stopping, sessionId) }
  const round = state.rounds[sessionId] ?? 0
  const done = stopped
    ? denyAttempts(waiting, 'stopped', (attempt) => attempt.sessionId === sessionId && attempt.beganDuring < round)
    : same(waiting)
  return andThen(done, (current) => advanceAll(current, 'stop'))
}

/**
 * Was ein Fenster hält, endet mit seinem Bereich: Terminals und Starts im
 * Lebenszyklus, Reservierungen, abgeschlossene Fortsetzen. Ein laufendes
 * Fortsetzen bleibt, bis es fertig ist: Sonst begänne ein zweites. Ein
 * Anhängen der Seite startet keine PTY mehr.
 */
function windowGone(state: SessionAccess, { owner, reload }: { owner: ConnectionId; reload?: true }): AccessStep {
  const reserved = Object.fromEntries(Object.entries(state.reserved).filter(([, held]) => held.owner !== owner))
  const effects: AccessOwnEffect[] = []
  const resuming = Object.fromEntries(
    Object.entries(state.resuming).flatMap(([sessionId, resume]): [string, Resume][] => {
      if (resume.owner !== owner) return [[sessionId, resume]]
      if (resume.stage === 'running') return [[sessionId, { ...resume, abandoned: true }]]
      if (resume.stage === 'waiting') effects.push(cancelResume(resume))
      return []
    })
  )
  const cancelled = denyAttempts({ ...state, reserved, resuming }, 'gone', (attempt) => attempt.owner === owner)
  const detached = andThen({ state: cancelled.state, effects: [...effects, ...cancelled.effects] }, (current) =>
    terminal(current, { type: 'detach-window', owner, ...(reload && { reload }) })
  )
  return effects.length ? andThen(detached, (current) => advanceAll(current, 'resumes')) : detached
}

/**
 * `settled` beendet die Wartezeit. Nur ein Prozessnachweis lässt den bisherigen
 * Schreiber aus `ending` fallen und gibt das Fortsetzen oder Anhängen frei.
 */
function terminal(state: SessionAccess, event: LifecycleEvent): AccessStep {
  // Zwischen automatisiertem Einfügen und Enter darf keine manuelle Eingabe an dasselbe PTY gelangen.
  if (event.type === 'write' && !event.automated && state.typing[event.sessionId] === 'prompt') return same(state)
  const step = nextTerminals(state.terminals, event)
  const settled = step.effects.flatMap((effect) =>
    effect.kind === 'settled' && effect.pty in state.terminals.ending ? [effect.pty] : []
  )
  const moved = { state: { ...state, terminals: step.state }, effects: step.effects }
  if (event.type === 'cleared')
    return andThen(moved, (current) =>
      denyAttempts(current, 'cleared', (attempt) => attempt.sessionId === event.sessionId)
    )
  return settled.length ? andThen(moved, (current) => settle(current, settled)) : moved
}

function settle(state: SessionAccess, ptys: readonly number[]): AccessStep {
  const expired = ptys.filter((pty) => pty in state.terminals.ending)
  const waiting = (ending: readonly number[]): boolean => ending.some((pty) => ptys.includes(pty))
  const timedOut = (ending: readonly number[]): boolean => ending.some((pty) => expired.includes(pty))
  const remaining = (ending: readonly number[]): number[] => ending.filter((pty) => !ptys.includes(pty))
  const declined = denyAttempts(state, 'busy', (attempt) => attempt.phase === 'ending' && timedOut(attempt.ending))
  const attaching = Object.fromEntries(
    Object.entries(declined.state.attaching).map(([id, attempt]) => [
      id,
      { ...attempt, ending: remaining(attempt.ending) }
    ])
  )
  const effects = [...declined.effects]
  const resuming = Object.fromEntries(
    Object.entries(state.resuming).flatMap(([sessionId, resume]): [string, Resume][] => {
      if (resume.stage !== 'waiting' || !waiting(resume.ending)) return [[sessionId, resume]]
      if (timedOut(resume.ending)) {
        effects.push(cancelResume(resume))
        return []
      }
      const ending = remaining(resume.ending)
      if (ending.length) return [[sessionId, { ...resume, ending }]]
      effects.push({ kind: 'resume-run', resume: resume.id, sessionId: resume.sessionId })
      return [[sessionId, { ...resume, ending, stage: 'running' }]]
    })
  )
  const ready = andThen({ state: { ...declined.state, attaching, resuming }, effects }, (current) =>
    advanceAll(current, 'ending')
  )
  return expired.length ? andThen(ready, (current) => advanceAll(current, 'resumes')) : ready
}

type Handlers = {
  [K in AccessEvent['type']]: (state: SessionAccess, event: Of<K>) => AccessStep
}

const handlers: Handlers = {
  terminal: (state, { event }) => terminal(state, event),
  'start-begin': (state, { start, owner, environment, folders, platform }) =>
    same({
      ...state,
      starts: { ...state.starts, [start]: { owner, environment, platform, ...(folders && { folders }) } }
    }),
  'start-done': startDone,
  'resume-begin': resumeBegin,
  'resume-done': resumeDone,
  'stop-begin': stopBegin,
  'stop-done': stopDone,
  'rename-begin': (state, { sessionId }) => beginTyping(state, sessionId, 'rename'),
  'rename-done': (state, { sessionId }) => endTyping(state, sessionId, 'rename'),
  'prompt-begin': (state, { sessionId }) => beginTyping(state, sessionId, 'prompt'),
  'prompt-done': (state, { sessionId }) => endTyping(state, sessionId, 'prompt'),
  'attach-begin': attachBegin,
  'looked-up': lookedUp,
  checked,
  'attach-admit': admit,
  'attach-end': attachEnd,
  'attach-cancel': (state, { sessionId, owner, connection }) =>
    denyAttempts(
      state,
      'gone',
      (attempt) => attempt.sessionId === sessionId && attempt.owner === owner && attempt.connection === connection
    ),
  'window-gone': windowGone
}

/** Ein Ereignis, und was daraufhin geschieht. */
export function nextAccess(state: SessionAccess, event: AccessEvent): AccessStep {
  const handle = handlers[event.type] as (state: SessionAccess, event: AccessEvent) => AccessStep
  return handle(state, event)
}
