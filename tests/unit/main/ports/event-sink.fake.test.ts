import { recordingEvents } from '@tests/fakes/event-sink'
import { eventSinkConformance } from '../../../event-sink/conformance'

eventSinkConformance('recordingEvents', (boot, now) => {
  const sink = recordingEvents(boot, now)
  return { sink, delivered: () => sink.events }
})
