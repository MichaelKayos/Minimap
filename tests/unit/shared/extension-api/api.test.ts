/**
 * Die schmalen Typen der Fähigkeiten für Autoren (erweiterungen/35, Offen 3 c): Das Typenpaket trägt eigene Formen
 * statt des Katalogs; dieser Test hält sie gleich mit `ImplOf` des Kerns. Läuft er nicht mehr durch die
 * Typprüfung, sind beide Formen auseinandergelaufen.
 */
import { describe, expect, it } from 'vitest'
import type { ImplOf } from '@src/shared/capabilities'
import type { ExtensionModule, MessageDeliveryOffer } from '@src/shared/extension-api/api'

describe('schmale Typen der Fähigkeiten (erweiterungen/35)', () => {
  it('MessageDeliveryOffer und ImplOf<message-delivery, main> sind gegenseitig zuweisbar', () => {
    const fromCatalog = (impl: ImplOf<'message-delivery', 'main'>): MessageDeliveryOffer => impl
    const toCatalog = (offer: MessageDeliveryOffer): ImplOf<'message-delivery', 'main'> => offer
    const offer: MessageDeliveryOffer = { deliver: async () => ({ value: { threadId: 't' } }) }
    // @ts-expect-error ein Grund außerhalb der Menge übersetzt nicht
    const foreign: MessageDeliveryOffer = { deliver: async () => ({ reason: 'kaputt' }) }
    const module: ExtensionModule = { capabilities: { 'message-delivery': offer } }
    expect(toCatalog(fromCatalog(offer))).toBe(offer)
    expect([foreign, module]).toHaveLength(2)
  })
})
