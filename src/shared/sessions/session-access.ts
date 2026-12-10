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
 * erst anhängen, sofern die Seite noch dieselbe ist (terminal/23).
 *
 * Invariante: Je Session höchstens ein Prozess, der in sie schreibt: ein
 * angehängtes `claude attach`, ein endendes oder ein laufendes Fortsetzen.
 * Die Fälle stehen in `fixtures/session-access/cases.json`.
 */
import type { AttachId } from '../claude/claude-cli'
import { cwdMatches, type PathPlatform } from '../path-containment'
import {
  endingOf,
  next as nextTerminals,
  noTerminals,
  type Lifecycle,
  type LifecycleEffect,
  type LifecycleEvent
} from '../terminal/terminal-lifecycle'
import type { SessionId } from '../brands'

/** Ein Start einer neuen Session (`claude --bg`), bis sein Ergebnis da ist. */
interface Start {
  readonly owner: number
  readonly environment: string
  /** Die Worktrees der Umgebung, wo sie auch liegen (worktree-management/08): Auch dort kann die Session arbeiten. */
  readonly folders?: readonly string[]
  readonly platform: PathPlatform
}

/** Eine neue Session, die nur ihr Fenster anhängen darf, mit der kurzen ID aus dem Start. */
interface Reservation {
  readonly owner: number
  readonly attachId: AttachId
}

/**
 * Ein Fortsetzen. `waiting`: Ein `attach` der Session endet noch; erst danach
 * läuft es. `done`: Das Ergebnis ist da, die Session bleibt dem Fenster, bis
 * es sie anhängt.
 */
interface Resume {
  readonly id: number
  /** Dieselbe ID wie der Schlüssel, als Marke: `Object.entries` kennt nur `string`. */
  readonly sessionId: SessionId
  readonly owner: number
  readonly stage: 'waiting' | 'running' | 'done'
  /** Die PTYs, deren Ende es abwartet. */
  readonly ending: readonly number[]
  /** Nur für eine gestoppte Session: `claude attach` mit dieser ID weckt sie. */
  readonly attachId?: AttachId
  /** Die Seite, die fortsetzen wollte, ist weg. Danach bleibt nichts reserviert. */
  readonly abandoned?: true
}

/** `over`: abgewiesen; es wartet nur noch auf sein Ende (`attach-end`). */
type AttemptPhase = 'starts' | 'resumes' | 'stop' | 'lookup' | 'check' | 'ending' | 'ready' | 'over'

/** Ein Anhängen, von der Anfrage bis zum Ergebnis. */
interface Attempt {
  readonly sessionId: SessionId
  readonly owner: number
  /** Die Nummer im Lebenszyklus der Terminals: Größen bis zum Start gelten dort. */
  readonly token: number
  readonly phase: AttemptPhase
  /** Die Starts, auf die es wartet (die beim Fragen liefen). */
  readonly starts: readonly number[]
  /** Die Fortsetzen, auf die es wartet. */
  readonly resumes: readonly number[]
  /** Die endenden PTYs der Session, auf die es wartet. */
  readonly ending: readonly number[]
  readonly attachId?: AttachId
  /** Die kurze ID kam aus einem eigenen Start oder Fortsetzen. */
  readonly own?: true
  /** Es hält die Session für das eigene Fortsetzen; das Ende gibt sie frei. */
  readonly claimed?: true
  /** Die Runde des Beendens beim Nachschlagen. */
  readonly round?: number
  /** Der Bereich der Seite endete: Es endet ohne PTY. */
  readonly gone?: true
}

export interface SessionAccess {
  readonly terminals: Lifecycle
  readonly starts: Readonly<Record<string, Start>>
  readonly reserved: Readonly<Record<string, Reservation>>
  /** Nach Session: je Session ein Fortsetzen. */
  readonly resuming: Readonly<Record<string, Resume>>
  /** Die Sessions, die gerade beendet werden. */
  readonly stopping: Readonly<Record<string, true>>
  /** Je Session, wie oft ein Beenden begonnen hat. */
  readonly rounds: Readonly<Record<string, number>>
  readonly renaming: Readonly<Record<string, true>>
  /** Die Anhängen, nach Nummer. */
  readonly attaching: Readonly<Record<string, Attempt>>
}

