/**
 * Die Chats im Reiter „Text“ (suche/08, suche/10, Q17, Q22): Nachrichten der
 * Agent Inbox, gefunden vom Suchindex der Inbox im Hauptprozess. Der Reiter
 * findet so dasselbe wie die Suche der Inbox, ihre Operatoren eingeschlossen.
 * Gleiche Regeln wie die Textsuche: ab zwei Zeichen, nach einer kurzen Pause;
 * jede neue Eingabe bricht ab. Ein Treffer steht unter seinem Chat, mit Absender
 * und der Zeile der Nachricht, sonst dem Ausschnitt des Index.
 */
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import { INBOX_SEARCH_LIMIT, queryTerms, type InboxHit } from '../../../shared/agent-inbox/inbox-search'
import type { Messages } from '../../../shared/i18n'
import { TEXT_SEARCH_LIMITS, type TextRange } from '../../../shared/text-search'
import { messagePreview } from './lists'
import { agentNames, nameOf, type InboxThread } from './threads'
import type { HitGroup, SearchHit, SearchProgress, SearchSource } from '../search/app-search'
import type { TextPart } from '../search/match'
import { markedRanges, pause, snippetParts, TEXT_DELAY_MS } from '../search/sources/text'

/** Die Eingabe für den Index: so lang wie in der Textsuche und nie länger, als der Vertrag annimmt. */
const QUERY_LENGTH = Math.min(TEXT_SEARCH_LIMITS.queryLength, 1000)

type ChatMessage = Pick<InboxThread['messages'][number], 'id' | 'from' | 'body'>

export interface ChatTextThread extends Pick<InboxThread, 'id' | 'title' | 'participants' | 'lifecycle'> {
  messages: readonly ChatMessage[]
}

export interface ChatTextData {
  messages: Messages
  threads: readonly ChatTextThread[]
  profiles: readonly AgentProfile[]
}

