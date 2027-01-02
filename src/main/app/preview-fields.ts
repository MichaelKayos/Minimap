/** Setzt den Port `ports/preview-fields.ts` auf die Vorschau je Fenster um (git/13, workflow-board/83). */
import type { PreviewWatch } from '../explorer'
import type { PreviewFields } from '../ports/preview-fields'
import type { WindowRegistry } from '../ports/window-registry'
import type { Views } from '../view'

interface PreviewFieldParts {
  views: Pick<Views, 'windowFor' | 'snapshotOf'>
  registry: Pick<WindowRegistry, 'environmentPages'>
  /** Die Vorschau entsteht erst mit den Routen; bis dahin gibt es kein Feld. */
  previews(): Pick<PreviewWatch, 'showPreview' | 'showAgain' | 'begin' | 'shownIn'> | undefined
}

export function createPreviewFields({ views, registry, previews }: PreviewFieldParts): PreviewFields {
  return {
    field(environment, slot, windowId) {
      const watch = previews()
      const which = windowId === undefined ? views.windowFor(environment) : { window: { windowId } }
      if ('reason' in which) return which
      const { windowId: id } = which.window
      // Aus dem Verzeichnis, nicht aus der gemeldeten Ansicht: Ein neues Fenster fragt, bevor es etwas gemeldet hat.
      const found = registry.environmentPages().find(({ page }) => page.id === id)
      if (!found || !watch) return { reason: 'no-window' }
      if (found.environment.path !== environment) return { reason: 'outside-scope' }
      const { page } = found
      return {
        included: views.snapshotOf(id)?.included ?? false,
        shown: () => watch.shownIn(page, slot),
        begin: () => watch.begin(page, slot),
        showAgain: () => watch.showAgain(page, slot),
        show: (file, follow) =>
          watch.showPreview(file?.root ?? environment, slot, file?.entry, page, file?.ticketCopy, follow)
      }
    }
  }
}
