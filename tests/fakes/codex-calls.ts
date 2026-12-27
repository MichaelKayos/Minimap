/**
 * Der echte Startdienst für Codex (cli-aufrufe/52), so weit Codex ihn nimmt: Programm und vorbereiteter Aufruf. Das
 * Programm liegt unter `file` (`null`: nicht gefunden) oder kommt aus einer eigenen Suche (`programs`).
 */
import { callPreparation, type CallPreparation, type ReadBranches } from '@src/main/cli-calls'
import type { CallPrograms } from '@src/main/ports/agent-cli'
import type { PlatformId } from '@src/main/ports/host-platform'
import type { StoredOverrides } from '@src/shared/cli-calls/types'
import { programsOver } from './programs'

interface CodexCallsParts {
  file?: string | null
  programs?: CallPrograms
  stored?: StoredOverrides
  branches?: ReadBranches
  /** Die Grundumgebung der Plattform; ohne Angabe leer. */
  environment?: () => Record<string, string | undefined>
  id?: PlatformId
}

export const CODEX = 'C:/Programme mit Leerzeichen/codex.exe'

export const codexCalls = ({
  file = CODEX,
  programs = programsOver({ find: async () => (file === null ? undefined : { file }) }),
  stored,
  branches,
  environment = () => ({}),
  id = 'win32'
}: CodexCallsParts = {}): CallPreparation =>
  callPreparation({ programs, stored, branches, platform: { id, agentEnvironment: async () => environment() } })
