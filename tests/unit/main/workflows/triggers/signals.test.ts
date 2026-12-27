/** Die Ereignisse zu wartenden Vorkommnissen, je Aktivierung und nur so lange, wie sie warten (workflows/74). */
import { expect, it } from 'vitest'
import { createSignals } from '@src/main/workflows/triggers/signals'
import { recordingEvents } from '@tests/fakes/event-sink'
import { environment } from './trigger-harness'

const sink = recordingEvents()
sink.publish('environment.opened', { environment })
const signal = sink.events[0]
const waits = (id: string, ...keys: string[]) => ({
  id,
  deferred: keys.map((key) => ({ key, lineage: [], values: {} }))
})
const events = ['a', 'b'].map((key) => ({ key, lineage: [], ...(signal && { signal }) }))

it('merkt sich ein Ereignis je Aktivierung und vergisst es mit dem Vorkommnis', () => {
  const signals = createSignals()
  signals.keep(waits('eins', 'a', 'b'), events)
  signals.keep(waits('zwei', 'a'), events)
  signals.prune([waits('eins', 'b'), waits('zwei', 'a')])
  expect([signals.of('eins', 'a'), signals.of('zwei', 'a'), signals.of('eins', 'b')]).toEqual([
    undefined,
    signal,
    signal
  ])
  signals.prune([waits('zwei')])
  expect([signals.of('zwei', 'a'), signals.of('eins', 'b')]).toEqual([undefined, undefined])
})
