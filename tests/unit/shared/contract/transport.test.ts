import { createFakeTransport } from '../../../support/fake-transport'
import { area, transportConformance, type TransportUnderTest } from './transport-conformance'

function fake(asyncListen: boolean): TransportUnderTest {
  const { transport, answerChannel, emitChannel } = createFakeTransport({ asyncListen, entries: Object.values(area) })
  return { transport, emit: emitChannel, handle: answerChannel }
}

transportConformance('Fake-Transport', () => fake(false))
transportConformance('Fake-Transport mit asynchronem Anmelden', () => fake(true))
