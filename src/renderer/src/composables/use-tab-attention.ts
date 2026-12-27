import { onScopeDispose, watch } from 'vue'
import { attentionAnnouncement, newlyNeeding } from '../frame/tab-attention'
import { announce as announceLive } from './use-announcer'
import { useMessages } from './use-i18n'

/** Was die Ansage von einem Tab liest: seine Zahl der Sessions, die dich brauchen, und seinen Titel. */
interface AttentionRow {
  id: number
  needs: number
  title: string
}

interface TabAttentionSources {
  tabs: () => readonly AttentionRow[]
  front: () => number | undefined
  /** Sind die Sessions geladen? Vorher zählt jeder Tab 0, das Laden selbst ist kein Wechsel. */
  ready: () => boolean
  announce?: (text: string | undefined) => void
  /** Wie lange Wechsel kurz hintereinander zu einer Ansage gebündelt werden. */
  window?: number
}

/**
 * Beginnt ein Tab im Hintergrund dich zu brauchen, sagt die App das einmal leise über ihren einen Live-Bereich an
 * (app-rahmen/97, Entscheidung 9): „Review braucht dich“. Wechsel innerhalb des Fensters werden gebündelt; ein Tab,
 * der inzwischen vorn steht, fällt aus der Ansage. Der vordere Tab sagt nichts, das erste Laden auch nicht.
 */
export function useTabAttention({
  tabs,
  front,
  ready,
  announce = announceLive,
  window = 1000
}: TabAttentionSources): void {
  const t = useMessages()
  const pending = new Set<number>()
  let before: Map<number, number> | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush(): void {
    timer = undefined
    const titles = tabs().flatMap(({ id, title }) => (pending.has(id) && id !== front() ? [title] : []))
    pending.clear()
    announce(attentionAnnouncement(titles, t.value))
  }

  watch(
    () => (ready() ? new Map(tabs().map(({ id, needs }) => [id, needs])) : undefined),
    (now) => {
      if (now) for (const id of newlyNeeding(before, now, front())) pending.add(id)
      before = now
      if (pending.size && !timer) timer = setTimeout(flush, window)
    },
    { immediate: true }
  )
  onScopeDispose(() => clearTimeout(timer))
}
