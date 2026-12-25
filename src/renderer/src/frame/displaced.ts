/**
 * Was die Regel „ein Zuhause über alle Tabs“ aus einem Feld nahm (app-rahmen/94, Entscheidung des Nutzers zu
 * Entscheidung 3): Zog ein Inhalt in einen anderen Tab um, oder ließ ihn eine wiederhergestellte Anordnung leer, steht
 * sein Feld leer. Das ist keine Änderung des Nutzers; ein gespeicherter Workspace merkt das Feld mit seinem Inhalt
 * (`stores/workspace-library.ts`). Reine Logik ohne Vue.
 */
import { panes, paneById, replace, type Content, type Layout } from './layout'
import type { PaneId } from '../../../shared/pane'

export interface Displaced {
  pane: PaneId
  content: Content
}

/**
 * Die verdrängten Inhalte nach dem Schritt von `before` zu `after`: Ein Feld, das blieb und dabei seinen Inhalt
 * verlor, kommt zu `known` hinzu.
 */
export function displacedBetween(
  before: Layout,
  after: Layout,
  known: readonly Displaced[] = []
): readonly Displaced[] {
  const lost = panes(before).flatMap(({ id, content }) =>
    content && paneById(after, id) && !paneById(after, id)?.content ? [{ pane: id, content }] : []
  )
  if (!lost.length) return known
  return [...known.filter(({ pane }) => !lost.some((one) => one.pane === pane)), ...lost]
}

/** Nur was noch gilt: Das Feld steht noch und ist leer. Ändert sich nichts, bleibt dieselbe Liste. */
export function stillDisplaced(layout: Layout, known: readonly Displaced[]): readonly Displaced[] {
  const kept = known.filter(({ pane }) => {
    const found = paneById(layout, pane)
    return !!found && !found.content
  })
  return kept.length === known.length ? known : kept
}

/** `layout`, wie der Nutzer es eingerichtet hat: die verdrängten Inhalte wieder in ihren leeren Feldern. */
export function withDisplacedBack(layout: Layout, known: readonly Displaced[] = []): Layout {
  return stillDisplaced(layout, known).reduce((current, { pane, content }) => replace(current, pane, content), layout)
}

/**
 * Was eine Anordnung aus dem Verlauf, einer Vorlage oder dem Gedächtnis verlor, weil es woanders steht: `wanted` ist
 * sie vollständig, `kept` ohne diese Inhalte (`withoutHomesElsewhere`), `shown` dieselbe Gestalt mit den IDs, die der
 * Tab dann trägt. Die Felder folgen einander in derselben Reihenfolge.
 */
export function displacedFrom(wanted: Layout, kept: Layout, shown: Layout): Displaced[] {
  const before = panes(wanted)
  const after = panes(kept)
  const ids = panes(shown)
  if (before.length !== after.length || after.length !== ids.length) return []
  return before.flatMap(({ content }, at) =>
    content && !after[at]!.content && !ids[at]!.content ? [{ pane: ids[at]!.id, content }] : []
  )
}