interface ChatTextInput {
  /** Fragt den Index der Inbox; scheitert die Abfrage, wirft sie. */
  find(query: string): Promise<readonly InboxHit[]>
  /** Erst nach der Antwort gelesen: Ein Treffer gehört zu einem Chat, den die Oberfläche kennt. */
  read(): ChatTextData
  /** Wie ein Klick: der Chat in der Inbox, an der Nachricht. */
  open(threadId: string, messageId?: string): void
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Die Stellen der freien Begriffe im Text, ohne Rücksicht auf Groß und klein, der Reihe nach. */
function rangesIn(text: string, patterns: readonly RegExp[]): TextRange[] {
  return patterns
    .flatMap((pattern) =>
      [...text.matchAll(pattern)].map(({ index, 0: found }) => ({ start: index, end: index + found.length }))
    )
    .sort((a, b) => a.start - b.start)
}

/** Die Begriffe ohne Operator; nur sie stehen im Text und werden markiert. */
function patternsOf(query: string): RegExp[] {
  return queryTerms(query)
    .filter(({ key }) => !key)
    .map(({ value }) => new RegExp(escaped(value), 'giu'))
}

function chatHead(thread: ChatTextThread, data: ChatTextData): HitGroup {
  const agents = agentNames(thread.participants, data.profiles, data.messages.inbox.owner)
  const archived = thread.lifecycle === 'archived' ? [data.messages.inbox.states.archived] : []
  const context = [agents, ...archived].filter(Boolean).join(' · ')
  return {
    key: `chat:${thread.id}`,
    parts: [{ text: thread.title, match: false }],
    icon: 'chat',
    ...(context && { context })
  }
}

interface Line {
  text: string
  ranges: TextRange[]
}

/** Lange Zeilen enden ein Stück hinter der ersten Fundstelle; vorn kürzt `snippetParts`. */
function clipped(text: string, ranges: readonly TextRange[]): Line {
  const end = Math.min(text.length, (ranges[0]?.start ?? 0) + TEXT_SEARCH_LIMITS.lineLength)
  return { text: text.slice(0, end), ranges: ranges.filter((range) => range.end <= end) }
}

/**
 * Die Zeile der Nachricht wie in einer Datei (Q22): die erste mit einem Begriff,
 * nur mit Operatoren die erste mit Text. Steht kein Begriff im Text (sondern im
 * Titel, an einer Referenz oder einem Absender), gilt der Ausschnitt des Index.
 */
function bodyLine(body: string, patterns: readonly RegExp[]): Line | undefined {
  const lines = body.normalize('NFC').split(/\r?\n/)
  if (!patterns.length) return clipped(lines.find((text) => text.trim()) ?? '', [])
  for (const text of lines) {
    const ranges = rangesIn(text, patterns)
    if (ranges.length) return clipped(text, ranges)
  }
  return undefined
}

function excerptLine(excerpt: string, patterns: readonly RegExp[]): Line {
  const text = messagePreview(excerpt).normalize('NFC')
  return { text, ranges: rangesIn(text, patterns) }
}

/** Der Absender mit seinen Stellen, dahinter der Ausschnitt (Q22). */
function hitParts(sender: string | undefined, line: Line, patterns: readonly RegExp[]): TextPart[] {
  const snippet = snippetParts(line)
  if (sender === undefined) return snippet
  return [...markedRanges(sender, rangesIn(sender, patterns)), { text: ': ', match: false }, ...snippet]
}

interface Found {
  hit: SearchHit
  /** Wo der Chat in der Folge des Index zuerst stand, und die Stelle der Nachricht in ihm. */
  rank: number
  position: number
  archived: boolean
}

function foundOf(hit: InboxHit, thread: ChatTextThread, data: ChatTextData, patterns: readonly RegExp[]) {
  const position = hit.messageId ? thread.messages.findIndex(({ id }) => id === hit.messageId) : -1
  const message = thread.messages[position]
  const sender = message && nameOf(message.from, data.profiles, data.messages.inbox.owner)
  const archived = thread.lifecycle === 'archived'
  return {
    position,
    archived,
    hit: {
      id: `${thread.id}:${hit.messageId ?? ''}`,
      source: 'chat-text',
      parts: hitParts(
        sender,
        (message && bodyLine(message.body, patterns)) ?? excerptLine(hit.excerpt, patterns),
        patterns
      ),
      icon: 'chat',
      ...(message && { line: position + 1 }),
      group: chatHead(thread, data),
      place: { kind: 'chat', threadId: thread.id, ...(hit.messageId && { messageId: hit.messageId }) },
      ...(archived && { faded: true })
    } satisfies SearchHit
  }
}

/**
 * Die Treffer des Index als Fundstellen: je Chat zusammen, die Chats in der Folge
 * ihres jüngsten Treffers, archivierte dahinter; im Chat nach der Folge der
 * Nachrichten. Treffer zu Chats, die die Oberfläche nicht kennt, entfallen.
 */
function hitsOf(found: readonly InboxHit[], data: ChatTextData, query: string): SearchHit[] {
  const threads = new Map(data.threads.map((thread) => [thread.id, thread]))
  const ranks = new Map<string, number>()
  const patterns = patternsOf(query)
  const rows: Found[] = []
  for (const hit of found) {
    const thread = threads.get(hit.threadId)
    if (!thread) continue
    if (!ranks.has(thread.id)) ranks.set(thread.id, ranks.size)
    rows.push({ ...foundOf(hit, thread, data, patterns), rank: ranks.get(thread.id)! })
  }
  return rows
    .sort((a, b) => Number(a.archived) - Number(b.archived) || a.rank - b.rank || a.position - b.position)
    .map(({ hit }) => hit)
}

export function chatTextSource(input: ChatTextInput): SearchSource {
  async function search(query: string, signal: AbortSignal, progress?: SearchProgress): Promise<SearchHit[]> {
    if (query.length < TEXT_SEARCH_LIMITS.queryMinimum) return []
    if (!(await pause(TEXT_DELAY_MS, signal))) return []
    const asked = query.slice(0, QUERY_LENGTH)
    // Scheitert der Index, findet die Quelle nichts; die Meldung im Reiter gehört der Textsuche.
    const found = await input.find(asked).catch((): readonly InboxHit[] => [])
    if (signal.aborted) return []
    const hits = hitsOf(found, input.read(), asked)
    if (found.length >= INBOX_SEARCH_LIMIT) progress?.truncated?.()
    return hits
  }

  return {
    id: 'chat-text',
    search,
    open({ place }) {
      if (place?.kind === 'chat') input.open(place.threadId, place.messageId)
    }
  }
}
