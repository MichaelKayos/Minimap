import type { PageRect } from '../../../shared/browser-marking'
import type { CheckTabState } from '../../../shared/studio/check-tab'
import { studioTarget } from '../../../shared/workflow/repeat-check'
export interface VisualFrame {
  width: number
  height: number
  x: number
  y: number
  pixels: Uint8ClampedArray
  stamp: string
}
interface Scope {
  revision?: string
  address?: string
  path: string
  hash: string
  head: string
  view: string
  index: number
}
export function visualTarget(state: CheckTabState | null, sessions: readonly string[], now: number, tab: string) {
  return studioTarget(state, sessions, now) === tab
}

/** CSS-Pixel beider Aufnahmen. Farbig markiert sind nur abweichende Pixel. */
export function compareFrames(before: VisualFrame, after: VisualFrame) {
  if (before.width !== after.width || before.height !== after.height) return { reason: 'size' } as const
  if (before.x !== after.x || before.y !== after.y) return { reason: 'position' } as const
  const mask = after.pixels.slice()
  let changed = 0
  for (let i = 0; i < mask.length; i += 4) {
    if (before.pixels[i] === mask[i] && before.pixels[i + 1] === mask[i + 1] && before.pixels[i + 2] === mask[i + 2])
      continue
    mask[i] = 255
    mask[i + 1] = 30
    mask[i + 2] = 122
    changed++
  }
  return { mask, changed }
}

export function visualAnchor(scope: Scope, before: VisualFrame, after: VisualFrame, box: PageRect, element?: string) {
  const key = [
    scope.index + 1,
    scope.view,
    scope.path + '@' + scope.hash,
    scope.address?.split(/[?#]/, 1)[0],
    scope.head,
    scope.revision !== scope.head ? scope.revision : undefined,
    before.stamp,
    after.stamp,
    after.width + '×' + after.height,
    [after.x, after.y].join(','),
    [box.x, box.y, box.width, box.height].join(','),
    element
  ]
    .filter(Boolean)
    .join(' · ')
  return { kind: element ? ('element' as const) : ('region' as const), key }
}

function validSize(width: number, height: number) {
  return width > 0 && height > 0 && width * height <= 8_000_000
}

export async function decodeFrame(
  url: string,
  viewport: { width: number; height: number },
  scroll: { x: number; y: number }
): Promise<VisualFrame | undefined> {
  const { width, height } = viewport
  if (!validSize(width, height)) return
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.drawImage(image, 0, 0, width, height)
  const pixels = ctx.getImageData(0, 0, width, height).data
  const hash = await crypto.subtle.digest('SHA-256', pixels.slice())
  const stamp = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
  return { pixels, stamp, width, height, ...scroll }
}
