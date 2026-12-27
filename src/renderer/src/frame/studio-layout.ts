/**
 * Die Aufteilung im Studio (design-studio/16, N6): Unter 1440 px ist die linke
 * Seitenleiste eingeklappt, damit Seite, Rückmeldungen (Ticket 15) und die
 * rechte Leiste nebeneinander passen; bei 1280 px etwa 600, 300 und 380 px.
 * Das Einklappen ist nur geliehen: Die Einstellung `sidebarCollapsed` bleibt,
 * was der Nutzer außerhalb des Studios gewählt hat.
 */

/**
 * Die Seite des Studios beim Namen: Sie gehört der Kern-Erweiterung `design-studio` (erweiterungen/36), der Rahmen
 * kennt sie nicht als Literal-Typ.
 */
export const STUDIO_PAGE: string = 'studio'

/** Ab dieser Fensterbreite bleibt die linke Seitenleiste im Studio, wie sie eingestellt ist. */
const STUDIO_WIDE_WINDOW = 1440

/** Die Breite der rechten Leiste im Studio, solange der Nutzer keine gemerkt hat. */
export const STUDIO_RIGHT_WIDTH = 380

/** Klappt das Studio die linke Seitenleiste gerade für sich ein? */
export function studioFoldsLeft(inStudio: boolean, windowWidth: number): boolean {
  return inStudio && windowWidth < STUDIO_WIDE_WINDOW
}

/**
 * Ob die linke Seitenleiste eingeklappt ist: im Studio unter 1440 px eingeklappt,
 * bis der Nutzer sie dort aufklappt (`toggled`, nur für diesen Aufenthalt); sonst die Einstellung.
 */
export function leftCollapsed(persisted: boolean, folds: boolean, toggled: boolean | undefined): boolean {
  return folds ? (toggled ?? true) : persisted
}

/** Die Spalte „Rückmeldungen“ im Studio (design-studio/15, N6). */
const STUDIO_NOTES_WIDTH = 300
/** So breit bleibt die Seite neben der Spalte mindestens; sonst teilt sich die Spalte die rechte Leiste. */
const STUDIO_PAGE_MIN = 560

/**
 * Wo die Rückmeldungen stehen (N6): als Spalte zwischen Seite und rechter
 * Leiste, wenn daneben noch `STUDIO_PAGE_MIN` für die Seite bleibt (1280 px:
 * Seite 600, Spalte 300, Chat 380), sonst als Reiter der rechten Leiste
 * neben „Chat“ (1030 px). Ist die rechte Leiste zu, bleibt es die Spalte.
 * Die Seite wird nie verdeckt.
 */
export function notesPlacement(room: {
  windowWidth: number
  leftWidth: number
  rightWidth: number
  rightOpen: boolean
}): 'column' | 'sidebar' {
  if (!room.rightOpen) return 'column'
  const page = room.windowWidth - room.leftWidth - room.rightWidth - STUDIO_NOTES_WIDTH
  return page >= STUDIO_PAGE_MIN ? 'column' : 'sidebar'
}
