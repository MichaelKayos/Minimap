import { createFakeTransport } from '../../../support/fake-transport'
import { transportConformance, type TransportUnderTest } from './transport-conformance'

function fake(asyncListen: boolean): TransportUnderTest {
  const { transport, handlers, emit } = createFakeTransport({ asyncListen })
  return { transport, emit, handle: (channel, handler) => void handlers.set(channel, handler) }
}

transportConformance('Fake-Transport', () => fake(false))
transportConformance('Fake-Transport mit asynchronem Anmelden', () => fake(true))
