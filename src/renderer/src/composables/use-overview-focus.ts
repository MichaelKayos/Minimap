import { nextTick, watch, type Ref } from 'vue'
import type { Session } from '../../../shared/session'
import { gridKeyOf, nextTile } from '../sessions/grid-navigation'
import { clearsFilterOn } from '../sessions/status-filter'
import type { StatusChoice } from '../sessions/session-identity'

/** Was im Raster den Fokus trägt: „Neue Session“ und je sichtbare Kachel ihr Titel. */
const tileTargets = '.new-session, .raster > article:not(.filtered-out) .open-session'

interface OverviewFocusInputs {
  overview: Readonly<Ref<HTMLElement | undefined>>
  /** Die Überschrift des Rasters (`RasterTop.vue`). */
  focusHeading: () => void
  tableMode: Readonly<Ref<boolean>>
  inRaster: () => readonly Session[] | undefined
  statusFilter: () => readonly StatusChoice[]
  /** Hebt den Statusfilter auf und nennt, was gesetzt war. */
  clearStatus: () => readonly StatusChoice[]
}

/**
 * Der Fokus in der Übersicht (infrastructure/24): Pfeiltasten von Kachel zu Kachel, zurück an die
 * letzte Stelle, nicht in einer ausgeblendeten oder umgezogenen Kachel verloren, und nach
 * „Alle zeigen“ oder Esc am Zähler, der den Filter gesetzt hatte (F14).
 */
export function useOverviewFocus(inputs: OverviewFocusInputs) {
  const { overview } = inputs
  let overviewFocus: HTMLElement | undefined

  function focusLayout(): void {
    overview.value?.querySelector<HTMLElement>('.view-switch [aria-pressed="true"]')?.focus()
  }

  // Eine Wahl im anderen Fenster darf den Fokus nicht in einer ausgeblendeten Zeile lassen.
  watch(inputs.tableMode, async () => {
    const previous = document.activeElement
    if (!previous?.closest('.raster > article, .overview-table') || !overview.value?.contains(previous)) return
    await nextTick()
    if (document.activeElement === document.body || document.activeElement === previous) focusLayout()
  })

  /** Pfeiltasten, Pos1 und Ende führen von Kachel zu Kachel, in der Lage des Rasters. */
  function moveInRaster(event: KeyboardEvent): void {
    const key = gridKeyOf(event)
    if (!key) return
    const targets = [...(overview.value?.querySelectorAll<HTMLElement>(tileTargets) ?? [])]
    const from = targets.findIndex((target) => target === event.target)
    if (from < 0) return
    // Die Lage der Karte, nicht die des Knopfs darin: So liegen Kacheln einer Zeile gleich hoch.
    const boxes = targets.map((target) => (target.closest('article, .new-card') ?? target).getBoundingClientRect())
    const to = nextTile(boxes, from, key)
    event.preventDefault()
    if (to !== undefined) targets[to]?.focus()
  }

  function rememberOverviewFocus(event: FocusEvent): void {
    if (event.target instanceof HTMLElement) overviewFocus = event.target
  }

  /** Zurück im Raster: der Fokus dorthin, wo er zuletzt war, sonst auf die Überschrift. */
  function restoreFocus(): void {
    if (
      overviewFocus &&
      overview.value?.contains(overviewFocus) &&
      !overviewFocus.closest('.filtered-out, :disabled')
    ) {
      overviewFocus.focus()
    } else inputs.focusHeading()
  }

  // Rückt eine Kachel oder ein Session-Schalter an eine neue Stelle, nimmt ihm der
  // Umzug im Dokument den Fokus. Dieser Watcher läuft vor dem Zeichnen.
  watch(inputs.inRaster, async () => {
    const focused = document.activeElement
    if (!(focused instanceof HTMLElement) || focused === document.body) return
    await nextTick()
    // Ohne Scrollen: Das Raster bleibt, wo es ist.
    if (document.activeElement === document.body) focused.focus({ preventScroll: true })
  })

  /** „Alle zeigen“ hebt den Status auf; der Fokus geht an den Zähler, der ihn gesetzt hatte (F14), sonst an die Überschrift. */
  async function showAll(): Promise<void> {
    const before = inputs.clearStatus()
    await nextTick()
    const counter = before
      .map((status) => overview.value?.querySelector<HTMLElement>(`.counts .status-${status} .count-filter`))
      .find(Boolean)
    if (counter) counter.focus()
    else inputs.focusHeading()
  }

  /** Esc im Raster hebt einen Filter auf (F14). Ohne Filter geht Esc weiter. */
  function clearFilterOnEscape(event: KeyboardEvent): void {
    if (!clearsFilterOn(event, inputs.statusFilter())) return
    event.preventDefault()
    void showAll()
  }

  return { focusLayout, moveInRaster, rememberOverviewFocus, restoreFocus, showAll, clearFilterOnEscape }
}
