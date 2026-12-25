/**
 * Die echte Programmsuche (cli-aufrufe/07, 49) ohne Datei `cli-calls.json`: Tests geben, was der Port findet und
 * antwortet. Ohne Angabe gibt es kein Programm, und jede Datei behält ihren Stand.
 */
import { agentPrograms } from '@src/main/adapters/agent-programs'
import {
  createCliCallStore,
  createProgramLookup,
  noPrograms as missingPrograms,
  type ProgramLookup
} from '@src/main/cli-calls'
import type { AgentPrograms, CallPrograms } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { StoredOverrides } from '@src/shared/cli-calls/types'

/** Keine Programmsuche: jedes Programm fehlt. */
export const noPrograms: CallPrograms = missingPrograms

export function programsOver(programs: Partial<AgentPrograms>, stored?: StoredOverrides): ProgramLookup {
  const log = { info: () => undefined, warn: () => undefined }
  return createProgramLookup({
    store: createCliCallStore(
      { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) as const },
      log
    ),
    legacyCodex: { read: () => undefined, clear: () => undefined },
    programs: {
      find: async () => undefined,
      version: async () => undefined,
      help: async () => undefined,
      identity: async (file) => file,
      ...programs
    },
    ...(stored && { stored })
  })
}

/** Die Suche über einem Ersatz von `ClaudeProcess`: Die Proben laufen mit dem echten Aufruf an `printClaude`. */
export function claudePrograms(
  process: Partial<ClaudeProcess>,
  stored?: StoredOverrides,
  identity: AgentPrograms['identity'] = async (file) => file
): ProgramLookup {
  const { printClaude } = process
  const { version, help } = agentPrograms({
    id: 'linux',
    shellVariables: async () => ({}),
    locateClaude: async () => undefined,
    agentEnvironment: async () => ({}),
    ...(printClaude && { printClaude })
  })
  const find: AgentPrograms['find'] = async (provider) => (provider === 'claude' ? { file: '/bin/claude' } : undefined)
  return programsOver({ find, version, help, identity }, stored)
}
