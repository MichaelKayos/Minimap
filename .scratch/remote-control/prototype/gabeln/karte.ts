/** Wo die Knoten der Mindmap stehen: jede Abzweigung eine Spalte weiter rechts, ein Konzept rechts von allem. */
import type { Knoten } from './baum'

export const BREITE = 168
export const HOEHE = 112
const LUECKE = 34
const SPALTE = BREITE + LUECKE
const ZEILE = HOEHE + 12

export interface Platz {
  knoten: Knoten
  x: number
  y: number
}
export interface Linie {
  id: string
  zu: string
  weg: string
}

export function karte(baum: readonly Knoten[]) {
  const plaetze = new Map<string, Platz>()
  let zeile = 0
  let tiefste = 0
  function setze(knoten: Knoten, tiefe: number): number {
    tiefste = Math.max(tiefste, tiefe)
    const kinder = baum.filter(({ aus }) => aus.length === 1 && aus[0] === knoten.id)
    const hoehen = kinder.map((kind) => setze(kind, tiefe + 1))
    const y = hoehen.length ? (hoehen[0]! + hoehen.at(-1)!) / 2 : zeile++ * ZEILE
    plaetze.set(knoten.id, { knoten, x: tiefe * SPALTE, y })
    return y
  }
  for (const knoten of baum) if (!knoten.aus.length) setze(knoten, 0)
  let frei = 0
  for (const knoten of baum.filter(({ aus }) => aus.length > 1)) {
    const eltern = knoten.aus.map((id) => plaetze.get(id)?.y ?? 0)
    const y = Math.max(frei, eltern.reduce((summe, wert) => summe + wert, 0) / eltern.length)
    plaetze.set(knoten.id, { knoten, x: (tiefste + 1) * SPALTE, y })
    frei = y + ZEILE
  }
  const linien = baum.flatMap(({ id, aus }) =>
    aus.map((vor): Linie => {
      const a = plaetze.get(vor)!
      const b = plaetze.get(id)!
      const [x1, y1, x2, y2] = [a.x + BREITE, a.y + HOEHE / 2, b.x, b.y + HOEHE / 2]
      const vorZiel = x2 - LUECKE
      const bogen = (von: number, y: number, bis: number, ziel: number) =>
        `C${von + LUECKE * 0.6} ${y} ${bis - LUECKE * 0.6} ${ziel} ${bis} ${ziel}`
      // Über mehrere Spalten läuft die Linie in der Gasse zwischen zwei Zeilen, nie hinter einem anderen Knoten.
      const gasse = Math.ceil(y1 / ZEILE) * ZEILE - 6
      const weg =
        vorZiel > x1
          ? `M${x1} ${y1} ${bogen(x1, y1, x1 + LUECKE, gasse)} H${vorZiel} ${bogen(vorZiel, gasse, x2, y2)}`
          : `M${x1} ${y1} ${bogen(x1, y1, x2, y2)}`
      return {
        id: vor,
        zu: id,
        weg
      }
    })
  )
  const alle = [...plaetze.values()]
  return {
    plaetze: alle,
    linien,
    breite: Math.max(0, ...alle.map(({ x }) => x + BREITE)),
    hoehe: Math.max(0, ...alle.map(({ y }) => y + HOEHE))
  }
}