export const noAccess: SessionAccess = {
  terminals: noTerminals,
  starts: {},
  reserved: {},
  resuming: {},
  stopping: {},
  rounds: {},
  renaming: {},
  attaching: {}
}

export type AccessEvent =
  /** Ein Ereignis des Lebenszyklus der Terminals. */
  | { readonly type: 'terminal'; readonly event: LifecycleEvent }
  | {
      readonly type: 'start-begin'
      readonly start: number
      readonly owner: number
      readonly environment: string
      /** Die Ordner der Worktrees der Umgebung; fehlt ohne Git. */
      readonly folders?: readonly string[]
      readonly platform: PathPlatform
    }
  /** Ohne `session`: gescheitert, oder ihr Fenster ist schon zu. */
  | {
      readonly type: 'start-done'
      readonly start: number
      readonly session?: { readonly id: SessionId; readonly attachId: AttachId }
    }
  | { readonly type: 'resume-begin'; readonly resume: number; readonly sessionId: SessionId; readonly owner: number }
  /** `keep`: Die Session bleibt dem Fenster reserviert (gelungen, Seite noch da). */
  | {
      readonly type: 'resume-done'
      readonly resume: number
      readonly sessionId: SessionId
      readonly keep: boolean
      readonly attachId?: AttachId
    }
  | { readonly type: 'stop-begin'; readonly sessionId: SessionId }
  | { readonly type: 'stop-done'; readonly sessionId: SessionId }
  | { readonly type: 'rename-begin'; readonly sessionId: SessionId }
  | { readonly type: 'rename-done'; readonly sessionId: SessionId }
  /** `environment`: die Umgebung des Fensters, wenn bekannt; `folders`: die Ordner ihrer Worktrees. */
  | {
      readonly type: 'attach-begin'
      readonly attempt: number
      readonly sessionId: SessionId
      readonly owner: number
      readonly environment?: string
      readonly folders?: readonly string[]
    }
  /** Die kurze ID ist nachgeschlagen (auch: nicht gefunden). */
  | { readonly type: 'looked-up'; readonly attempt: number; readonly attachId?: AttachId }
  /** Die Prüfungen des Aufrufers sind bestanden. */
  | { readonly type: 'checked'; readonly attempt: number }
  /** Das Anhängen ist zu Ende, mit oder ohne PTY. */
  | { readonly type: 'attach-end'; readonly attempt: number }
  /** Der Bereich des Fensters endet (Schließen, Absturz, Neuladen); `reload`: Es lädt neu, seine Shells bleiben (terminal/48). */
  | { readonly type: 'window-gone'; readonly owner: number; readonly reload?: true }

type AccessOwnEffect =
  /** Die kurze ID nachschlagen; `attachId`, wenn sie aus Start oder Fortsetzen schon feststeht. */
  | { readonly kind: 'look-up'; readonly attempt: number; readonly attachId?: AttachId }
  /** Prüfen; `own`: Das Fenster hat die Session selbst gestartet oder fortgesetzt. */
  | { readonly kind: 'check'; readonly attempt: number; readonly attachId?: AttachId; readonly own: boolean }
  /** Jetzt anhängen. */
  | { readonly kind: 'ready'; readonly attempt: number }
  /** Nicht anhängen: Ein anderes Fenster hat sie reserviert oder fortgesetzt, oder die Seite ist weg. */
  | { readonly kind: 'denied'; readonly attempt: number; readonly reason: 'reserved' | 'resuming' | 'gone' }
  | { readonly kind: 'resume-run'; readonly sessionId: SessionId }
  | { readonly kind: 'resume-joined'; readonly sessionId: SessionId }
  /** `elsewhere`: Ein anderes Fenster setzt sie fort. `attached`: Sie ist in der App offen. */
  | { readonly kind: 'resume-refused'; readonly sessionId: SessionId; readonly reason: 'elsewhere' | 'attached' }
  | { readonly kind: 'stop-run'; readonly sessionId: SessionId }
  | { readonly kind: 'stop-joined'; readonly sessionId: SessionId }
  | { readonly kind: 'rename-refused'; readonly sessionId: SessionId }

export type AccessEffect = LifecycleEffect | AccessOwnEffect

