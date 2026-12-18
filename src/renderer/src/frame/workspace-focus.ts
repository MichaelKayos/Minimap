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
  hasDetail: () => boolean
  restoreOverview: () => void
  /** Zurück zum Raster: `park` behält die Anordnung, `grid` verlässt eine Seite. */
  navigate: (type: 'park' | 'grid') => Promise<unknown>
  closeDrawers: () => void
  openActive: () => Promise<{ ok: boolean }>
  /** Wartet, bis die Oberfläche gezeichnet ist (`nextTick`). */
  rendered: () => Promise<void>
}

/**
 * Wohin die Tastatur in der Umgebung geht (infrastructure/24): nach der Schublade ins aktive Feld oder
 * zurück ins Raster, nach „Workspace öffnen“ ins zuletzt aktive Feld und nach „Zurück“ aus dem
 * Vollbild oder einer Seite wieder ins Raster, sobald es da ist.
 */
export function workspaceFocus(services: WorkspaceFocusServices) {
  /** Nach der Schublade: ins aktive Feld oder zurück ins Raster; `false`, wenn es kein Ziel gibt. */
  function focusWorkspace(): boolean {
    const fullscreen = services.fullscreen()
    const target = workspaceFocusTarget({ fullscreen, hasDetail: services.hasDetail() }).reduce<
      HTMLElement | undefined
    >((found, inside) => found ?? services.paneElement(inside), undefined)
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

  /** „Workspace öffnen“ (app-rahmen/43): die behaltene Anordnung, wie sie war; die Tastatur geht an ihr zuletzt aktives Feld. */
  async function openArrangement(): Promise<void> {
    if ((await services.openActive()).ok) await focusActiveWorkspace()
  }

  /**
   * Aus dem Vollbild zurück dorthin, wo es geöffnet wurde, etwa ins Board; von
   * einer Seite selbst zurück ins Raster. Der Fokus kommt zurück, wenn das Raster da ist.
   */
  async function backToGrid(): Promise<void> {
    await services.navigate(services.fullscreen() ? 'park' : 'grid')
    await services.rendered()
    if (services.overviewHidden() || services.overlaid()) return
    services.restoreOverview()
  }

  return { focusWorkspace, focusActiveWorkspace, openArrangement, backToGrid }
}
