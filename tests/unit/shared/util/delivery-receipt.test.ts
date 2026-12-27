import { describe, expect, it } from 'vitest'
import { deliveryReceipt } from '@src/shared/util/delivery-receipt'

describe('deliveryReceipt', () => {
  const saved = { fingerprint: 'inhalt-1', value: { id: 'auftrag-1' } }
  const known = (key: string) => (key === 'schlüssel-1' ? saved : undefined)

  it('liefert für einen neuen Schlüssel einen neuen Beleg', () => {
    expect(deliveryReceipt('schlüssel-2', 'inhalt-1', known)).toEqual({
      fresh: { key: 'schlüssel-2', fingerprint: 'inhalt-1' }
    })
  })

  it('liefert bei gleichem Schlüssel und Fingerabdruck denselben Beleg', () => {
    const answer = deliveryReceipt('schlüssel-1', 'inhalt-1', known)
    expect('known' in answer && answer.known).toBe(saved.value)
  })

  it('meldet bei gleichem Schlüssel und anderem Fingerabdruck einen Konflikt', () => {
    expect(deliveryReceipt('schlüssel-1', 'inhalt-2', known)).toEqual({ reason: 'conflict' })
  })
})
