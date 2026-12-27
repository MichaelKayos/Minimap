import { watch } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { Session } from '../../../shared/session'
import type { Pane } from '../frame/layout'
import { paneAnnouncement, paneFactsFrom, type PaneSources } from '../frame/pane-announcement'
import { useMessages } from './use-i18n'

/** Was die Ansage über die Felder wissen muss; die Anordnung reicht Stores und Ansager herein. */
interface PaneAnnouncerSources extends Omit<PaneSources, 'sessions'> {
  /** Die Felder in Lesereihenfolge, das aktive und der Zähler der Verschiebungen (View-Store). */
  view: { readonly panes: readonly Pane[]; readonly activePane: PaneId | undefined; readonly paneMoves: number }
  sessions: () => readonly Session[]
  announce: (text: string | undefined) => void
}

/**
 * Sagt ein anderes oder verschobenes Feld mit seiner Position an (app-rahmen/41, 45; aus
 * LayoutArea.vue gezogen, infrastructure/27), mit Titel und Status, wie seine Kopfzeile sie zeigt
 * (`paneFactsFrom`).
 */
export function usePaneAnnouncer(sources: PaneAnnouncerSources): void {
  const t = useMessages()

  watch(
    () => [sources.view.activePane, sources.view.paneMoves] as const,
    ([active, moves], [previous, previousMoves]) => {
      const moved = moves !== previousMoves
      const panes = sources.view.panes
      const lookup = { sessions: sources.sessions(), build: sources.build, shells: sources.shells }
      const facts = (pane: Pane) => paneFactsFrom(pane, lookup)
      sources.announce(paneAnnouncement({ panes, active, previous, moved }, facts, t.value.environment.pane.active))
    }
  )
}
