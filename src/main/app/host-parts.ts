/** Die echten Bausteine für `compose`: Plattform des laufenden Systems, Agent SDK und Dateien von Claude Code. */
import { claudeData } from '../adapters/claude-data'
import { platform } from '../adapters/platform'
import { logger } from '../logger'
import type { AppParts } from './compose'

export function hostParts(): AppParts {
  return { platform, claudeData: claudeData(platform, logger) }
}