/** Ein Ereignis dieser Art. */
type Of<K extends AccessEvent['type']> = Extract<AccessEvent, { type: K }>

interface AccessStep {
  readonly state: SessionAccess
  readonly effects: readonly AccessEffect[]
}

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

/** Die App setzt die Session gerade fort (oder ihr Fenster hängt sie gleich an) oder beendet sie. */
export function isChanging(state: SessionAccess, sessionId: SessionId): boolean {
  return sessionId in state.resuming || sessionId in state.stopping
}

export function isResuming(state: SessionAccess, sessionId: SessionId): boolean {
  return sessionId in state.resuming
}

/** Das Fenster, das die Session fortsetzt und noch nicht angehängt hat; nicht, wenn seine Seite weg ist. */
export function resumingOwner(state: SessionAccess, sessionId: SessionId): number | undefined {
  const resume = state.resuming[sessionId]
  return resume?.abandoned ? undefined : resume?.owner
}

/**
 * Die Prozesse, die gerade in die Session schreiben: angehängt, endend (auch
 * unter alter ID nach `/clear`) und ein laufendes Fortsetzen.
 */
export function writersOf(state: SessionAccess, sessionId: SessionId): number {
  return (
    (sessionId in state.terminals.attached ? 1 : 0) +
    endingOf(state.terminals, sessionId).length +
    (state.resuming[sessionId]?.stage === 'running' ? 1 : 0)
  )
}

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
function deny(state: SessionAccess, id: number, reason: 'reserved' | 'resuming' | 'gone'): AccessStep {
  const attempt = state.attaching[id]!
  return {
    state: withAttempt(state, id, { ...attempt, phase: 'over' }),
    effects: [{ kind: 'denied', attempt: id, reason }]
  }
}

/** Die neue Session gehört einem anderen Fenster; sonst nimmt das Anhängen die Reservierung. */
function afterStarts(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  const reservation = state.reserved[attempt.sessionId]
  if (reservation && reservation.owner !== attempt.owner) return deny(state, id, 'reserved')
  const taken = { ...state, reserved: without(state.reserved, attempt.sessionId) }
  const own = reservation && { attachId: reservation.attachId, own: true as const }
  return advance(
    withAttempt(taken, id, { ...attempt, ...own, phase: 'resumes', resumes: resumesInProgress(state) }),
    id
  )
}

/** Ein anderes Fenster hat sie fortgesetzt; ein eigenes Fortsetzen gibt die kurze ID. */
function afterResumes(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  const resume = state.resuming[attempt.sessionId]
  if (resume && resume.owner !== attempt.owner) return deny(state, id, 'resuming')
  const own = resume?.attachId !== undefined && { attachId: resume.attachId, own: true as const }
  return advance(withAttempt(state, id, { ...attempt, ...own, claimed: true, phase: 'stop' }), id)
}

/** Kein Beenden läuft: nachschlagen, und die Runde merken. */
function lookUp(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  const round = state.rounds[attempt.sessionId] ?? 0
  return {
    state: withAttempt(state, id, { ...attempt, phase: 'lookup', round }),
    effects: [{ kind: 'look-up', attempt: id, ...(attempt.attachId !== undefined && { attachId: attempt.attachId }) }]
  }
}

/**
 * Vor dem Anhängen: Ein Fortsetzen der Session, das inzwischen begann, geht
 * vor; die Seite muss noch dieselbe sein.
 */
function beforeReady(state: SessionAccess, id: number, attempt: Attempt): AccessStep {
  const resume = state.resuming[attempt.sessionId]
  if (inProgress(resume))
    return advance(withAttempt(state, id, { ...attempt, phase: 'resumes', resumes: [resume!.id] }), id)
  if (attempt.gone) return deny(state, id, 'gone')
  return { state: withAttempt(state, id, { ...attempt, phase: 'ready' }), effects: [{ kind: 'ready', attempt: id }] }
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
  { attempt: id, sessionId, owner, environment, folders = [] }: Of<'attach-begin'>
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
  const attempt: Attempt = { sessionId, owner, token, phase: 'starts', starts, resumes: [], ending: [] }
  return advance(withAttempt({ ...state, terminals: starting.state }, id, attempt), id)
}

