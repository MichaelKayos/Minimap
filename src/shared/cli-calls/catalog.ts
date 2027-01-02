/**
 * Der Aufrufkatalog (cli-aufrufe/02, ADR 0045): jeder Aufrufweg einmal, je Anbieter in einer eigenen Datei. Die Wege von
 * Claude (02, 03), Codex (04), Antigravity (05) und Minimaps eigene Prozesse (06).
 */
import { ANTIGRAVITY_PATHS } from './antigravity'
import { CLAUDE_PATHS } from './claude'
import { CLAUDE_RUN_PATHS } from './claude-runs'
import { CLOUD_PATHS } from './cloud'
import { CODEX_PATHS } from './codex'
import { CODEX_TURN_PATH } from './codex-turn'
import { MINIMAP_PATHS } from './minimap'
import type { CliProviderId } from './providers'
import type { CallPath } from './types'

/** Die Wege je Anbieter der Tabelle (`providers.ts`); ein Anbieter ohne Wege scheitert beim Übersetzen. */
const PATHS: Readonly<Record<CliProviderId, readonly CallPath[]>> = {
  claude: [...CLAUDE_PATHS, ...CLAUDE_RUN_PATHS],
  codex: [...CODEX_PATHS, CODEX_TURN_PATH],
  antigravity: ANTIGRAVITY_PATHS,
  minimap: MINIMAP_PATHS
}

export const CLI_CALL_PATHS: readonly CallPath[] = Object.values(PATHS).flat()

const allPaths = [...CLI_CALL_PATHS, ...CLOUD_PATHS]
export const cliCallPath = (id: string): CallPath | undefined => allPaths.find((path) => path.id === id)
