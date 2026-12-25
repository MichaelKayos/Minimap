/** JSON von anderen Rechnern: Laufdateien, die Eingabe von `aendern` und der Export der Datenbank. */

/** Keine Laufdatei ist auch nur annähernd so tief; was tiefer geht, brächte jede Funktion zu Fall, die sich selbst ruft. */
const DEEPEST = 50

function tooDeep(value: unknown): boolean {
  let level: unknown[] = [value]
  for (let depth = 0; level.length; depth += 1) {
    if (depth > DEEPEST) return true
    level = level.flatMap((one) => (typeof one === 'object' && one !== null ? Object.values(one) : []))
  }
  return false
}

/** Der Wert oder der Grund als Satzteil. Windows-Programme schreiben gern ein unsichtbares Zeichen davor; es zählt nicht. */
export function parseJson(text: string): { value: unknown; problem?: undefined } | { problem: string } {
  let value: unknown
  try {
    value = JSON.parse(text.replace(/^\uFEFF/u, ''))
  } catch {
    return { problem: 'kein gültiges JSON' }
  }
  return tooDeep(value) ? { problem: `tiefer geschachtelt als ${DEEPEST} Ebenen` } : { value }
}
