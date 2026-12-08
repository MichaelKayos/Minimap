/**
 * Adapter „ClaudeData“: die einzige Stelle, die das Agent SDK aufruft und die
 * Dateien von Claude Code liest (Transkripte, Archiv der Desktop-App,
 * `sessions/<PID>.json`, `jobs/<ID>/state.json`, Einstellungen). Geschrieben
 * wird nur der Titel, über das SDK.
 */
import { archiveSession, listSessions, renameSession } from '@anthropic-ai/claude-agent-sdk'
import { timeOperation } from '../../../shared/timing'
import type { ClaudeData, LocatedSession } from '../../ports/claude-data'
import type { Logger } from '../../ports/logger'
import { watchDesktopArchive } from './desktop-archive'
import { readHostApp } from './host-app'
import { liveJobAttachId, startedSessionId } from './jobs'
import { inProjectDirOrAnywhere } from './session-mutation'
import { bypassDisclaimerAccepted, defaultsFrom, settingsPlaces, variableNames, type SettingsSources, type Variables } from './settings'
import { watchTranscripts } from './transcripts'

export type { LocatedSession } from '../../ports/claude-data'

interface ClaudeDataPlaces extends SettingsSources {
  /** `~/.claude` oder was `CLAUDE_CONFIG_DIR` nennt. */
  claudeDir(): string
  /** Wo die Desktop-App ihre Datensätze ablegt. */
  desktopSessionsDirs(): string[]
}

/** Was der Adapter vom Agent SDK braucht. Tests geben ein eigenes, ohne das SDK. */
type SessionStore = Pick<ClaudeData, 'listSessions' | 'renameSession' | 'archiveSession'>

const agentSdk: SessionStore = {
  async listSessions() {
    const all = await timeOperation('sdk.listSessions', () => listSessions())
    return all.filter((info): info is typeof info & LocatedSession => !!info.cwd)
  },
  renameSession: (sessionId, title, dir) => inProjectDirOrAnywhere(sessionId, dir, (options) => renameSession(sessionId, title, options)),
  archiveSession: (sessionId, dir) => inProjectDirOrAnywhere(sessionId, dir, (options) => archiveSession(sessionId, options))
}

export function claudeData(places: ClaudeDataPlaces, logger: Logger, store: SessionStore = agentSdk): ClaudeData {
  return {
    listSessions: () => store.listSessions(),
    renameSession: (sessionId, title, dir) => store.renameSession(sessionId, title, dir),
    archiveSession: (sessionId, dir) => store.archiveSession(sessionId, dir),
    watchTranscripts: (changed) => watchTranscripts(places.claudeDir(), changed, logger),
    watchDesktopArchive: (changed) => watchDesktopArchive(places.desktopSessionsDirs(), changed, logger),
    readHostApp: (pid, sessionId) => readHostApp(places.claudeDir(), pid, sessionId),
    startedSessionId: (attachId, cwd, launchedAt) => startedSessionId(places.claudeDir(), attachId, cwd, launchedAt),
    liveJobAttachId: (sessionId) => liveJobAttachId(places.claudeDir(), sessionId),
    settingsVariables: variableNames,
    bypassDisclaimerAccepted: () => bypassDisclaimerAccepted(places.claudeDir()),
    // Nur die bekannten Namen zählen; die übrigen liest `defaultsFrom` nicht.
    claudeDefaults: (startFolder, shell, chosenModel) =>
      defaultsFrom(startFolder, settingsPlaces(places), shell as Variables, chosenModel)
  }
}
