/**
 * Der Aufrufkatalog (cli-aufrufe/02, ADR 0045): jeder Aufrufweg einmal, je Anbieter in einer eigenen Datei. Die Wege von
 * Claude (02, 03), Codex (04), Antigravity (05) und Minimaps eigene Prozesse (06).
 */
import { ANTIGRAVITY_PATHS } from './antigravity'
import { CLAUDE_PATHS } from './claude'
import { CLAUDE_RUN_PATHS } from './claude-runs'
import { CODEX_PATHS } from './codex'
import { MINIMAP_PATHS } from './minimap'
import type { CallPath } from './types'

export const CLI_CALL_PATHS: readonly CallPath[] = [
  ...CLAUDE_PATHS,
  ...CLAUDE_RUN_PATHS,
  ...CODEX_PATHS,
  ...ANTIGRAVITY_PATHS,
  ...MINIMAP_PATHS
]

export const cliCallPath = (id: string): CallPath | undefined => CLI_CALL_PATHS.find((path) => path.id === id)
