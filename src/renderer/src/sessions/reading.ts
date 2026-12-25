/**
 * Die Leseansicht einer Session: wer übernehmen kann, wo gescrollt wird und was
 * von den dargestellten Nachrichten gilt. Reine Entscheidungen ohne Oberfläche.
 */
import type { Language } from '../../../shared/i18n'
import {
  runsInBackground,
  type HistoryEntry,
  type HostApp,
  type OpenQuestion,
  type Session
} from '../../../shared/session'
import { waitingWord } from './status'

/** Übernehmen geht nur aus einem Terminal ohne Host-App: Dort lässt sich `/bg` tippen. */
export const canTakeOver = (session: Pick<Session, 'location' | 'hostApp'> | undefined): boolean =>
  session?.location === 'terminal' && !session.hostApp

/** Wo eine Session läuft, in die Minimap nicht schreibt, als Schlüssel im Katalog (`files.reading.place`). */
type ReadingPlace = HostApp | 'terminal' | 'background' | 'ended'

/** Der Ort unter dem Verlauf. `undefined`: Er ist noch unbekannt. */
export function readingPlace({
  location,
  status,
  hostApp
}: Pick<Session, 'location' | 'status' | 'hostApp'>): ReadingPlace | undefined {
  if (location === 'terminal') return hostApp ?? 'terminal'
  if (runsInBackground(location)) return 'background'
  return location === 'nowhere' || status === 'ended' ? 'ended' : undefined
}

/** Worauf eine Session wartet, in die Minimap nicht schreibt. */
export interface WaitingRequest {
  /** Leer, wenn das Transkript keine offene Frage nennt. */
  questions: OpenQuestion[]
  /** Der Grund laut Anbieter; nur er steht da, wenn es keine Frage gibt. */
  reason: string | undefined
  /** Ob eine Antwort das Warten beendet; ein erreichtes Limit läuft nur ab. */
  answerable: boolean
}

/**
 * Die offene Frage einer Session, sonst nur der Grund des Wartens. `undefined`, wenn sie nicht wartet oder nichts davon
 * bekannt ist: Eine Freigabe sieht im Transkript aus wie ein laufendes Werkzeug, darum rät Minimap nicht.
 */
export function waitingRequest(
  session: Pick<Session, 'status' | 'waitingFor' | 'limitUntil'> | undefined,
  history: readonly HistoryEntry[]
): WaitingRequest | undefined {
  if (session?.status !== 'needs-you') return undefined
  const questions = history.flatMap((entry) => (entry.kind === 'tool' ? (entry.questions ?? []) : []))
  const reason = waitingWord(session)
  const answerable = questions.length > 0 || session.waitingFor !== 'rate-limited'
  return questions.length || reason ? { questions, reason, answerable } : undefined
}

/** Der Verlauf neben der Karte: Was sie fragt, zählt nicht noch einmal als Werkzeug. */
export const besideRequest = (
  history: readonly HistoryEntry[],
  request: WaitingRequest | undefined
): readonly HistoryEntry[] =>
  request?.questions.length ? history.filter((entry) => entry.kind !== 'tool' || !entry.questions) : history

type ScrollBox = { scrollHeight: number; scrollTop: number; clientHeight: number }

/** So viele Pixel vor dem Ende gilt ein Verlauf noch als am Ende gelesen. */
const END_SLACK = 40

const distanceToEnd = (el: ScrollBox): number => el.scrollHeight - el.scrollTop - el.clientHeight

/** Wer unten liest, folgt dem Ende. */
export const isAtEnd = (el: ScrollBox): boolean => distanceToEnd(el) < END_SLACK

/**
 * Die Inbox liest weiter oben (infrastructure/27 aus `use-inbox-timeline.ts`). Nicht ganz `!isAtEnd`:
 * Genau `END_SLACK` Pixel vor dem Ende zählt dort noch als am Ende.
 */
export const awayFromEnd = (el: ScrollBox): boolean => distanceToEnd(el) > END_SLACK

/**
 * Die erste Zeile, die oben im Bild steht. Ein schmaler Rest der vorigen
 * Nachricht oberhalb der Lesezeile soll nicht die Position bestimmen, wenn sich
 * gerade diese Nachricht noch umformt.
 */
export function topLineIndex(bottoms: number[], top: number): number | undefined {
  const index = bottoms.findIndex((bottom) => bottom > top + 16)
  return index < 0 ? undefined : index
}

/** Was von den dargestellten Nachrichten gilt, nachdem ein Auftrag fertig ist. */
interface RenderedMessages {
  /** Je Text das HTML oder `null`, wenn es nicht ging. */
  rendered: Map<string, string | null>
  /** Die Texte, die in der aktuellen Sprache dargestellt sind oder dabei scheiterten. */
  current: Set<string>
}