/** Kam ein Beenden dazwischen, gilt die Antwort nicht: nach dem Beenden noch einmal. */
function lookedUp(
  state: SessionAccess,
  { attempt: id, attachId }: { attempt: number; attachId?: AttachId }
): AccessStep {
  const attempt = state.attaching[id]
  if (attempt?.phase !== 'lookup') return same(state)
  const { sessionId } = attempt
  if (sessionId in state.stopping || (state.rounds[sessionId] ?? 0) !== attempt.round) {
    return advance(withAttempt(state, id, { ...attempt, phase: 'stop' }), id)
  }
  const found = { ...attempt, ...(attachId !== undefined && { attachId }), phase: 'check' as const }
  return {
    state: withAttempt(state, id, found),
    effects: [
      {
        kind: 'check',
        attempt: id,
        ...(found.attachId !== undefined && { attachId: found.attachId }),
        own: !!found.own
      }
    ]
  }
}

/** Ein endendes `attach` der Session läuft erst zu Ende, dann kommt das neue. */
function checked(state: SessionAccess, { attempt: id }: { attempt: number }): AccessStep {
  const attempt = state.attaching[id]
  if (attempt?.phase !== 'check') return same(state)
  const ending = endingOf(state.terminals, attempt.sessionId)
  return advance(withAttempt(state, id, { ...attempt, phase: 'ending', ending }), id)
}

/** Nach dem Anhängen, gelungen oder nicht, ist die Session nicht mehr für das Fortsetzen reserviert. */
function attachEnd(state: SessionAccess, { attempt: id }: { attempt: number }): AccessStep {
  const attempt = state.attaching[id]
  if (!attempt) return same(state)
  const { sessionId, owner, token } = attempt
  const resume = state.resuming[sessionId]
  const release = attempt.claimed && resume?.owner === owner && resume.stage === 'done'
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
    ? { ...remaining, reserved: { ...state.reserved, [session.id]: { owner, attachId: session.attachId } } }
    : remaining
  return advanceAll(reserved, 'starts')
}

/** Der Eintrag entsteht ohne Warten: So kommt kein zweiter Start dazwischen. */
function resumeBegin(state: SessionAccess, { resume: id, sessionId, owner }: Of<'resume-begin'>): AccessStep {
  const current = state.resuming[sessionId]
  if (current && current.owner !== owner) {
    return { state, effects: [{ kind: 'resume-refused', sessionId, reason: 'elsewhere' }] }
  }
  // Ein Doppelklick bekommt das Ergebnis des laufenden.
  if (inProgress(current)) return { state, effects: [{ kind: 'resume-joined', sessionId }] }
  if (sessionId in state.terminals.attached) {
    return { state, effects: [{ kind: 'resume-refused', sessionId, reason: 'attached' }] }
  }
  // Endet noch ein `attach` der Session, läuft das Fortsetzen erst danach.
  const ending = endingOf(state.terminals, sessionId)
  const resume: Resume = { id, sessionId, owner, stage: ending.length ? 'waiting' : 'running', ending }
  return {
    state: { ...state, resuming: { ...state.resuming, [sessionId]: resume } },
    effects: ending.length ? [] : [{ kind: 'resume-run', sessionId }]
  }
}

function resumeDone(state: SessionAccess, { resume: id, sessionId, keep, attachId }: Of<'resume-done'>): AccessStep {
  const resume = state.resuming[sessionId]
  if (resume?.id !== id) return same(state)
  // Hat ihr Fenster sie inzwischen angehängt, ist nichts mehr zu reservieren.
  const stays = keep && !resume.abandoned && !(sessionId in state.terminals.attached)
  const resuming = stays
    ? {
        ...state.resuming,
        [sessionId]: { ...resume, stage: 'done' as const, ...(attachId !== undefined && { attachId }) }
      }
    : without(state.resuming, sessionId)
  return advanceAll({ ...state, resuming }, 'resumes')
}

/** Der Eintrag entsteht ohne Warten: So kommt kein Anhängen dazwischen. */
function stopBegin(state: SessionAccess, { sessionId }: { sessionId: SessionId }): AccessStep {
  if (sessionId in state.stopping) return { state, effects: [{ kind: 'stop-joined', sessionId }] }
  return {
    state: {
      ...state,
      stopping: { ...state.stopping, [sessionId]: true },
      rounds: { ...state.rounds, [sessionId]: (state.rounds[sessionId] ?? 0) + 1 }
    },
    effects: [{ kind: 'stop-run', sessionId }]
  }
}

