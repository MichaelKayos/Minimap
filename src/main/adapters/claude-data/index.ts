/**
 * Adapter „ClaudeData“: die einzige Stelle, die das Agent SDK aufruft und die
 * Dateien von Claude Code liest (Transkripte, Archiv der Desktop-App,
 * `sessions/<PID>.json`, `jobs/<ID>/state.json`, Einstellungen). Geschrieben
 * wird nur der Titel, über das SDK.
 */
import { archiveSession, getSessionInfo, listSessions, renameSession } from '@anthropic-ai/claude-agent-sdk'
import { absolutePath, sessionIdFrom, type SessionId } from '../../../shared/brands'
import { timeOperation } from '../../../shared/util/timing'
import type { ClaudeData, LocatedSession } from '../../ports/claude-data'
import type { FileWatcher } from '../../ports/file-watcher'
import type { Logger } from '../../ports/logger'
import { watchDesktopArchive } from './desktop-archive'
import { readHostApp } from './host-app'
import { watchJobs } from './job-watch'
import { liveJobAttachId, startedSessionId } from './jobs'
import { inProjectDirOrAnywhere } from './session-mutation'
import {
  autoModeHiddenFor,
  bypassDisclaimerAccepted,
  defaultsFrom,
  settingsPlaces,
  variableNames,
  type SettingsSources,
  type Variables
} from './settings'
import { transcriptCwds } from './transcript-cwd'
import { watchTranscripts } from './transcripts'

export type { LocatedSession } from '../../ports/claude-data'
/** Der Verbrauch je Session (kosten/02) für das Kostenbuch, Port `UsageTranscripts`. */
export { usageTranscripts } from './usage-reader'

interface ClaudeDataPlaces extends SettingsSources {
  /** `~/.claude` oder was `CLAUDE_CONFIG_DIR` nennt. */
  claudeDir(): string
  /** Wo die Desktop-App ihre Datensätze ablegt. */
  desktopSessionsDirs(): string[]
}

/** Eine Session, wie das Agent SDK sie liefert, vielleicht ohne Arbeitsordner; die ID noch ungeprüft. */
type ListedSession = Omit<LocatedSession, 'cwd' | 'sessionId'> & { sessionId: string; cwd?: string | undefined }

/** Was der Adapter vom Agent SDK braucht. Tests geben ein eigenes, ohne das SDK. */
interface SessionStore extends Pick<ClaudeData, 'renameSession' | 'archiveSession'> {
  listSessions(): Promise<ListedSession[]>
  getSessionInfo(sessionId: SessionId): Promise<ListedSession | undefined>
}

const agentSdk: SessionStore = {
  listSessions: () => timeOperation('sdk.listSessions', () => listSessions()),
  getSessionInfo: (id) => timeOperation('sdk.getSessionInfo', () => getSessionInfo(id)),
  renameSession: (sessionId, title, dir) =>
    inProjectDirOrAnywhere(sessionId, dir, (options) => renameSession(sessionId, title, options)),
  archiveSession: (sessionId, dir) =>
    inProjectDirOrAnywhere(sessionId, dir, (options) => archiveSession(sessionId, options))
}

/**
 * Nennt das SDK keinen Arbeitsordner, liest ihn die App aus dem Transkript.
 * Ohne ihn lässt sich die Session keiner Umgebung zuordnen und fällt weg.
 */
async function located(all: ListedSession[], cwdOf: (sessionId: SessionId) => Promise<string | undefined>) {
  const found = await Promise.all(
    all.map(async (info) => {
      const sessionId = sessionIdFrom(info.sessionId)
      if (sessionId === undefined) return []
      const cwd = info.cwd || (await cwdOf(sessionId))
      return cwd ? [{ ...info, sessionId, cwd: absolutePath(cwd) }] : []
    })
  )
  return found.flat()
}

/** `watcher`: der Wächter der App (Port `FileWatcher`), aus dem Zusammenbau. */
export function claudeData(
  places: ClaudeDataPlaces,
  logger: Logger,
  watcher: FileWatcher,
  store: SessionStore = agentSdk
): ClaudeData {
  let cwdOf: ReturnType<typeof transcriptCwds> | undefined
  const locate = (rows: ListedSession[]) => located(rows, (cwdOf ??= transcriptCwds(places.claudeDir())))
  return {
    listSessions: async () => locate(await store.listSessions()),
    async getSessionInfo(id) {
      const info = await store.getSessionInfo(id)
      if (info?.sessionId !== id) return undefined
      return (await locate([info]))[0]
    },
    renameSession: (sessionId, title, dir) => store.renameSession(sessionId, title, dir),
    archiveSession: (sessionId, dir) => store.archiveSession(sessionId, dir),
    watchTranscripts: (changed) => watchTranscripts(places.claudeDir(), changed, logger, watcher),
    watchJobs: (changed) => watchJobs(places.claudeDir(), changed, logger, watcher),
    watchDesktopArchive: (changed) => watchDesktopArchive(places.desktopSessionsDirs(), changed, logger, watcher),
    readHostApp: (pid, sessionId) => readHostApp(places.claudeDir(), pid, sessionId),
    startedSessionId: (attachId, cwd, launchedAt) => startedSessionId(places.claudeDir(), attachId, cwd, launchedAt),
    liveJobAttachId: (sessionId) => liveJobAttachId(places.claudeDir(), sessionId),
    settingsVariables: variableNames,
    bypassDisclaimerAccepted: () => bypassDisclaimerAccepted(places.claudeDir()),
    // Bei beiden zählen nur die bekannten Namen; die übrigen lesen `defaultsFrom` und `autoModeHiddenFor` nicht.
    claudeDefaults: (startFolder, shell, chosenModel) =>
      defaultsFrom(startFolder, settingsPlaces(places), shell as Variables, chosenModel),
    autoModeHidden: (startFolder, shell) => autoModeHiddenFor(startFolder, settingsPlaces(places), shell as Variables)
  }
}