/**
 * Nimmt das Ergebnis eines Auftrags auf. Nur was die Session noch zeigt, bleibt:
 * Sonst wüchse die Ablage mit jedem Wechsel. Ein Auftrag von vor dem Umschalten
 * der Sprache ist besser als Klartext, aber nicht fertig.
 */
export function mergeRendered(input: {
  before: RenderedMessages
  shown: ReadonlySet<string>
  texts: string[]
  htmls: (string | undefined)[] | undefined
  jobLanguage: Language
  language: Language
}): RenderedMessages {
  const { shown } = input
  const rendered = new Map([...input.before.rendered].filter(([text]) => shown.has(text)))
  const current = new Set([...input.before.current].filter((text) => shown.has(text)))
  const upToDate = input.jobLanguage === input.language
  input.texts.forEach((text, index) => {
    const html = input.htmls?.[index] ?? null
    if (upToDate || html !== null || !rendered.has(text)) rendered.set(text, html)
    if (upToDate) current.add(text)
  })
  return { rendered, current }
}

/** Ein Werkzeug in einer eingeklappten Zeile: wie oft es lief. */
interface ToolTally {
  name: string
  count: number
}

/** Ein einzelner Aufruf in einer solchen Zeile. */
interface ToolCall {
  name: string
  /** Datei, Befehl, Suchmuster oder Adresse; fehlt, wenn unbekannt. */
  target?: string | undefined
}

/** Eine Zeile des Verlaufs: eine Nachricht oder eine Reihe Werkzeug-Aufrufe in einer Zeile. */
export type ReadingRow =
  | { kind: 'message'; entry: Extract<HistoryEntry, { kind: 'message' }>; key: number }
  | { kind: 'tools'; tools: ToolTally[]; calls: ToolCall[]; count: number; subagents: number; key: number }

/** Wie viele verschiedene Werkzeuge eine Zeile nennt, bevor „…“ folgt. */
const TOOL_NAMES_SHOWN = 4

const isMcp = (name: string): boolean => name.startsWith('mcp__')

/**
 * Fasst aufeinanderfolgende Werkzeug-Aufrufe zu einer Zeile zusammen: Zehn
 * `Read` hintereinander sind kein Inhalt, sondern der Weg zur nächsten Nachricht.
 * Je Werkzeug zählt sie die Aufrufe, in der Reihenfolge des ersten Aufrufs;
 * Werkzeuge von MCP-Servern (oft Buchhaltung wie Pläne) stehen hinten. `calls`
 * behält jeden Aufruf in der Reihenfolge des Verlaufs. Beginnt der Ausschnitt später, sagt `from`, an welcher Stelle:
 * So behält jede Zeile ihren Schlüssel, wenn davor Älteres dazukommt.
 */
export function groupHistory(entries: readonly HistoryEntry[], from = 0): ReadingRow[] {
  const rows: ReadingRow[] = []
  entries.forEach((entry, index) => {
    if (entry.kind === 'message') {
      rows.push({ kind: 'message', entry, key: from + index })
      return
    }
    const last = rows.at(-1)
    const row =
      last?.kind === 'tools'
        ? last
        : { kind: 'tools' as const, tools: [], calls: [], count: 0, subagents: 0, key: from + index }
    if (row !== last) rows.push(row)
    row.count += 1
    row.calls.push({ name: entry.name, target: entry.target })
    if (entry.subagent) row.subagents += 1
    const tally = row.tools.find(({ name }) => name === entry.name)
    if (tally) tally.count += 1
    else row.tools.push({ name: entry.name, count: 1 })
  })
  for (const row of rows) {
    if (row.kind === 'tools') row.tools.sort((a, b) => Number(isMcp(a.name)) - Number(isMcp(b.name)))
  }
  return rows
}

/**
 * Wie ein Werkzeug in der Zeile heißt. `mcp__server__update_plan` wird zu
 * „update plan“: Der Server steht nur im Tooltip, der Rest liest sich wie Text.
 */
export function toolLabel(name: string): string {
  if (!isMcp(name)) return name
  const tool = name.split('__').slice(2).join(' ')
  return tool.replace(/_/g, ' ').trim() || name
}

/** „Read ×4, Edit, update plan …“: die ersten Werkzeuge mit Zahl, der Rest als Auslassung. */
export function toolSummary(tools: readonly ToolTally[], shown = TOOL_NAMES_SHOWN): string {
  const parts = tools
    .slice(0, shown)
    .map(({ name, count }) => (count > 1 ? `${toolLabel(name)} ×${count}` : toolLabel(name)))
  return tools.length > shown ? `${parts.join(', ')} …` : parts.join(', ')
}
