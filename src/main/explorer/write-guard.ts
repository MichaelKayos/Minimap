/**
 * Merkt, wann die App selbst eine Datei schreibt. Die Vorschau liest dann nicht
 * mit: Ein Stand mittendrin wäre halb und sähe wie eine Änderung von außen aus.
 */
let active = 0
let generation = 0

export const writes = {
  begin(): void {
    active++
    generation++
  },
  end(): void {
    active--
    generation++
  },
  /** Eine Datei wird gerade geschrieben. */
  busy: (): boolean => active > 0,
  /** Ändert sich mit jedem Beginn und jedem Ende eines Schreibens. */
  stamp: (): number => generation
}
