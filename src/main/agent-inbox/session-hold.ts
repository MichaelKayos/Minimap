/**
 * Die Session eines wartenden Autopilot-Laufs anhalten, für Rückfragen (`autopilot-questions.ts`, agent-inbox/13) und
 * Entscheidungen (`autopilot-decisions.ts`) dieselben Schritte:
 *
 * - `holdFree` merkt den Halt vor (`holding`) und stoppt nur eine noch freie Session, in der kein Entwurf des Nutzers
 *   steht und die sich danach fortsetzen ließe (`resumable`, vor dem Trennen eines Terminals); sonst bliebe sie stehen.
 *   Scheitert der Stopp, bleibt es bei `holding`: Was wirklich gilt, zeigt die nächste Abfrage. Ging schon der Aufruf
 *   nicht, merkt es sich den Grund (`gaveUp`, cli-aufrufe/65).
 * - `takeOver` trennt dafür ein Terminal der App, aber nie, während der Nutzer darin tippt.
 * - `revived` führt eine wieder laufende Session zurück nach `active`.
 *
 * Dazu die Geduld: Kommt ein Lauf eine Minute nicht weiter, gibt der Koordinator auf; bei einer Session, die Claude ohne
 * Prozess oder gar nicht nennt, erst nach drei (`seen`), denn Claude startet sie nach 20 bis 80 s oft selbst neu. Der
 * Schlaf des Rechners zählt nicht.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { isRunRefusal, type RunRefusal, type SessionRefusal } from '../../shared/cli-calls/types'
import type { AttachId } from '../../shared/claude/claude-cli'
import type { Refused } from '../../shared/file-problem'
import type { BackgroundTurnResult } from '../ports/agent-provider'
import type { AutopilotQuestionRun } from '../ports/autopilot-questions'

/** So oft sieht ein Koordinator nach seinen Läufen. */
export const TICK_MS = 1500
/** So lange versucht ein Koordinator es bei einer Session, die nicht weiterkommt. */
const UNCLEAR_MS = 60_000
/** So lange darf Claude eine Session am Stück ohne Prozess oder gar nicht nennen (agent-inbox/62). */
const LOST_MS = 180_000
/** So viele gescheiterte Stopps, bis er bei einer schon beantworteten Frage aufgibt. */
const MAX_FAILED_STOPS = 3

/** `cause`: warum sie sich nicht ansprechen lässt, wenn es bekannt ist. */
type BackgroundState =
  | { state: 'free' | 'stopped'; attachId: AttachId }
  | { state: 'busy' }
  | { state: 'unknown'; cause?: SessionRefusal }
/**
 * Fortgesetzt, oder nicht: `not-sent`, wenn sicher kein Prozess startete, weil es kurz davor nicht mehr galt (ein
 * neuer Versuch darf folgen); ein Grund aus `RunRefusal`, wenn der Aufruf oder die Session so nicht geht (cli-aufrufe/53).
 */
type Resumed = { value: true } | Refused<RunRefusal | 'unclear' | 'not-sent'>

export interface AutopilotQuestionSessions {
  /** Nur ohne Terminal der App; `undefined`: nicht frei, `operation` lief nicht. */
  lease<T>(id: SessionId, operation: () => Promise<T>): Promise<T | undefined>
  /** Trennt ein Terminal der App wie „Beenden“ und lässt `stop` danach allein an die Session. */
  takeOver(id: SessionId, stop: () => Promise<boolean>): Promise<boolean>
  /** Tippt der Nutzer gerade in die Session, oder steht dort ein Entwurf, den er noch nicht gesendet hat? */
  isTyping(id: SessionId): boolean
  inspect(root: AbsolutePath, run: AutopilotQuestionRun): Promise<BackgroundState>
  /** Ob sich die Session nach dem Halt fortsetzen ließe; startet nichts. */
  resumable(run: AutopilotQuestionRun, attachId: AttachId): Promise<BackgroundTurnResult<true>>
  stop(run: AutopilotQuestionRun, attachId: AttachId): Promise<BackgroundTurnResult<true>>
  resume(root: AbsolutePath, run: AutopilotQuestionRun, live: () => boolean): Promise<Resumed>
}

