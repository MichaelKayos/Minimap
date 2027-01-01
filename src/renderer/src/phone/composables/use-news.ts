/**
 * Was dazukam, während niemand hinsah (remote-control/357): beim Wiederöffnen eines Chats oder nachdem das Handy gesperrt
 * war. Was beim Zusehen kommt, ist nichts Neues in diesem Sinn.
 */
import { ref, shallowRef } from 'vue'
import type { RemoteHistory } from '../../../../shared/remote'
import { useDomEvent } from '../../composables/use-dom-event'
import { endOf } from '../sessions/session-history'

/** `from`: Ab diesem Eintrag ist alles neu. `grown`: Diesmal wuchs nur die letzte Antwort weiter. */
export interface News {
  from?: number | undefined
  grown?: true
}

interface Left {
  end: number
  /** Die Länge der letzten Nachricht. */
  length: number
}
const textOf = (history: RemoteHistory): number => {
  const last = history.entries.at(-1)
  return last?.kind === 'message' ? last.text.length : 0
}
const leftAt = (history: RemoteHistory | undefined): Left | undefined =>
  history && { end: endOf(history), length: textOf(history) }

/** Die eigene Nachricht ist nichts Neues; gesucht ist die erste Antwort danach. */
function firstNew(history: RemoteHistory, end: number): number | undefined {
  const index = history.entries.findIndex(
    (entry, at) => history.from + at >= end && !(entry.kind === 'message' && entry.role === 'user')
  )
  return index < 0 ? undefined : history.from + index
}

function newsIn({ end, length }: Left, now: RemoteHistory, known: News | undefined): News | undefined {
  const from = firstNew(now, end)
  if (from !== undefined) return { from }
  // Die Marke von vorhin bleibt, bis man den Chat verlässt.
  return endOf(now) === end && textOf(now) > length ? { from: known?.from, grown: true } : known
}

/** `history`: was gerade dasteht. */
export function useNews(history: () => RemoteHistory | undefined) {
  /** Was zuletzt jemand sah; fehlt, solange jemand zusieht. */
  let left = leftAt(history())
  const news = shallowRef<News>()
  /** Wie oft ein ganz anderer Verlauf kam, weil dazwischen etwas fehlt. */
  const swaps = ref(0)
  useDomEvent('document', 'visibilitychange', () => {
    if (document.hidden) left ??= leftAt(history())
  })
  return {
    ...{ news, swaps },
    /**
     * Zu Beginn eines Lesens; was es zurückgibt, gilt, kurz bevor das Gelesene dasteht. Ein Lesen, das noch von vor dem Sperren stammt,
     * zählt nicht.
     */
    reading(): (now: RemoteHistory) => void {
      const before = document.hidden ? undefined : left
      return (now) => {
        if (!before) return
        left = undefined
        if (now.from > before.end || endOf(now) < before.end) {
          news.value = undefined
          swaps.value++
          return
        }
        news.value = newsIn(before, now, news.value)
      }
    }
  }
}
