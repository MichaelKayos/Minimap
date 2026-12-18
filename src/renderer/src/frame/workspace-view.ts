/**
 * Was der Hauptbereich eines Fensters zeigt (`EnvironmentView.vue`): Vollbild
 * oder Raster, welche Session die gemeinsame Leiste als aktiv nennt, wohin „◀“
 * führt und wann Esc die Seitenleiste schließt. Reine Funktionen über den
 * Stand der Stores.
 */
import { m } from '../composables/use-i18n'
import { isComplete, type Build } from '../sessions/start-steps'

/**
 * Etwas anderes füllt den Hauptbereich statt Raster oder Archiv: eine Anordnung
 * von Feldern, auch nur mit leeren, oder die neue Session beim Start.
 */
export function isFullscreen(state: { layout: unknown; newSessionShown: boolean }): boolean {
  return !!state.layout || state.newSessionShown
}

/**
 * Was den Hauptbereich füllt (infrastructure/27, aus `use-main-area.ts`): Raster oder Archiv, eine
 * Anordnung, eine Seite oder ein Vollbild. Der Dialog „Neue Session“ (`dialogKind`) liegt über dem
 * Raster. Hervorgehoben ist die Session des aktiven Feldes: das Terminal, sonst die gelesene.
 */
export function mainArea<Id>(
  view: {
    layout: unknown
    newSessionShown: boolean
    page: unknown
    arrangement: unknown
    detail: unknown
    activeTerminal: Id | undefined
    activeReading: Id | undefined
  },
  dialogKind: string | undefined
) {
  const fullscreen = isFullscreen(view)
  return {
    newSessionOpen: dialogKind === 'new-session',
    fullscreen,
    overviewHidden: fullscreen || !!view.page,
    showLayout: !!(view.arrangement || view.detail),
    activeContextSessionId: view.activeTerminal ?? view.activeReading
  }
}

/**
 * „Gehe zu → Features“ zeigt die Features erst, wenn nach dem Zurück nichts
 * mehr den Hauptbereich füllt. Fragt eine Datei mit Änderungen noch, bleibt
 * es beim Vollbild und die Features bleiben aus.
 */
export function showsFeaturesAfterBack(state: Parameters<typeof isFullscreen>[0]): boolean {
  return !isFullscreen(state)
}

/**
 * Wohin die Tastatur nach der Schublade geht (infrastructure/27): im Vollbild ins Terminal oder die
 * Vorschau des aktiven Feldes, in der Einzelansicht ersatzweise ins Feld selbst; die Liste nennt
 * `inside` für `paneElement` in dieser Reihenfolge. Leer: zurück ins Raster.
 */
export function workspaceFocusTarget(state: { fullscreen: boolean; hasDetail: boolean }): readonly boolean[] {
  if (!state.fullscreen) return []
  return state.hasDetail ? [true, false] : [true]
}

/** Der Aufbau, solange er läuft oder scheiterte. Danach ist das Terminal zu sehen. */
export function unfinishedBuild(build: Build | undefined): Build | undefined {
  return build && !build.restartBlocked && !isComplete(build) ? build : undefined
}

/**
 * Der Start läuft im Terminal der App, weil Claude Code dort selbst nach einer
 * Bestätigung fragt: nur für die neue Session im Vollbild, solange sie nicht scheiterte.
 */
export function startsInTerminal(state: {
  newSessionShown: boolean
  newSession: { inTerminal?: boolean | undefined; failure?: unknown } | undefined
}): boolean {
  return state.newSessionShown && !!state.newSession?.inTerminal && !state.newSession.failure
}

/** Der Satz unter dem Titel der Vorlagen-Auswahl: die Datei, oder wie viele es sind. */
export function fileSessionContext(paths: readonly string[]): string {
  const words = m().workflow.templates.picker
  return paths.length === 1 ? words.forFile(paths[0]!) : words.forFiles(paths.length)
}

/**
 * Esc schließt die offene Seitenleiste im schmalen Fenster. Liegt ein Overlay
 * darüber, nimmt es Esc selbst; die Taste kommt dann gar nicht an (`useWindowKey`).
 */
export function closesDrawerOn(
  event: Pick<KeyboardEvent, 'key' | 'defaultPrevented'>,
  drawerVisible: boolean
): boolean {
  return event.key === 'Escape' && !event.defaultPrevented && drawerVisible
}
