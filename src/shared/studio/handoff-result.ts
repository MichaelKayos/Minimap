/**
 * Was im Text einer Auftragsdatei steht, ohne Frontmatter (design-studio/18,
 * Q15, S8, Spike 07 §2): je Rückmeldung die eingefrorene Kopie unter
 * `## Rückmeldungen` und die Agentennotiz unter `## Ergebnis`. Rein, ohne YAML
 * und ohne Dateisystem; derselbe Ergebnis-Typ gilt für `report_result` (N4,
 * Ticket 24).
 *
 * Überschriften gelten in beiden Sprachen der App: Die Datei entsteht in der
 * Sprache, die beim Anlegen galt. Es zählt die letzte Überschrift „Ergebnis“,
 * weil ein Kommentar in der eingefrorenen Kopie selbst eine solche Zeile
 * enthalten kann. Eine Zeile `=======` ist Markdown, kein Konflikt.
 */

import type { StudioFileReason } from './prototype-file'

/** So viele Agentennotizen und eingefrorene Kopien liest die App je Auftrag höchstens. */
export const MAX_RESULT_NOTES = 20
/** So lang wird ein Feld der Agentennotiz höchstens übernommen; der Rest fällt weg. */
export const MAX_AGENT_FIELD = 2000
/** So lang wird der übrige Text einer Agentennotiz höchstens übernommen. */
export const MAX_AGENT_TEXT = 4000

/** Die Felder einer Agentennotiz, wie der Auftragstext sie erbittet. */
export const AGENT_FIELDS = ['change', 'files', 'check', 'open'] as const
type AgentField = (typeof AGENT_FIELDS)[number]

/**
 * Die Angaben des Agenten zu einer Rückmeldung („Agentennotiz“, N3). `check`
 * ist, was der Agent über seine Prüfung schreibt; ob die App das geprüft hat,
 * steht daneben als Wort (N4), nie hier.
 */
export type AgentNote = { [field in AgentField]?: string | undefined } & {
  /** Was unter der Rückmeldung sonst steht. */
  text?: string | undefined
}

/** Eine Rückmeldung, wie sie eingefroren im Auftrag steht: Nummer, ID, gesendete Revision, Kommentar. */
interface FrozenItem {
  no: string
  note: string
  revision: number
  comment: string
}

/** Das Ergebnis eines Auftrags: je Rückmeldung die Agentennotiz, die es zu ihr gibt. */
export interface AgentReport {
  notes: { note: string; agent: AgentNote }[]
}

/**
 * Was die Oberfläche zu einem Auftrag aus seiner Datei zeigt. `problem`:
 * `missing`, wenn sie an keinem Ort liegt; sonst warum sie ausfällt.
 */
export interface HandoffView {
  id: string
  frozen: FrozenItem[]
  result?: AgentReport | undefined
  problem?: 'missing' | StudioFileReason | undefined
}

export interface HandoffBody {
  frozen: FrozenItem[]
  /** `undefined`: Unter „Ergebnis“ steht noch nichts außer dem Hinweis der App. */
  result: AgentReport | undefined
}

/** Die Wörter der Datei in einer Sprache (`studio.handoff.document`). */
export interface HandoffBodyWords {
  notes: string
  result: string
  resultHint: string
  /** Der Hinweis statt `resultHint`, wenn die Session das Werkzeug `report_result` hat (design-studio/24). */
  toolHint: string
  /** Der Hinweis eines „Übernehmen“-Auftrags (design-systems/09); fehlt in Wörtern von vorher. */
  applyHint?: string | undefined
  fields: Record<AgentField, string>
}

const NOTE_ID = /\ban-[0-9a-hjkmnp-tv-z]{18}\b/
const FROZEN_HEAD = /^###\s+(?:(\d{2,4})\s+·\s+)?.*?\b(an-[0-9a-hjkmnp-tv-z]{18})@(\d+)\b/
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/

interface Heading {
  level: number
  text: string
  line: number
}

function headingsOf(lines: readonly string[]): Heading[] {
  return lines.flatMap((line, index) => {
    const match = HEADING.exec(line)
    return match ? [{ level: match[1]!.length, text: match[2]!.trim(), line: index }] : []
  })
}

const clip = (text: string, max: number): string => (text.length > max ? text.slice(0, max) : text)
const clean = (lines: readonly string[]): string => lines.join('\n').trim()