/** Was der Lauf danach festhält; nach `not-sent` wartet er wieder und versucht es noch einmal. */
export function afterResume(sent: Resumed) {
  if ('value' in sent) return { phase: 'resumed' as const, resumedAt: Date.now() }
  if (sent.reason === 'not-sent') return { phase: 'waiting' as const }
  return { phase: 'uncertain' as const, ...(sent.reason !== 'unclear' && { failure: sent.reason }) }
}

/** Setzt fort, wenn die Session unmittelbar davor bestätigt steht; vorher startet nie ein Prozess. */
export async function sendStopped(
  sessions: Pick<AutopilotQuestionSessions, 'inspect' | 'resume'>,
  root: AbsolutePath,
  sending: AutopilotQuestionRun,
  live: () => boolean
): Promise<Resumed> {
  const fresh = await sessions.inspect(root, sending).catch(() => undefined)
  if (!fresh || !live() || !confirmedStop(sending, fresh)) return { reason: 'not-sent' }
  return sessions.resume(root, sending, live).catch(() => ({ reason: 'unclear' }) as const)
}

export const confirmedStop = (run: Pick<AutopilotQuestionRun, 'stoppedId'>, observed: BackgroundState): boolean =>
  observed.state === 'stopped' && observed.attachId === run.stoppedId

/** Zeit, in der der Rechner lief: Eine lange Lücke zwischen zwei Fragen (Schlaf, verstellte Uhr) zählt nur kurz. */
function awakeClock() {
  let last = Date.now()
  let elapsed = 0
  return () => {
    const now = Date.now()
    elapsed += Math.min(Math.max(now - last, 0), 2 * TICK_MS)
    last = now
    return elapsed
  }
}

type HeldRun = Pick<AutopilotQuestionRun, 'sessionId' | 'stoppedId'> & { phase: string }
type HoldChange = { phase: 'holding' | 'active'; stoppedId: AttachId | undefined }

interface Hold<Run> {
  sessions: Pick<AutopilotQuestionSessions, 'inspect' | 'resumable' | 'stop' | 'takeOver' | 'isTyping'>
  update(root: AbsolutePath, run: Run, change: HoldChange): Promise<boolean>
  asQuestion(run: Run): AutopilotQuestionRun
  keyOf(run: Run): string
}

