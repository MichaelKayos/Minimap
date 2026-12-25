/**
 * Die Aufrufe des Agent SDK, die Sessions auflisten, umbenennen und archivieren. Das SDK liest seinen
 * Konfigurationsordner bei jedem Aufruf aus der Umgebung des Threads: Für das erste Konto läuft es im Hauptprozess, für
 * jedes weitere in einem eigenen Worker (`session-thread.ts`, mehrere-konten/03, R1).
 */
import { archiveSession, getSessionInfo, listSessions, renameSession } from '@anthropic-ai/claude-agent-sdk'
import type { SessionId } from '../../../shared/brands'
import { timeOperation } from '../../../shared/util/timing'
import type { ClaudeData, LocatedSession } from '../../ports/claude-data'
import { inProjectDirOrAnywhere } from './session-mutation'

/** Eine Session, wie das Agent SDK sie liefert, vielleicht ohne Arbeitsordner; die ID noch ungeprüft. */
export type ListedSession = Omit<LocatedSession, 'cwd' | 'sessionId'> & { sessionId: string; cwd?: string | undefined }

/** Was der Adapter vom Agent SDK braucht. Tests geben ein eigenes, ohne das SDK. */
export interface SessionStore extends Pick<ClaudeData, 'renameSession' | 'archiveSession'> {
  listSessions(): Promise<ListedSession[]>
  getSessionInfo(sessionId: SessionId): Promise<ListedSession | undefined>
}

export const agentSdk: SessionStore = {
  listSessions: () => timeOperation('sdk.listSessions', () => listSessions()),
  getSessionInfo: (id) => timeOperation('sdk.getSessionInfo', () => getSessionInfo(id)),
  renameSession: (sessionId, title, dir) =>
    inProjectDirOrAnywhere(sessionId, dir, (options) => renameSession(sessionId, title, options)),
  archiveSession: (sessionId, dir) =>
    inProjectDirOrAnywhere(sessionId, dir, (options) => archiveSession(sessionId, options))
}