function renameBegin(state: SessionAccess, { sessionId }: { sessionId: SessionId }): AccessStep {
  if (sessionId in state.renaming) return { state, effects: [{ kind: 'rename-refused', sessionId }] }
  return { state: { ...state, renaming: { ...state.renaming, [sessionId]: true } }, effects: [] }
}

/**
 * Was ein Fenster hält, endet mit seinem Bereich: Terminals und Starts im
 * Lebenszyklus, Reservierungen, abgeschlossene Fortsetzen. Ein laufendes
 * Fortsetzen bleibt, bis es fertig ist: Sonst begänne ein zweites. Ein
 * Anhängen der Seite startet keine PTY mehr.
 */
function windowGone(state: SessionAccess, { owner, reload }: { owner: number; reload?: true }): AccessStep {
  const reserved = Object.fromEntries(Object.entries(state.reserved).filter(([, held]) => held.owner !== owner))
  const resuming = Object.fromEntries(
    Object.entries(state.resuming).flatMap(([sessionId, resume]): [string, Resume][] => {
      if (resume.owner !== owner) return [[sessionId, resume]]
      return inProgress(resume) ? [[sessionId, { ...resume, abandoned: true }]] : []
    })
  )
  const attaching = Object.fromEntries(
    Object.entries(state.attaching).map(([id, attempt]) => [
      id,
      attempt.owner === owner ? { ...attempt, gone: true as const } : attempt
    ])
  )
  return terminal(
    { ...state, reserved, resuming, attaching },
    { type: 'detach-window', owner, ...(reload && { reload }) }
  )
}

/**
 * Ein Ereignis der Terminals. Endet dabei das Warten auf eine endende PTY
 * (`settled`), geht ein Anhängen oder Fortsetzen weiter.
 */
function terminal(state: SessionAccess, event: LifecycleEvent): AccessStep {
  const step = nextTerminals(state.terminals, event)
  const settled = step.effects.flatMap((effect) => (effect.kind === 'settled' ? [effect.pty] : []))
  const moved = { state: { ...state, terminals: step.state }, effects: step.effects }
  return settled.length ? andThen(moved, (current) => settle(current, settled)) : moved
}

/** Niemand wartet mehr auf diese PTYs. */
function settle(state: SessionAccess, ptys: readonly number[]): AccessStep {
  const remaining = (ending: readonly number[]): number[] => ending.filter((pty) => !ptys.includes(pty))
  const attaching = Object.fromEntries(
    Object.entries(state.attaching).map(([id, attempt]) => [id, { ...attempt, ending: remaining(attempt.ending) }])
  )
  const started: AccessOwnEffect[] = []
  const resuming = Object.fromEntries(
    Object.entries(state.resuming).map(([sessionId, resume]): [string, Resume] => {
      if (resume.stage !== 'waiting') return [sessionId, resume]
      const ending = remaining(resume.ending)
      if (ending.length) return [sessionId, { ...resume, ending }]
      started.push({ kind: 'resume-run', sessionId: resume.sessionId })
      return [sessionId, { ...resume, ending, stage: 'running' }]
    })
  )
  return andThen({ state: { ...state, attaching, resuming }, effects: started }, (current) =>
    advanceAll(current, 'ending')
  )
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
  'stop-done': (state, { sessionId }) => advanceAll({ ...state, stopping: without(state.stopping, sessionId) }, 'stop'),
  'rename-begin': renameBegin,
  'rename-done': (state, { sessionId }) => same({ ...state, renaming: without(state.renaming, sessionId) }),
  'attach-begin': attachBegin,
  'looked-up': lookedUp,
  checked,
  'attach-end': attachEnd,
  'window-gone': windowGone
}

/** Ein Ereignis, und was daraufhin geschieht. */
export function nextAccess(state: SessionAccess, event: AccessEvent): AccessStep {
  const handle = handlers[event.type] as (state: SessionAccess, event: AccessEvent) => AccessStep
  return handle(state, event)
}
