/**
 * Die Liste der Inbox in der Seitenleiste (app-rahmen/71, Plan `.scratch/app-rahmen/specs/seitenleiste.md`,
 * Entscheidung 3; Clickdummy Variante D, `inboxList`). Reine Logik ohne Vue; die Zeilen zeigt
 * `SidebarPlaceList.vue`. „Braucht dich“ sind genau die Einträge, die das Ribbon zählt (`inbox-attention.ts`,
 * `items`). Die Schlüssel der Zeilen liest `sideListTarget` (`frame/sidebar-activity-rows.ts`).
 */
import type { InboxAttentionItem } from '../../../shared/agent-inbox/questions'
import { ACTION, THREAD } from '../frame/sidebar-activity-rows'
import type { SideListGroup, SideListRow } from '../frame/sidebar-lists'
import { matchesFilter, type InboxRow } from './threads'

/** Was die Liste der Inbox liest; `open` nur, solange die Seite Inbox steht. */
export interface InboxListSource {
  attention: readonly InboxAttentionItem[]
  rows: readonly InboxRow[]
  open: { selected?: string | null | undefined; action?: string | null | undefined } | undefined
}

interface InboxListWords {
  needs: string
  others: string
  /** Der Name eines Absenders, „Du“ für dich. */
  sender(participant: string): string
  /** Die Zeit rechts, kurz. */
  time(timestamp: string): string
}

/**
 * Die Inbox in zwei Abschnitten: zuerst „Braucht dich“ in der Folge der Seite (dringend
 * zuerst), dann die übrigen offenen Unterhaltungen, neueste zuerst. Je Zeile Absender und
 * Betreff, rechts die Zeit. Ist ein Eintrag beantwortet, fehlt er in `attention`, und seine
 * Unterhaltung steht unter den übrigen. Archivierte fehlen; leere Abschnitte auch.
 */
export function inboxGroups(source: InboxListSource, words: InboxListWords): SideListGroup[] {
  const threads = new Map(source.rows.map((row) => [row.thread.id, row]))
  const waiting = new Set(source.attention.map(({ threadId }) => threadId))
  const actionOpen = source.attention.some(({ id }) => id === source.open?.action)
  const needs = source.attention.flatMap((item): SideListRow[] => {
    const row = threads.get(item.threadId)
    const message = row?.thread.messages.find(({ id }) => id === item.messageId)
    if (!row || !message) return []
    return [
      {
        key: ACTION + item.id,
        title: `${words.sender(message.from)}: ${item.title}`,
        meta: words.time(message.createdAt),
        current: source.open?.action === item.id
      }
    ]
  })
  const others = source.rows
    .filter((row) => matchesFilter(row, 'all') && !waiting.has(row.thread.id))
    .map(({ thread, latest }): SideListRow => {
      const from = latest?.from ?? thread.createdBy
      return {
        key: THREAD + thread.id,
        title: `${words.sender(from)}: ${thread.title}`,
        meta: words.time(latest?.createdAt ?? thread.createdAt),
        current: !actionOpen && source.open?.selected === thread.id
      }
    })
  const groups: SideListGroup[] = []
  if (needs.length) groups.push({ key: 'needs', heading: words.needs, tone: 'needs-you', rows: needs })
  if (others.length) groups.push({ key: 'others', heading: words.others, rows: others })
  return groups
}
