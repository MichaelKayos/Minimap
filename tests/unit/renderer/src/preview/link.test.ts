import { describe, expect, it } from 'vitest'
import { followLinkAction } from '../../../../../src/renderer/src/preview/link'

const link = (href: string | null) => ({ getAttribute: () => href })

describe('followLinkAction', () => {
  it('lässt einen Klick außerhalb eines Links unberührt', () => {
    expect(followLinkAction(null, 'click')).toEqual({ handled: false })
  })

  it('gibt die Adresse bei einem Klick an den Browser', () => {
    expect(followLinkAction(link('https://example.invalid/x'), 'click')).toEqual({
      handled: true,
      open: 'https://example.invalid/x'
    })
  })

  it('hält einen Link mit der mittleren Taste an, öffnet aber nichts', () => {
    expect(followLinkAction(link('https://example.invalid/x'), 'auxclick')).toEqual({ handled: true })
  })

  it('führt auch einen Link ohne Adresse nirgends hin', () => {
    expect(followLinkAction(link(null), 'click')).toEqual({ handled: true })
    expect(followLinkAction(link(''), 'click')).toEqual({ handled: true })
  })
})
