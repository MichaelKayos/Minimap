/**
 * Worauf ein Lauf des Autopiloten wartet und warum er damit aufhört (Q94, agent-inbox/13, cli-aufrufe/53 und 57):
 * eine Entscheidungsseite oder eine Rückfrage aus dem Ticket. Beides gilt nur, solange die Session nicht arbeitet.
 * Rein; der Verlauf (`runs.ts`) fragt es bei jeder Lesung.
 */
import type { RunRefusal } from '../cli-calls/types'
import type { Session } from '../session'
import type { AutopilotRun } from './runs'

/** Eine freigegebene Entscheidung oder Antwort, die ihre Session sicher nicht bekam, und warum (cli-aufrufe/53). */
export interface UnsentDecision {
  /** Die Interaktion oder Nachricht; der Lauf merkt sich daran, was er schon gezeigt hat. */
  id: string
  sessionId: string
  failure: RunRefusal
}

/** Eine gestellte Rückfrage aus dem Ticket eines Laufs (agent-inbox/13). */
export interface AskedQuestion {
  sessionId: string
  startedAt: number
  /** Die wievielte Zeile `**Frage:**`, ab 1. */
  line: number
  threadId: string
  messageId: string
  /** `dismissed`: ohne Antwort geschlossen; `finished`: beantwortet oder unklar. */
  state: 'open' | 'dismissed' | 'finished'
}

/** Eine Session, deren Lauf bis `until` offen bleibt, auch wenn sie gerade nicht arbeitet. */
export interface HeldSession {
  sessionId: string
  until: number
}

export interface RunWaits {
  /**
   * Die Sessions mit offener Entscheidungsanmeldung (Q94): angehalten, bis der Nutzer antwortet. Ihr Lauf wartet
   * auf die Entscheidung, statt hängenzubleiben.
   */
  deciding?: readonly string[] | undefined
  unsent?: readonly UnsentDecision[] | undefined
  asked?: readonly AskedQuestion[] | undefined
  /** Eben mit einer Antwort fortgesetzt: Die Liste zeigt die Session noch nicht als arbeitend. */
  resumed?: readonly HeldSession[] | undefined
  /** Eine neue Zeile `**Frage:**` ließ sich gerade nicht stellen; der Wächter fragt wieder. */
  asking?: readonly HeldSession[] | undefined
}

/** Wo der Nutzer die Frage eines wartenden Laufs findet. */
export interface RunQuestion {
  threadId: string
  messageId: string
}

type WaitChange = Pick<AutopilotRun, 'result' | 'failure' | 'question' | 'waitsSeen'>

/** Was der Verlauf von der Session eines Laufs braucht, um zu sagen, ob sie arbeitet. */
type WaitingSession = Pick<Session, 'status'> & Partial<Pick<Session, 'waitingFor'>>

/**
 * Arbeitet die Session gerade: Dann gilt ihr Status, auch während einer Entscheidungsanmeldung. Eine offene Rückfrage
 * von Claude Code selbst zählt dazu und nennt, worauf sie wartet; ohne das endete nur ihr Zug mit einer Frage.
 */
export const isWorking = (session: WaitingSession | undefined): boolean =>
  session?.status === 'running' || (session?.status === 'needs-you' && session.waitingFor !== undefined)

/** Die gestellten Rückfragen genau dieses Laufs. */
const questionsOf = (run: Pick<AutopilotRun, 'sessionId' | 'start'>, asked: RunWaits['asked'] = []) =>
  asked.filter(({ sessionId, startedAt }) => sessionId === run.sessionId && startedAt === run.start)

/** Bis zu welcher Zeile `**Frage:**` der Lauf schon gefragt hat. */
export const askedLines = (run: Pick<AutopilotRun, 'sessionId' | 'start'>, asked: RunWaits['asked']): number =>
  Math.max(0, ...questionsOf(run, asked).map(({ line }) => line))

const linkOf = ({ threadId, messageId }: AskedQuestion): RunQuestion => ({ threadId, messageId })

/**
 * Was das Warten zum Ergebnis eines offenen Laufs sagt; `undefined`: nichts, es gilt die Session. Wartet er nicht mehr
 * und die Session arbeitet nicht weiter (abgelehnt, unklar, geschlossen, nicht gesendet), braucht der Lauf dich (I9).
 */
export function waitOutcome(
  run: AutopilotRun,
  session: WaitingSession | undefined,
  { deciding = [], unsent = [], asked, resumed = [] }: RunWaits
): WaitChange | undefined {
  if (run.sessionId === undefined || isWorking(session)) return undefined
  const questions = questionsOf(run, asked)
  const open = questions.find(({ state }) => state === 'open')
  if (deciding.includes(run.sessionId)) {
    return { result: 'deciding', failure: undefined, ...(open && { question: linkOf(open) }) }
  }
  if (resumed.some(({ sessionId }) => sessionId === run.sessionId)) return { result: 'running', failure: undefined }
  // Gestellt, aber niemand hält sie gerade (die Inbox ist aus): Eingeschaltet geht das Warten weiter.
  if (open) return { result: 'needs-you', failure: undefined }
  const fresh = (id: string) => !run.waitsSeen?.includes(id)
  const failed = unsent.find((one) => one.sessionId === run.sessionId && fresh(one.id))
  if (failed) return { result: 'needs-you', failure: failed.failure, waitsSeen: [...(run.waitsSeen ?? []), failed.id] }
  // Ohne Antwort geschlossen: bleibt so, bis die Session wieder arbeitet; niemand sonst nimmt das Ticket auf.
  const dismissed = questions.some(({ state, messageId }) => state === 'dismissed' && fresh(messageId))
  if (dismissed || run.result === 'deciding') return { result: 'needs-you', failure: undefined }
  return undefined
}

/**
 * Was sich mit einer arbeitenden Session erledigt hat: Ein Grund oder eine geschlossene Frage von vorher taucht
 * danach nicht wieder auf. Eine geschlossene Frage erst, wenn der Lauf sie gezeigt hat: Der Zug, der sie stellte,
 * kann beim Schließen noch laufen.
 */
export function settledWaits(
  run: AutopilotRun,
  session: WaitingSession | undefined,
  { unsent = [], asked }: RunWaits
): Pick<AutopilotRun, 'waitsSeen'> | undefined {
  if (!isWorking(session)) return undefined
  const closed = run.result === 'needs-you' ? questionsOf(run, asked).filter(({ state }) => state === 'dismissed') : []
  const ids = [
    ...unsent.filter(({ sessionId }) => sessionId === run.sessionId).map(({ id }) => id),
    ...closed.map(({ messageId }) => messageId)
  ].filter((id) => !run.waitsSeen?.includes(id))
  return ids.length ? { waitsSeen: [...(run.waitsSeen ?? []), ...ids] } : undefined
}
