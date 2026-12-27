import { describe, expect, it } from 'vitest'
import { placeArea } from '@src/renderer/src/frame/ribbon-order'
import { ribbonMoves } from '@src/renderer/src/settings/ribbon-moves'
import type { RibbonArea } from '@src/shared/ribbon-areas'

const order: RibbonArea[] = ['workspace', 'workflows', 'features', 'explorer']

describe('Ribbon nach oben und nach unten (app-rahmen/85, Entscheidung 10)', () => {
  it('nach oben tauscht mit dem Bereich darüber, nach unten mit dem darunter, wie das Ziehen', () => {
    const { up, down } = ribbonMoves(order, 'workflows')
    expect(placeArea(order, order, 'workflows', up!)).toEqual(['workflows', 'workspace', 'features', 'explorer'])
    expect(placeArea(order, order, 'workflows', down!)).toEqual(['workspace', 'features', 'workflows', 'explorer'])
  })

  it('der erste kann nicht nach oben, der letzte nicht nach unten; der vorletzte kommt ans Ende', () => {
    expect(ribbonMoves(order, 'workspace').up).toBeUndefined()
    expect(ribbonMoves(order, 'explorer').down).toBeUndefined()
    const { down } = ribbonMoves(order, 'features')
    expect(placeArea(order, order, 'features', down!)).toEqual(['workspace', 'workflows', 'explorer', 'features'])
  })

  it('ein ausgeblendeter Bereich bewegt sich nicht; über ihn hinweg behält er seinen Platz', () => {
    const visible: RibbonArea[] = ['workspace', 'features', 'explorer']
    expect(ribbonMoves(visible, 'workflows')).toEqual({ up: undefined, down: undefined })
    const { up } = ribbonMoves(visible, 'features')
    expect(placeArea(order, visible, 'features', up!)).toEqual(['features', 'workspace', 'workflows', 'explorer'])
  })
})
