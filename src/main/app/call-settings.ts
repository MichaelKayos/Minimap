/** Programmsuche und Abweichungen der CLI-Aufrufe im Zusammenbau (cli-aufrufe/07, 08), beide über demselben Stand der Datei (56). */
import type { StoredOverrides } from '../../shared/cli-calls/types'
import { createCliCallOverrides, createCliCallStore, createProgramLookup } from '../cli-calls'
import type { AgentPrograms } from '../ports/agent-cli'
import type { CallFiles } from '../ports/call-files'
import type { Logger } from '../ports/logger'
import { legacySafeMode } from './provider-registry'

export function callSettings(
  files: CallFiles,
  agentPrograms: AgentPrograms,
  log: Logger,
  settings: Parameters<typeof legacySafeMode>[0]
) {
  const store = createCliCallStore(files.cliCalls, log)
  const callOverrides = createCliCallOverrides({ store, legacySafeMode: legacySafeMode(settings) })
  /** Die gespeicherte Abweichung je Weg, bei jedem Start neu gefragt. */
  const stored: StoredOverrides = (path) => callOverrides.of(path)
  const programs = createProgramLookup({ store, legacyCodex: files.legacyCodex, programs: agentPrograms, stored })
  return { programs, callOverrides, stored }
}
