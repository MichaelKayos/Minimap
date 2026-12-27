/**
 * Welche Zeilen `**Frage:**` der Autopilot dem Nutzer stellt (agent-inbox/13): jede neue im Ticket eines offenen Laufs
 * mit lebender Session von Claude Code im Hintergrund. Ticket, Start, Session und Worktree kommen aus dem Lauf, nur
 * der Text aus dem Ticket. Rein; gestellt werden sie in `src/main/autopilot/ask-questions.ts`.
 */
import { DEFAULT_PROVIDER_ID } from '../agent-provider'
import type { Session } from '../session'
import { sessionLookup } from '../workflow/board'
import { questionTexts } from './check-red'
import { isOpenRun, reviewed, type AutopilotRun, type RunObservation } from './runs'
import { askedLines } from './run-waits'

interface QuestionAsk {
  ticket: string
  title: string
  startedAt: number
  sessionId: NonNullable<AutopilotRun['sessionId']>
  worktree: string
  /** Die wievielte Zeile des Tickets, ab 1. */
  line: number
  text: string
}

type Reading = Pick<RunObservation, 'workflow' | 'tickets' | 'seenSince' | 'asked'> & {
  sessions: readonly (Pick<Session, 'id' | 'status' | 'kind' | 'providerId'> & Partial<Pick<Session, 'replaces'>>)[]
}

/** Nur eine lebende Session von Claude Code lässt sich anhalten und mit der Antwort fortsetzen. */
const answerable = (session: Reading['sessions'][number] | undefined): boolean =>
  session !== undefined &&
  session.status !== 'ended' &&
  session.kind !== 'native' &&
  (session.providerId ?? DEFAULT_PROVIDER_ID) === DEFAULT_PROVIDER_ID

export function questionsToAsk(runs: readonly AutopilotRun[], reading: Reading): QuestionAsk[] {
  const find = sessionLookup(reading.sessions)
  const tickets = new Map(reading.tickets.map((ticket) => [String(ticket.path), ticket]))
  return runs.flatMap((run) => {
    const ticket = tickets.get(run.ticket)
    const { sessionId, worktree, title } = run
    // Vor dem ersten Blick auf das Ticket steht nicht fest, welche Zeilen schon da waren (`questionSeen`).
    if (!ticket || !isOpenRun(run) || title === undefined || run.start >= reading.seenSince) return []
    if (sessionId === undefined || worktree === undefined || !answerable(find(sessionId))) return []
    if (reviewed(ticket, reading.workflow)) return []
    const seen = Math.max(run.questionSeen ?? 0, askedLines(run, reading.asked))
    return questionTexts(ticket.comments).flatMap((text, index) =>
      index >= seen && text
        ? [{ ticket: run.ticket, title, startedAt: run.start, sessionId, worktree, line: index + 1, text }]
        : []
    )
  })
}
