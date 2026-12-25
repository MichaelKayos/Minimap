/**
 * Wann eine Fläche der App über der Gastseite liegt (design-studio/09, S6): Die
 * native View läge sonst darüber, also friert die Seite ein. Native Menüs
 * (Kontextmenü, App-Menü) melden sich nirgends an und liegen von selbst darüber.
 */
interface CoveringFacts {
  /** Dialoge, HTML-Menüs, Suche und Auswahl aus dem Stapel der Overlays. */
  overlays: number
  /** Die Seitenleiste als Schublade. */
  drawer: boolean
  /** Die rechte Seitenleiste als Schublade. */
  rightDrawer: boolean
  /** Der Stapel der Hinweise unten rechts. */
  operations: boolean
  /** Das Whiteboard, auch mit dem Laserpointer, der nicht im Stapel der Overlays liegt (app-whiteboards/04). */
  whiteboard: boolean
}

export const coversGuest = (facts: CoveringFacts): boolean =>
  facts.overlays > 0 || facts.drawer || facts.rightDrawer || facts.operations || facts.whiteboard
