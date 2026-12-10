import { describe, expect, it } from 'vitest'
import { DOT_PULSE, keepDotPulsesInStep } from '../../../../../src/renderer/src/sessions/pulse-sync'

function dotWith(...names: string[]): {
  dot: HTMLElement
  animations: { animationName: string; startTime: number | null }[]
} {
  const dot = document.createElement('span')
  const animations = names.map((animationName) => ({ animationName, startTime: 1234 as number | null }))
  Object.assign(dot, { getAnimations: () => animations })
  document.body.append(dot)
  return { dot, animations }
}

function start(target: Element, animationName: string): void {
  const event = new Event('animationstart', { bubbles: true })
  Object.assign(event, { animationName })
  target.dispatchEvent(event)
}

describe('keepDotPulsesInStep', () => {
  keepDotPulsesInStep(document)

  it('setzt die Puls-Animation eines Punkts auf den Anfang der Zeitleiste', () => {
    const { dot, animations } = dotWith(DOT_PULSE, 'andere')
    start(dot, DOT_PULSE)
    expect(animations.map((a) => a.startTime)).toEqual([0, 1234])
  })

  it('lässt andere Animationen in Ruhe', () => {
    const { dot, animations } = dotWith(DOT_PULSE)
    start(dot, 'status-frame-pulse')
    expect(animations[0]?.startTime).toBe(1234)
  })
})
