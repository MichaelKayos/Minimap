import * as v from 'valibot'
import type { Ticket } from './model'
import { ticketPart } from './ticket-body'

const reviewDate = v.pipe(
  v.string(),
  v.isoDate(),
  v.check((date) => Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date))
)

// Die Schlüsselwörter im Ticketformat sind unabhängig von der Sprache der Oberfläche.
export const verdictWords = { accept: 'abnehmen', return: 'zurückgeben' } as const

export interface ReviewVerdict {
  date: string
  verdict: 'accept' | 'return'
  reason: string
}

/** Nur die letzte gültige Empfehlung in den Kommentaren zählt. Beispiele in Codeblöcken bleiben außen vor. */
export function latestReviewVerdict({ comments }: Pick<Ticket, 'comments'>): ReviewVerdict | undefined {
  const lines = ticketPart(comments).split(/\r?\n/)
  for (const line of lines.reverse()) {
    const match = /^- (\d{4}-\d{2}-\d{2}), Review: (abnehmen|zurückgeben) — (.+)$/.exec(line)
    if (!match) continue
    const date = v.safeParse(reviewDate, match[1])
    const reason = match[3]!.trim()
    if (date.success && reason)
      return { date: date.output, verdict: match[2] === 'abnehmen' ? 'accept' : 'return', reason }
  }
  return undefined
}
