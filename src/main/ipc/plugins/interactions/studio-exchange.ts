/**
 * Der Austausch mit dem Studio im Haupt-Teil der Erweiterung (agent-driven-interactions/20): die eingefrorenen Stände,
 * die Zuordnung Prototyp → Session aus dem Studio-Profil (N14), der laufende Lauf der Session aus ihrem Token und die Anlage über
 * Veröffentlichungsprüfung und Controller wie `create_interaction`. Frage und Optionen kommen aus dem Katalog.
 */
import { randomBytes } from 'node:crypto'
import { messages } from '../../../../shared/i18n/current'
import { createStudioExchange } from '../../../interaction-frame'
import type { AppFiles } from '../../../host'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { StudioProfile } from '../../../ports/studio-profile'
import { createPrototype, prototypeEntry } from '../../../studio'
import type { composeInteractions, InteractionPorts } from './parts'

interface ExchangeSources {
  ports: InteractionPorts
  studioProfile: Pick<StudioProfile, 'assignments'>
  appFiles: AppFiles
  files: Pick<EnvironmentFiles, 'readText' | 'makeFolder' | 'createExclusive' | 'remove'>
}

/** Ohne Stände (Build ohne Pakete) ist jede Kopie ins Studio `missing`. */
const NO_SNAPSHOTS = { files: async () => ({ reason: 'missing' as const }) }

export function studioExchangeOf(parts: ExchangeSources, core: ReturnType<typeof composeInteractions>) {
  const create = core.publication ?? core.controller
  return createStudioExchange({
    now: Date.now,
    random: (bytes) => new Uint8Array(randomBytes(bytes)),
    files: parts.files,
    snapshots: parts.ports.interactionSnapshots?.(parts.appFiles) ?? NO_SNAPSHOTS,
    versions: (id) => core.controller.versions(id),
    // Erst beim Austausch gelesen: Das Studio-Profil braucht nur, wer einen Stand ins Studio gibt.
    sessionOf: (environment, prototypeId) => parts.studioProfile.assignments.of(environment)[prototypeId],
    boundCaller: (environment, session) => core.agentRuns.boundCaller(environment, session),
    create: (caller, request) => create.call(caller, request, new AbortController().signal),
    words: () => messages().studioExchange,
    studio: { createPrototype, prototypeEntry }
  })
}
