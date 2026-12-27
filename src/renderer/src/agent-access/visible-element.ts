/** Ob ein Element wirklich im Bild ist, für die Markierung eines Agenten (agenten-zugriff/10). */

const CLIPS = /auto|scroll|hidden|clip/

type Box = { left: number; top: number; right: number; bottom: number }

const cut = (a: Box, b: Box): Box => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom)
})

/** Bleibt vom Element etwas übrig, wenn das Fenster und jeder rollende Bereich darum es beschneiden? */
export function isInView(element: Element): boolean {
  if (getComputedStyle(element).visibility === 'hidden') return false
  let box = cut(element.getBoundingClientRect(), { left: 0, top: 0, right: innerWidth, bottom: innerHeight })
  for (let around = element.parentElement; around; around = around.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(around)
    if (CLIPS.test(overflowX) || CLIPS.test(overflowY)) box = cut(box, around.getBoundingClientRect())
  }
  return box.right > box.left && box.bottom > box.top
}

export const anyVisible = (selector: string): boolean => [...document.querySelectorAll(selector)].some(isInView)
