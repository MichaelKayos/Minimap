/**
 * Gleitet in einem Zug zum Neuen (remote-control/357), statt dorthin zu springen. Das Ziel gilt je Bild neu, denn der
 * Inhalt kann dabei noch wachsen. Rollt der Leser selbst, endet es.
 */
import { moves } from '../frame/glide'

const GLIDE_MS = 320
const eased = (part: number): number => 1 - (1 - part) ** 3

interface Glide {
  box: HTMLElement
  target: () => number
  /** Ein Finger liegt auf. */
  held: () => boolean
  /** Es steht still, auch wenn der Leser es anhielt. */
  rested: () => void
}

/** Beginnt sofort; `stop` hält an, ohne `rested`. */
export function glideTo({ box, target, held, rested }: Glide): { stop(): void } {
  const from = box.scrollTop
  if (!moves() || Math.abs(target() - from) < 1) {
    box.scrollTop = target()
    rested()
    return { stop: () => {} }
  }
  const began = performance.now()
  let at = from
  let frame = requestAnimationFrame(step)
  function step(): void {
    if (held() || Math.abs(box.scrollTop - at) > 2) return rested()
    const part = Math.min((performance.now() - began) / GLIDE_MS, 1)
    box.scrollTop = from + (target() - from) * eased(part)
    // Gelesen statt gerechnet: Der Browser rundet und hält am Ende an.
    at = box.scrollTop
    if (part < 1) frame = requestAnimationFrame(step)
    else rested()
  }
  return { stop: () => cancelAnimationFrame(frame) }
}

/** Wo im Inhalt von `box` ein Teil beginnt. */
export const startIn = (box: HTMLElement, part: Element): number =>
  box.scrollTop + part.getBoundingClientRect().top - box.getBoundingClientRect().top

const FADE_MS = 250
/** Blendet ein, was ab `first` steht. */
export function fadeIn(first: Element): void {
  for (let part: Element | null = first; part; part = part.nextElementSibling)
    part.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-out' })
}