export function sessionHold<Run extends HeldRun>({ sessions, update, asQuestion, keyOf }: Hold<Run>) {
  const clock = awakeClock()
  /** Seit wann ein Lauf nicht weiterkommt, und wie oft sein Stopp scheiterte. */
  const stalledSince = new Map<string, number>()
  const failedStops = new Map<string, number>()
  /** Warum der letzte Stopp gar nicht erst lief. */
  const refusals = new Map<string, RunRefusal>()
  /** Seit wann Claude die Session eines Laufs am Stück ohne Prozess oder gar nicht nennt. */
  const lostSince = new Map<string, { since: number; cause: SessionRefusal }>()

  /** Kommt der Lauf seit `UNCLEAR_MS` nicht weiter? Der erste Aufruf beginnt die Frist. */
  function expired(run: Run): boolean {
    const key = keyOf(run)
    const now = clock()
    const since = stalledSince.get(key) ?? now
    stalledSince.set(key, since)
    if (now - since < UNCLEAR_MS) return false
    stalledSince.delete(key)
    return true
  }

  /** Merkt sich das Ergebnis des Stopps; `true`: Die Session ist angehalten. */
  function noteStop(run: Run, result: BackgroundTurnResult<true>): boolean {
    const key = keyOf(run)
    refusals.delete(key)
    if ('value' in result) failedStops.delete(key)
    else failedStops.set(key, (failedStops.get(key) ?? 0) + 1)
    if ('reason' in result && isRunRefusal(result.reason)) refusals.set(key, result.reason)
    return 'value' in result
  }

  /** Merkt sich, ob sich die Session gerade ansprechen lässt; `gaveUp` nennt nach `LOST_MS` den Grund. */
  function seen(run: Run, observed: BackgroundState): void {
    const key = keyOf(run)
    if (observed.state !== 'unknown') return void lostSince.delete(key)
    const since = lostSince.get(key)?.since ?? clock()
    lostSince.set(key, { since, cause: observed.cause ?? 'session-unreachable' })
  }

  /** Ließe sich die Session danach fortsetzen? Ein Nein zählt wie ein gescheiterter Stopp und behält seinen Grund. */
  async function resumable(run: Run, attachId: AttachId): Promise<boolean> {
    const result = await sessions.resumable(asQuestion(run), attachId).catch(() => ({ reason: 'unclear' }) as const)
    return 'value' in result || noteStop(run, result)
  }

  async function holdFree(root: AbsolutePath, run: Run, attachId: AttachId, live: () => boolean): Promise<boolean> {
    if (sessions.isTyping(run.sessionId) || !(await resumable(run, attachId)) || !live()) return false
    const holding = { ...run, phase: 'holding' as const, stoppedId: attachId }
    // Die Vormerkung bleibt beim Abgleich des Wächters ein offener Lauf.
    if (!(await update(root, run, { phase: 'holding', stoppedId: attachId }))) return false
    const fresh = await sessions.inspect(root, asQuestion(holding)).catch(() => undefined)
    const stillFree = fresh?.state === 'free' && fresh.attachId === attachId && !sessions.isTyping(run.sessionId)
    if (!live() || !stillFree) {
      await update(root, holding, { phase: 'active', stoppedId: undefined })
      return false
    }
    return noteStop(
      run,
      await sessions.stop(asQuestion(holding), attachId).catch(() => ({ reason: 'unclear' }) as const)
    )
  }

  /**
   * Die angehaltene Session ist wieder da (der Nutzer hat sie geweckt): zurück nach `active`. Gleich nach dem Stopp
   * nennt die Liste sie noch kurz als frei, darum wartet `holding` dann erst die Frist ab.
   */
  async function revived(root: AbsolutePath, run: Run, observed: BackgroundState): Promise<boolean> {
    const awake = observed.state === 'busy' || (run.phase === 'waiting' ? observed.state !== 'unknown' : expired(run))
    if (awake) await update(root, run, { phase: 'active', stoppedId: undefined })
    return awake
  }

  return {
    holdFree,
    revived,
    expired,
    seen,
    /** Nennt Claude die Session gerade nicht oder ohne Prozess? Dann gilt die längere Frist von `gaveUp`. */
    isLost: (run: Run) => lostSince.has(keyOf(run)),
    moved: (run: Run) => void stalledSince.delete(keyOf(run)),
    /**
     * Wie der Lauf endet, wenn ein weiterer Stopp nichts verspricht: Der letzte lief gar nicht erst (`failure` nennt
     * den Grund), zu viele scheiterten, oder die Session ist seit `LOST_MS` nicht ansprechbar. Sonst `undefined`.
     */
    gaveUp(run: Run) {
      const lost = lostSince.get(keyOf(run))
      const failure = refusals.get(keyOf(run)) ?? (lost && clock() - lost.since >= LOST_MS ? lost.cause : undefined)
      if (failure) return { phase: 'uncertain' as const, failure }
      return (failedStops.get(keyOf(run)) ?? 0) >= MAX_FAILED_STOPS ? { phase: 'uncertain' as const } : undefined
    },
    /** Der Lauf ist zu Ende. */
    forget(run: Run): void {
      stalledSince.delete(keyOf(run))
      failedStops.delete(keyOf(run))
      refusals.delete(keyOf(run))
      lostSince.delete(keyOf(run))
    },
    /**
     * Ein Terminal der App hängt an der Session: Nur eine freie wird getrennt und angehalten, und erst, wenn der
     * Nutzer nicht mehr tippt. `false`: So kommt der Lauf nicht weiter; auf den Nutzer zu warten zählt nicht dazu.
     */
    async takeOver(root: AbsolutePath, run: Run, live: () => boolean): Promise<boolean> {
      const observed = await sessions.inspect(root, asQuestion(run))
      if (!live()) return true
      if (run.phase !== 'active') return revived(root, run, observed)
      seen(run, observed)
      if (observed.state !== 'free') return observed.state === 'busy'
      if (sessions.isTyping(run.sessionId)) return true
      // Vor dem Trennen: Ein Terminal soll nicht für eine Antwort weg sein, die danach nicht hinausgeht.
      if (!(await resumable(run, observed.attachId))) return false
      return sessions.takeOver(run.sessionId, () => holdFree(root, run, observed.attachId, live))
    }
  }
}