/** Die eingefrorenen Kopien: `### 01 · an-…@2 · …` und darunter der Kommentar bis zur nächsten Kopie. */
function frozenOf(lines: readonly string[]): FrozenItem[] {
  const items: FrozenItem[] = []
  let current: { head: FrozenItem; body: string[] } | undefined
  const close = () => {
    if (current) items.push({ ...current.head, comment: clip(clean(current.body), MAX_AGENT_TEXT) })
  }
  for (const line of lines) {
    const match = FROZEN_HEAD.exec(line)
    if (match) {
      close()
      current = { head: { no: match[1] ?? '', note: match[2]!, revision: Number(match[3]), comment: '' }, body: [] }
    } else current?.body.push(line)
  }
  close()
  return items.slice(0, MAX_RESULT_NOTES)
}

/** Eine Zeile `- Änderung: …` (auch `*`, fett oder ohne Strich) in beiden Sprachen; sonst `undefined`. */
function fieldOf(line: string, words: readonly HandoffBodyWords[]): { field: AgentField; value: string } | undefined {
  const match = /^\s*(?:[-*+]\s+)?(?:\*\*|__)?([^:*_]{1,40}?)(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*)$/.exec(line)
  if (!match) return undefined
  const label = match[1]!.trim().toLocaleLowerCase()
  for (const field of AGENT_FIELDS)
    if (words.some((one) => one.fields[field].toLocaleLowerCase() === label)) return { field, value: match[2]!.trim() }
  return undefined
}

function agentNoteOf(lines: readonly string[], words: readonly HandoffBodyWords[]): AgentNote | undefined {
  const note: AgentNote = {}
  const rest: string[] = []
  for (const line of lines) {
    const found = fieldOf(line, words)
    if (found && note[found.field] === undefined) note[found.field] = clip(found.value, MAX_AGENT_FIELD)
    else rest.push(line)
  }
  const text = clean(rest)
  if (text) note.text = clip(text, MAX_AGENT_TEXT)
  return Object.keys(note).length ? note : undefined
}

/**
 * Was unter „Ergebnis“ steht: je `### … an-<id> …` eine Agentennotiz. Steht
 * dort Text ohne Rückmeldungs-ID, gilt er für alle Rückmeldungen des
 * Auftrags, die keine eigene haben.
 */
function resultOf(
  lines: readonly string[],
  words: readonly HandoffBodyWords[],
  notes: readonly string[]
): AgentReport | undefined {
  const hints = new Set(
    words.flatMap(({ resultHint, toolHint, applyHint }) => [resultHint, toolHint, applyHint ?? ''].map((h) => h.trim()))
  )
  hints.delete('')
  const kept = lines.filter((line) => !hints.has(line.trim()))
  if (!clean(kept)) return undefined
  const general: string[] = []
  const own = new Map<string, string[]>()
  let current: string[] = general
  for (const line of kept) {
    const heading = HEADING.exec(line)
    const id = heading ? NOTE_ID.exec(heading[2]!)?.[0] : undefined
    if (id) {
      current = own.get(id) ?? []
      own.set(id, current)
    } else current.push(line)
  }
  const shared = agentNoteOf(general, words)
  const ids = [...new Set([...notes, ...own.keys()])]
  return {
    notes: ids
      .flatMap((note) => {
        const lines = own.get(note)
        const agent = lines ? agentNoteOf(lines, words) : shared
        return agent ? [{ note, agent }] : []
      })
      .slice(0, MAX_RESULT_NOTES)
  }
}

/**
 * Liest den Text einer Auftragsdatei nach dem Frontmatter. `notes`: die
 * Rückmeldungen des Auftrags aus dem Frontmatter; für sie gilt ein Text ohne ID.
 */
export function readHandoffBody(
  body: string,
  words: readonly HandoffBodyWords[],
  notes: readonly string[] = []
): HandoffBody {
  const lines = body.replace(/\r\n?/g, '\n').split('\n')
  const headings = headingsOf(lines).filter(({ level }) => level === 2)
  const isResult = (text: string) => words.some(({ result }) => result === text)
  const isNotes = (text: string) => words.some(({ notes: title }) => title === text)
  const result = headings.findLast(({ text }) => isResult(text))
  const start = headings.find(({ text, line }) => isNotes(text) && (!result || line < result.line))
  const frozen = start ? frozenOf(lines.slice(start.line + 1, result?.line ?? lines.length)) : []
  const known = notes.length ? notes : frozen.map(({ note }) => note)
  return { frozen, result: result ? resultOf(lines.slice(result.line + 1), words, known) : undefined }
}

/** Die Agentennotiz zu einer Rückmeldung, wenn es eine gibt. */
export const agentNoteFor = (result: AgentReport | undefined, note: string): AgentNote | undefined =>
  result?.notes.find((one) => one.note === note)?.agent
