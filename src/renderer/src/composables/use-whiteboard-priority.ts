/**
 * Anheften und Umordnen in der gezeigten Ansicht (whiteboards/05, Spec Entscheidungen 3, 5, 9
 * und 12): Übersicht, Kachelmenü und Seitenleiste lesen und ändern dieselbe Priorisierung. Sie
 * gilt immer für die Ansicht, die die Übersicht zeigt („Alle Whiteboards“, „Ohne Gruppe“ oder
 * eine Gruppe), auch während ein Board offen ist; jede Ansicht hat ihre eigene.
 */
import { computed, nextTick } from 'vue'
import type { WhiteboardView } from '../../../shared/contract/whiteboard-library'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardOverviewStore } from '../stores/whiteboard-overview'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import { inView, shownView } from '../whiteboards/overview-filter'
import { arranged, EMPTY_VIEW, moved, neighbour, togglePin } from '../whiteboards/priority'

export function useWhiteboardPriority() {
  const scope = useWhiteboardScopeStore()
  const library = useWhiteboardLibraryStore()
  const overview = useWhiteboardOverviewStore()

  const current = computed(() => (library.library?.scope === scope.scope ? library.library : undefined))
  /** Die Ansicht, deren Priorisierung gilt. */
  const view = computed(() => shownView(overview.view, current.value?.groups ?? []))
  const priority = computed<WhiteboardView>(() => current.value?.views[view.value] ?? EMPTY_VIEW)
  /** Alle aktiven Boards der Ansicht, ohne Suche: Mit ihnen wird gerechnet. */
  const members = computed(() => (current.value?.boards ?? []).filter((b) => !b.archived && inView(b, view.value)))
  /** Die IDs des Bereichs; bei abgeschnittener Suche keine, dann bleibt jede gespeicherte. */
  const known = computed(() =>
    current.value && !current.value.truncated ? new Set(current.value.boards.map((board) => board.id)) : undefined
  )
  const pins = computed(() => new Set(priority.value.pinned))

  const isPinned = (id: string): boolean => pins.value.has(id)

  function write(next: WhiteboardView | undefined): void {
    if (next) void library.setView(scope.scope, view.value, next)
  }

  /**
   * Heftet an oder löst. Die Kachel wechselt dabei den Abschnitt und entsteht neu; der Fokus geht
   * auf ihren neuen Pin, damit Tastatur und Vorleser beim neuen Zustand bleiben.
   */
  async function toggle(id: string): Promise<void> {
    write(togglePin(priority.value, id, known.value))
    await nextTick()
    const tile = [...document.querySelectorAll<HTMLElement>('.board-tile')].find((el) => el.dataset['id'] === id)
    tile?.querySelector<HTMLElement>('.tile-pin')?.focus()
  }

  /** Setzt `id` an den Platz von `target`; über die Grenze zwischen Angehefteten und übrigen nicht. */
  function moveTo(id: string, target: string): void {
    write(moved(members.value, priority.value, { id, target }, known.value))
  }

  const neighbourOf = (id: string, step: -1 | 1): string | undefined =>
    neighbour(members.value, priority.value, id, step)

  /** „Nach vorne“ (`-1`) oder „Nach hinten“ (`1`) innerhalb des Abschnitts. */
  function step(id: string, by: -1 | 1): void {
    const target = neighbourOf(id, by)
    if (target !== undefined) moveTo(id, target)
  }

  /** Ordnet Boards der Ansicht, etwa das Ergebnis der Suche. */
  const arrange = <B extends { id: string }>(boards: readonly B[]) => arranged(boards, priority.value)

  /** Die angehefteten Boards der Ansicht in ihrer Reihenfolge, für die Seitenleiste. */
  const pinnedBoards = computed(() => arrange(members.value).pinned)

  return { view, isPinned, toggle, moveTo, step, neighbourOf, arrange, pinnedBoards }
}
