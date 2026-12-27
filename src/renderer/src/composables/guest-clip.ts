/**
 * Der sichtbare Teil einer Gastfläche (agent-driven-interactions/review): Die native Ansicht des Gastes liegt über
 * allem DOM; rollt die Fläche unter den Rand eines Vorfahren mit eigenem Überlauf oder unter den Fensterrand, darf sie
 * dort nicht weiter zu sehen sein. Das Rechteck der Fläche bleibt ganz (die Seite behält ihre Größe), der Ausschnitt
 * sagt, welcher Teil davon sichtbar ist.
 */

/** Ein Rechteck in CSS-Pixeln des Fensters. */
export interface ClientRect {
  x: number
  y: number
  width: number
  height: number
}

/** Die Schnittmenge zweier Rechtecke; leer mit Breite oder Höhe 0. */
function intersectRects(a: ClientRect, b: ClientRect): ClientRect {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const right = Math.min(a.x + a.width, b.x + b.width)
  const bottom = Math.min(a.y + a.height, b.y + b.height)
  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) }
}

const CLIPPING = /auto|scroll|hidden|clip/

/** Ob ein Element seinen Inhalt in mindestens einer Richtung abschneidet (rollt oder `hidden`/`clip`). */
function clips(element: Element): boolean {
  const style = getComputedStyle(element)
  return CLIPPING.test(`${style.overflow} ${style.overflowX} ${style.overflowY}`)
}

/** Die Innenfläche eines Elements: ohne Rahmen und ohne Scrollleisten. */
function innerBox(element: Element): ClientRect {
  const box = element.getBoundingClientRect()
  return {
    x: box.x + element.clientLeft,
    y: box.y + element.clientTop,
    width: element.clientWidth,
    height: element.clientHeight
  }
}

/**
 * Der sichtbare Teil von `rect`: geschnitten mit jedem Vorfahren von `element`, der seinen Inhalt abschneidet, und
 * mit dem Fenster.
 */
export function visiblePart(element: Element, rect: ClientRect): ClientRect {
  let visible = intersectRects(rect, { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight })
  for (let parent = element.parentElement; parent && parent !== document.documentElement; parent = parent.parentElement)
    if (clips(parent)) visible = intersectRects(visible, innerBox(parent))
  return visible
}

/** Ob zwei Rechtecke gleich sind. */
export const sameRect = (a: ClientRect, b: ClientRect): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
