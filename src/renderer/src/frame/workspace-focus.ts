import { workspaceFocusTarget } from './workspace-view'

/** Was die Fokuswege der Umgebung lesen und auslösen; EnvironmentView reicht Stores, DOM und Raster herein. */
export interface WorkspaceFocusServices {
  /** Das Feld, `inside` sein Terminal oder seine Vorschau (`frame/pane-element.ts`). */
  paneElement: (inside: boolean) => HTMLElement | undefined
  /** Etwas anderes füllt den Hauptbereich statt Raster oder Archiv. */
  fullscreen: () => boolean
  /** Raster und Archiv sind verdeckt, vom Vollbild oder einer Seite. */
  overviewHidden: () => boolean
  /** Ein vergrößertes Feld oder ein Dialog liegt über dem Raster, oder die Schublade ist offen. */
  overlaid: () => boolean
  /** Ein Feld allein im losen oder festen Tab, ohne Workspace-Tab vorn. */
  alone: () => boolean
  restoreOverview: () => void
  /** Zurück zum Raster: `leave` aus einer Anordnung (ein Workspace-Tab bleibt stehen), `grid` verlässt eine Seite. */
  navigate: (type: 'leave' | 'grid') => Promise<unknown>
  closeDrawers: () => void
  /** Wartet, bis die Oberfläche gezeichnet ist (`nextTick`). */
  rendered: () => Promise<void>
}

/**
 * Wohin die Tastatur in der Umgebung geht (infrastructure/24): nach der Schublade ins aktive Feld oder
 * zurück ins Raster und nach „Zurück“ aus dem Vollbild oder einer Seite wieder ins Raster, sobald es da ist.
 */
export function workspaceFocus(services: WorkspaceFocusServices) {
  /** Nach der Schublade: ins aktive Feld oder zurück ins Raster; `false`, wenn es kein Ziel gibt. */
  function focusWorkspace(): boolean {
    const fullscreen = services.fullscreen()
    const target = workspaceFocusTarget({ fullscreen, alone: services.alone() }).reduce<HTMLElement | undefined>(
      (found, inside) => found ?? services.paneElement(inside),
      undefined
    )
    target?.focus({ preventScroll: true })
    // Eine Seite setzt den Fokus selbst auf ihre Überschrift (`MainPages.vue`).
    if (!services.overviewHidden()) services.restoreOverview()
    return !fullscreen || !!target
  }

  async function focusActiveWorkspace(): Promise<void> {
    services.closeDrawers()
    await services.rendered()
    ;(services.paneElement(true) ?? services.paneElement(false))?.focus()
  }

  /**
   * Aus dem Vollbild zurück dorthin, wo es geöffnet wurde, etwa ins Board; von
   * einer Seite selbst zurück ins Raster. Der Fokus kommt zurück, wenn das Raster da ist.
   */
  async function backToGrid(): Promise<void> {
    await services.navigate(services.fullscreen() ? 'leave' : 'grid')
    await services.rendered()
    if (services.overviewHidden() || services.overlaid()) return
    services.restoreOverview()
  }

  return { focusWorkspace, focusActiveWorkspace, backToGrid }
}
