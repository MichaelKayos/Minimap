/**
 * Adapter „ClaudeData“: die einzige Stelle, die das Agent SDK aufruft und die
 * Dateien von Claude Code liest (Transkripte, Archiv der Desktop-App,
 * `sessions/<PID>.json`). Geschrieben wird nur der Titel, über das SDK.
 */
import { listSessions, renameSession } from '@anthropic-ai/claude-agent-sdk'
import { timeOperation } from '../../../shared/timing'
import type { ClaudeData, LocatedSession } from '../../ports/claude-data'
import type { Logger } from '../../ports/logger'
import { watchDesktopArchive } from './desktop-archive'
import { readHostApp } from './host-app'
import { watchTranscripts } from './transcripts'

export type {
  ClaudeData,
  DesktopArchive,
  FoundSubagent,
  LocatedSession,
  TranscriptChange,
  TranscriptIndex,
  TranscriptSummary
} from '../../ports/claude-data'

export interface ClaudeDataPlaces {
  /** `~/.claude` oder was `CLAUDE_CONFIG_DIR` nennt. */
  claudeDir(): string
  /** Wo die Desktop-App ihre Datensätze ablegt. */
  desktopSessionsDirs(): string[]
}

/** Was der Adapter vom Agent SDK braucht. Tests geben ein eigenes, ohne das SDK. */
export type SessionStore = Pick<ClaudeData, 'listSessions' | 'renameSession'>

const agentSdk: SessionStore = {
  async listSessions() {
    const all = await timeOperation('sdk.listSessions', () => listSessions())
    return all.filter((info): info is typeof info & LocatedSession => !!info.cwd)
  },
  renameSession: (sessionId, title, dir) => renameSession(sessionId, title, { dir })
}

export function claudeData(places: ClaudeDataPlaces, logger: Logger, store: SessionStore = agentSdk): ClaudeData {
  return {
    listSessions: () => store.listSessions(),
    renameSession: (sessionId, title, dir) => store.renameSession(sessionId, title, dir),
    watchTranscripts: (changed) => watchTranscripts(places.claudeDir(), changed, logger),
    watchDesktopArchive: (changed) => watchDesktopArchive(places.desktopSessionsDirs(), changed, logger),
    readHostApp: (pid, sessionId) => readHostApp(places.claudeDir(), pid, sessionId)
  }
}
