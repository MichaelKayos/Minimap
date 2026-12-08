/**
 * Was der Hauptbereich eines Fensters zeigt (`EnvironmentView.vue`): Vollbild
 * oder Raster, welche Session die gemeinsame Leiste als aktiv nennt, wohin „◀“
 * führt und wann Esc die Seitenleiste schließt. Reine Funktionen über den
 * Stand der Stores.
 */
import type { Session } from '../../shared/session'
import { m } from './i18n'
import { isComplete, type Build } from './start-steps'

/** Etwas anderes füllt den Hauptbereich statt Raster oder Archiv. */
export function isFullscreen(state: {
  activeId: string | undefined
  readingId: string | undefined
  previewPath: string | undefined
  newSessionShown: boolean
}): boolean {
  return !!state.activeId || !!state.readingId || !!state.previewPath || state.newSessionShown
}

/**
 * „Gehe zu → Features“ zeigt die Features erst, wenn nach dem Zurück nichts
 * mehr den Hauptbereich füllt. Fragt eine Datei mit Änderungen noch, bleibt
 * es beim Vollbild und die Features bleiben aus.
 */
export function showsFeaturesAfterBack(state: Parameters<typeof isFullscreen>[0]): boolean {
  return !isFullscreen(state)
}

/** Der Aufbau, solange er läuft oder scheiterte. Danach ist das Terminal zu sehen. */
export function unfinishedBuild(build: Build | undefined): Build | undefined {
  return build && !isComplete(build) ? build : undefined
}

/**
 * Der Start läuft im Terminal der App, weil Claude Code dort selbst nach einer
 * Bestätigung fragt: nur für die neue Session im Vollbild, solange sie nicht scheiterte.
 */
export function startsInTerminal(state: {
  activeId: string | undefined
  newSessionShown: boolean
  newSession: { inTerminal?: boolean | undefined; failure?: unknown } | undefined
}): boolean {
  return !state.activeId && state.newSessionShown && !!state.newSession?.inTerminal && !state.newSession.failure
}

/**
 * Die Sessions der beiden Hälften für die gemeinsame Leiste: `active` die mit
 * der Tastatur, `other` die andere, nur wenn geteilt ist. Die erste Hälfte
 * zeigt ein Terminal oder eine Leseansicht.
 */
export function contextSessionIds(state: {
  activeId: string | undefined
  readingId: string | undefined
  secondId: string | undefined
  split: boolean
  primaryHasKeys: boolean
}): { active: string | undefined; other: string | undefined } {
  const primary = state.activeId ?? state.readingId
  const active = state.primaryHasKeys ? primary : state.secondId
  if (!state.split) return { active, other: undefined }
  return { active, other: state.primaryHasKeys ? state.secondId : primary }
}

/**
 * Wohin „◀“ im Vollbild führt, sagt der Knopf: ins Board, aus dem die Session
 * kam, in die Features oder ins Raster (workflow-board/38).
 */
export function backTarget(
  view: 'features' | 'board' | undefined,
  feature: { title: string } | undefined
): { label: string; title: string } {
  const words = m().environment.view
  if (view === 'board' && feature) return { label: words.board(feature.title), title: words.backToBoard(feature.title) }
  if (view === 'features') return { label: words.features, title: words.backToFeatures }
  return { label: words.grid, title: words.backToGrid }
}

/** Der Satz unter dem Titel der Vorlagen-Auswahl: die Datei, oder wie viele es sind. */
export function fileSessionContext(paths: readonly string[]): string {
  const words = m().workflow.templates.picker
  return paths.length === 1 ? words.forFile(paths[0]!) : words.forFiles(paths.length)
}

/**
 * Läuft eine Session in einem Terminal, sagt der Hinweis über dem Raster einmal,
 * wie sie live erscheint, statt auf jeder Kachel (app-rahmen/21, Q4).
 */
export function showsBgHint(inRaster: readonly Session[] | undefined): boolean {
  return !!inRaster?.some((session) => session.location === 'terminal' && !session.hostApp)
}

/**
 * Esc schließt die offene Seitenleiste im schmalen Fenster, außer ein Dialog,
 * die Suche oder die Auswahl liegt darüber und nimmt Esc selbst.
 */
export function closesDrawerOn(
  event: Pick<KeyboardEvent, 'key' | 'defaultPrevented'>,
  state: { drawerVisible: boolean; searchOpen: boolean; pickerOpen: boolean; modalOpen: () => boolean }
): boolean {
  if (event.key !== 'Escape' || event.defaultPrevented || !state.drawerVisible) return false
  // Erst hier nach einem offenen Dialog sehen: Die Prüfung läuft bei jeder Taste.
  return !state.searchOpen && !state.pickerOpen && !state.modalOpen()
}
