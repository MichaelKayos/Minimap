/**
 * Der echte Startdienst für `agy` (cli-aufrufe/52): das Programm unter `file` (`null`: nicht gefunden), dazu Hilfe,
 * Abweichungen und Grundumgebung, wie ein Test sie braucht. Ohne Angabe ist die Umgebung leer.
 */
import { agyAgentCli, type GeminiPrintRunner } from '@src/main/adapters/gemini-provider/turns'
import { createCliCalls, type ReadBranches } from '@src/main/cli-calls'
import type { AgentCli, CliCalls } from '@src/main/ports/agent-cli'
import type { PlatformId } from '@src/main/ports/host-platform'
import type { StoredOverrides } from '@src/shared/cli-calls/types'
import { programsOver } from './programs'

export interface AgyCallsParts {
  file?: string | null
  help?: () => Promise<string | undefined>
  stored?: StoredOverrides
  branches?: ReadBranches
  environment?: Record<string, string | undefined>
  id?: PlatformId
}

/** Für `geminiProvider`, der den Port selbst baut (`launch`). */
export const agyLaunch =
  ({ file = '/opt/agy', help, stored, branches, environment = {}, id = 'darwin' }: AgyCallsParts = {}) =>
  (cli: AgentCli): CliCalls =>
    createCliCalls(
      cli,
      stored,
      branches,
      programsOver({
        find: async () => (file === null ? undefined : { file }),
        version: async () => '1.5.30\n',
        ...(help && { help })
      }),
      { id, agentEnvironment: async () => environment }
    )

/** Für Turns mit dem Port von `agy` über `print`; Terminal und Proben brauchen nur den vorbereiteten Aufruf. */
export const agyCalls = (parts: AgyCallsParts = {}, print?: GeminiPrintRunner): CliCalls =>
  agyLaunch(parts)(agyAgentCli(parts.id ?? 'darwin', print))
