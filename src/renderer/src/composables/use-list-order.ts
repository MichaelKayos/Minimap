/**
 * Eine Liste des Feature Backlogs ordnen (workflow-board/61, Q104): Ziehen
 * (`useReorder`), Alt+↑/↓ an der Karte mit Fokus und „Nach oben“/„Nach unten“
 * im Kontextmenü. Jede Bewegung schreibt genau eine Liste (`priorityWork`); der
 * Fokus bleibt auf der bewegten Karte, ein Screenreader hört die neue Stelle.
 * Scheitert das Schreiben, springt die Karte zurück und ein Hinweis nennt den Grund.
 */
import { nextTick, ref } from 'vue'
import { commandForKey, featureMenuCommands, type ListPlace } from '../../../shared/commands'
import { shifted, type PriorityList } from '../../../shared/workflow/priority-moves'
import { api } from '../app/api'
import { m } from './use-i18n'
import { NOTICE_TTL, useNoticesStore } from '../stores/notices'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useReorder } from './use-reorder'

interface ListOrderOptions {
  /** Die gezeigten Karten in der geltenden Folge. */
  ids: () => readonly string[]
  /** Die Liste, die eine Bewegung schreibt; ohne lässt sie sich nicht ordnen (Suche, keine Konfiguration). */
  list: () => PriorityList | undefined
  titleOf: (id: string) => string
  /** Setzt den Fokus auf die Karte. */
  focus: (id: string) => void
}

export function useListOrder(options: ListOrderOptions) {
  const board = useWorkflowStateStore()
  const notices = useNoticesStore()
  /** Die Ansage für Screenreader nach einer Bewegung. */
  const announce = ref('')
  const enabled = (): boolean => !!options.list()

  async function commit(next: string[], id: string): Promise<boolean> {
    const list = options.list()
    if (!list) return false
    const text = m().workflow.features.priority
    const result = await board.priorityWork.move(list, next)
    if (!result.ok) {
      // Eine weggefallene Bewegung baute auf einer abgelehnten auf; deren Grund steht schon da.
      if (result.reason === 'dropped') return false
      notices.show({ kind: 'window', tone: 'error', text: text.refused[result.reason], ttl: NOTICE_TTL.window })
      return false
    }
    announce.value = text.position(options.titleOf(id), next.indexOf(id) + 1, next.length)
    return true
  }

  const reorder = useReorder({ ids: options.ids, enabled, commit })

  /** Eine Stelle hoch oder runter; der Fokus bleibt auf der Karte, auch wenn sie zurückspringt. */
  async function shift(id: string, delta: -1 | 1): Promise<void> {
    const current = reorder.order.value
    const next = shifted(current, id, delta)
    if (!enabled() || next.join('\n') === current.join('\n')) return
    const done = reorder.move(next, id)
    await nextTick()
    options.focus(id)
    await done
    await nextTick()
    options.focus(id)
  }

  /** Wo die Karte steht, für die Einträge im Menü; `undefined`, wenn sich die Liste nicht ordnen lässt. */
  function place(id: string): ListPlace | undefined {
    const current = reorder.order.value
    const at = current.indexOf(id)
    if (!enabled() || at < 0) return undefined
    return { first: at === 0, last: at === current.length - 1 }
  }

  /** Alt+↑/↓ an der Karte; `true`, wenn die Taste genommen wurde. */
  function keydown(event: KeyboardEvent, id: string): boolean {
    const ids = ['feature-move-up', 'feature-move-down'] as const
    const command = commandForKey(event, featureMenuCommands, [...ids], api.host.id)
    if (!command || !enabled()) return false
    event.preventDefault()
    void shift(id, command === 'feature-move-up' ? -1 : 1)
    return true
  }

  return { ...reorder, announce, enabled, shift, place, keydown }
}
