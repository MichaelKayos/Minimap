/**
 * Die Reihenfolge von Versionen nach SemVer 2.0.0 (§11), mit Vorabversionen: für die Mindestversion einer
 * Erweiterung und die Folge der Releases. Ob ein Text eine Version ist, prüft der Aufrufer.
 */
import { compareText } from './compare'

/** Zwei Zahlen als Text, damit auch solche jenseits der sicheren Ganzzahlen genau geordnet sind. */
function compareNumbers(a: string, b: string): number {
  const [x, y] = [a.replace(/^0+(?=\d)/, ''), b.replace(/^0+(?=\d)/, '')]
  return x.length - y.length || compareText(x, y)
}

/** Ein Teil der Vorab-Kennung: Zahlen als Zahl, sonst als Text; Zahlen stehen vor Text. */
function comparePart(a: string, b: string): number {
  const [x, y] = [/^\d+$/.test(a), /^\d+$/.test(b)]
  if (x && y) return compareNumbers(a, b)
  if (x !== y) return x ? -1 : 1
  return compareText(a, b)
}

/** Die Vorab-Kennungen Teil für Teil; bei gleichem Anfang hat die längere Vorrang. */
function comparePrerelease(a: string, b: string): number {
  const [pa, pb] = [a.split('.'), b.split('.')]
  const order = pa.map((part, i) => comparePart(part, pb[i] ?? '')).slice(0, pb.length)
  return order.find((one) => one !== 0) ?? pa.length - pb.length
}

/** Negativ, wenn `a` vor `b` steht, positiv danach, sonst 0; `0.1.0-beta.7` steht vor `0.1.0`. */
export function compareVersions(a: string, b: string): number {
  const [coreA = '', preA] = a.split(/-(.*)/s)
  const [coreB = '', preB] = b.split(/-(.*)/s)
  const [na, nb] = [coreA.split('.'), coreB.split('.')]
  const core = [0, 1, 2].map((i) => compareNumbers(na[i] ?? '0', nb[i] ?? '0')).find((one) => one !== 0)
  if (core !== undefined) return core
  // Eine Vorabversion steht vor ihrer Version.
  if (preA === undefined || preB === undefined) return Number(preA === undefined) - Number(preB === undefined)
  return comparePrerelease(preA, preB)
}
