/**
 * Die Ereignisse für `events.subscribe` über dem echten Sink (agenten-zugriff/42), wie der Zusammenbau sie steckt
 * (`eventFeed`); das Journal steht im Speicher.
 */
import { eventFeed } from '../../src/main/app/event-feed'
import { createEventSink } from '../../src/main/page/event-sink'
import { localEvents } from '../../src/main/page/local-events'
import type { RunningManifests } from '../../src/main/ipc/routes/extension-events'
import type { DataFolder } from '../../src/main/ports/data-folder'
import { eventOwner } from '../../src/shared/contract/events'
import type { PathPlatform } from '../../src/shared/path-containment'
import { memoryJournal } from './event-journal'

export function sinkWithFeed({
  rule,
  boot = 'b1',
  platform = 'posix',
  manifests = () => []
}: {
  rule?: DataFolder | undefined
  boot?: string
  platform?: PathPlatform
  /** Die Nutzer-Erweiterungen je Umgebung. */
  manifests?: RunningManifests['manifests']
} = {}) {
  const journal = memoryJournal()
  const local = localEvents((_operation, error) => {
    throw error
  })
  const sink = createEventSink({ boot, now: () => 42, outlets: [journal, local] })
  const off = new Set<string>()
  return {
    journal,
    sink,
    feed: eventFeed({
      events: local,
      journal,
      dataFolder: rule,
      running: (id) => !off.has(id),
      manifests,
      platform
    }),
    publish: (name: string, payload: unknown) =>
      eventOwner(name) === 'core' ? sink.publish(name as never, payload as never) : sink.publishPlugin(name, payload),
    /** Schaltet eine Kern-Erweiterung ab. */
    turnOff: (id: string) => void off.add(id)
  }
}
