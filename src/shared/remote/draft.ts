/**
 * Der Entwurf einer Idee (remote-control/21), gelesen aus Plan und Tickets, wie der Prompttext `idea.frame` sie
 * verlangt. Ein Agent hat die Dateien geschrieben: Was nicht passt, fehlt, statt den Rest zu verwerfen.
 */
import * as v from 'valibot'
import { startOf } from '../util/cut-text'

export const remoteDraft = v.object({
  outcome: v.optional(v.string()),
  decisions: v.array(v.object({ topic: v.optional(v.string()), answer: v.string() })),
  open: v.array(v.string()),
  /** Die Titel in der Reihenfolge des Baus. */
  tickets: v.array(v.string())
})
export type RemoteDraft = v.InferOutput<typeof remoteDraft>

const TEXT_CHARS = 2000
const LINE_CHARS = 600
const MAX_ITEMS = 100

const headings = {
  outcome: /^(?:ergebnis|outcome)$/i,
  decisions: /^(?:entscheidungen|decisions)$/i,
  open: /^(?:offene fragen|open questions)$/i
}
const ITEM = /^\s{0,3}(?:[-*+]|\d+[.)])\s+(\S.*)$/

/** Die Zeilen unter der Überschrift zweiter Ebene, bis zur nächsten gleicher oder höherer. */
function section(lines: readonly string[], heading: RegExp): string[] {
  const from = lines.findIndex((line) => heading.test(/^##\s+(.*?)\s*#*$/.exec(line)?.[1] ?? ''))
  if (from < 0) return []
  const rest = lines.slice(from + 1)
  const to = rest.findIndex((line) => /^#{1,2}\s/.test(line))
  return to < 0 ? rest : rest.slice(0, to)
}

/** Die Punkte einer Liste; eingerückte Folgezeilen gehören zum Punkt davor, alles andere zählt nicht. */
function itemsOf(lines: readonly string[]): string[] {
  const items: string[] = []
  for (const line of lines) {
    const item = ITEM.exec(line)?.[1]
    if (item) items.push(item.trim())
    else if (items.length && /^\s+\S/.test(line)) items.push(`${items.pop()} ${line.trim()}`)
  }
  return items.slice(0, MAX_ITEMS).map((item) => startOf(item, LINE_CHARS))
}

function decisionOf(item: string): RemoteDraft['decisions'][number] {
  const found = /^\*\*(.+?):?\*\*:?\s*(\S.*)$/.exec(item)
  return found ? { topic: found[1]!, answer: found[2]! } : { answer: item }
}

/** `file`: der Dateiname, falls die Überschrift fehlt. */
function ticketTitle({ file, text }: { file: string; text: string }): string {
  const heading = /^#\s+(.*?)\s*#*$/m.exec(text)?.[1]?.replace(/^\d+\s*[:.–-]\s*/, '')
  return startOf(heading || file.replace(/\.md$/i, ''), LINE_CHARS)
}

/** `spec`: der Plan, sobald es ihn gibt; `tickets` nach Dateinamen geordnet. */
export function readDraft(spec: string | undefined, tickets: readonly { file: string; text: string }[]): RemoteDraft {
  const lines = (spec ?? '').split(/\r?\n/)
  const outcome = section(lines, headings.outcome).join('\n').trim()
  return {
    ...(outcome && { outcome: startOf(outcome, TEXT_CHARS) }),
    decisions: itemsOf(section(lines, headings.decisions)).map(decisionOf),
    open: itemsOf(section(lines, headings.open)),
    tickets: tickets.slice(0, MAX_ITEMS).map(ticketTitle)
  }
}

/** Wie der Plan das Vorhaben nennt. */
export const draftTitle = (spec: string | undefined): string | undefined => /^#\s+(.*?)\s*#*$/m.exec(spec ?? '')?.[1]

/** Es steht noch nichts darin. */
export const isEmpty = ({ outcome, decisions, open, tickets }: RemoteDraft): boolean =>
  !outcome && !decisions.length && !open.length && !tickets.length

/** Nichts mehr zu klären, und es gibt etwas zu bauen. */
export const isComplete = ({ open, tickets }: RemoteDraft): boolean => !open.length && tickets.length > 0
