/**
 * Das Menü ⋯ einer Karte auf der Planungsfläche (releases/07, D14, D15): einplanen, verschieben, auch einplanen und
 * herausnehmen, ohne zu ziehen. Je Liste eins, über `ContextMenu.vue`.
 */
import { computed, nextTick } from 'vue'
import type { ScopeEntry } from '../../../shared/releases/model'
import type { MenuItem } from '../menus/menu-items'
import { useReleasePlanningStore } from '../stores/release-planning'
import { useMessages } from './use-i18n'
import { useAnchoredMenu } from './use-row-menu'

/** Wo das Menü aufgeht, und der Knopf, an den der Fokus zurückkehrt. */
export interface PlanMenuPlace {
  readonly x: number
  readonly y: number
  readonly opener: HTMLElement
}

interface PlanMenuOptions {
  rows: () => readonly { readonly id: string; readonly entry: ScopeEntry; readonly title: string }[]
  /** Das Release der Liste; `null`: der Backlog. */
  from: () => string | null
  /** Wohin der Fokus geht, wenn die Karte nach der Wahl fehlt oder ihr Knopf ⋯ nichts mehr anbietet. */
  fallback: () => HTMLElement | null
}

export function usePlanMenu({ rows, from, fallback }: PlanMenuOptions) {
  const planning = useReleasePlanningStore()
  const t = useMessages()
  const anchored = useAnchoredMenu(rows)
  let opener: HTMLElement | undefined

  /** Die Einträge zu einer Karte; leer, wenn es für sie kein Ziel gibt. */
  function itemsOf(entry: ScopeEntry): MenuItem[] {
    const words = t.value.workflow.releases.planning
    const here = from()
    const targets = planning.targetsOf(entry)
    const into = (label: (version: string) => string, id: string, source: string | null, separated = false) =>
      targets.map(({ fileName, version }, at): MenuItem => ({
        id,
        label: label(version),
        separated: separated && at === 0,
        run: () => planning.move({ entry, from: source, to: fileName })
      }))
    if (here === null) return into(words.planIn, 'release-plan-in', null)
    return [
      ...into(words.moveTo, 'release-move-to', here),
      ...into(words.alsoIn, 'release-also-in', null, true),
      {
        id: 'release-remove',
        label: words.remove,
        separated: targets.length > 0,
        run: () => planning.move({ entry, from: here, to: null })
      }
    ]
  }

  const items = computed(() => (anchored.menuRow.value ? itemsOf(anchored.menuRow.value.entry) : []))
  const label = computed(() => t.value.workflow.features.menu.label(anchored.menuRow.value?.title ?? ''))

  function open(id: string, place: PlanMenuPlace): void {
    opener = place.opener
    anchored.showMenu(id, place.x, place.y, place.opener)
  }

  function close(restoreFocus: boolean): void {
    anchored.closeMenu(restoreFocus)
    if (!restoreFocus) return
    void nextTick(() => {
      if (!opener?.isConnected || opener.matches(':disabled')) fallback()?.focus()
    })
  }

  return { menu: anchored.menu, row: anchored.menuRow, items, label, open, close }
}
