/**
 * Hinweise und Abschnitte der Ticket-Details als reine Funktionen, damit Tests
 * sie ohne Oberfläche prüfen können.
 */
import { m } from '../composables/use-i18n'
import type { PendingChange } from './ticket-view'

/** Wie ein Hinweis aussieht: Erfolg und Eingabehinweis neutral, Fehler rot und angesagt (workflow-board/26). */
type NoticeTone = 'success' | 'hint' | 'error'

export function noticeTone(notice: { error: boolean; hint?: boolean | undefined }): NoticeTone {
  if (notice.hint) return 'hint'
  return notice.error ? 'error' : 'success'
}

/** Der Hinweis zu einer nicht gespeicherten Änderung des offenen Tickets. */
export function pendingNotice(waiting: PendingChange): { text: string; error: boolean } {
  const text = m().workflow.pending
  return waiting.reason === 'changed'
    ? { text: text.conflict(waiting.description), error: true }
    : { text: text.failed(waiting.description, m().workflow.ticket.writeFailed(waiting.message ?? '')), error: true }
}

/**
 * Ob die Details überhaupt einen Hinweiskasten brauchen: nur für etwas, das
 * das offene Ticket betrifft. Ein Konflikt an einem anderen Ticket zählt
 * nicht (workflow-board/27).
 */
export function showsNotices(state: {
  ticketPath: string
  notice?: unknown
  conflictPath?: string | undefined
  failedLinks: number
}): boolean {
  return !!state.notice || state.conflictPath === state.ticketPath || state.failedLinks > 0
}

const NUMBERED = /^\s*\d+[.)]\s+/

/** Die Schritte einer nummerierten Liste („1. …“), sonst `undefined`. Fortsetzungszeilen gehören zum Schritt davor. */
export function numberedSteps(body: string): string[] | undefined {
  const lines = body.split('\n').filter((line) => line.trim())
  if (!lines.length || !NUMBERED.test(lines[0] ?? '')) return undefined
  const steps: string[] = []
  for (const line of lines) {
    if (NUMBERED.test(line)) steps.push(line.replace(NUMBERED, '').trim())
    else if (/^\s/.test(line) && steps.length) steps[steps.length - 1] += ` ${line.trim()}`
    else return undefined
  }
  return steps
}

/**
 * Die Einträge unter „## Comments“: je Aufzählungspunkt einer, eingerückte
 * Zeilen gehören dazu; ohne Aufzählung je Absatz einer.
 */
export function commentItems(text: string): string[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  const lines = trimmed.split('\n')
  if (lines.some((line) => /^[-*]\s+/.test(line))) {
    const items: string[] = []
    for (const line of lines) {
      if (/^[-*]\s+/.test(line)) items.push(line.replace(/^[-*]\s+/, '').trim())
      else if (line.trim() && items.length) items[items.length - 1] += `\n${line.trim()}`
      else if (line.trim()) items.push(line.trim())
    }
    return items
  }
  return trimmed
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
}
