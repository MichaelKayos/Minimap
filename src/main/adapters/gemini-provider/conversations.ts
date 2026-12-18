/**
 * Gespeicherte Antigravity-Unterhaltungen: kombiniert `history.jsonl`,
 * optionale Ausgabe von `agy conversations list --limit 0` und lokale `brain/<id>`-Ordner.
 */
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionIdFrom, type SessionId } from '../../../shared/brands'
import { cwdMatches, pathPlatformFor } from '../../../shared/path-containment'
import type { LocatedSession } from '../../ports/agent-session-data'
import type { PlatformId } from '../../ports/host-platform'
import { stripAnsiAndSpinner } from './cli'
import { readGeminiHistory } from './history'

interface ConversationListEntry {
  sessionId: SessionId
  status: 'active' | 'idle' | 'unknown'
  title?: string | undefined
  modifiedAt?: number | undefined
}

const CONVERSATION_ROW_PATTERN =
  /^(\S+)\s{2,}(.+?)\s{2,}(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2})\s{2,}(active|idle)\s{2,}(.+)$/i

function parseModifiedTimestamp(text: string): number | undefined {
  const isoLike = text.trim().replace(/\s+/, 'T')
  const ms = Date.parse(isoLike)
  return Number.isFinite(ms) ? ms : undefined
}

function parseConversationStatus(raw: string | undefined): ConversationListEntry['status'] {
  const lower = raw?.toLowerCase()
  if (lower === 'active' || lower === 'idle') return lower
  return 'unknown'
}

function parseConversationRow(rawLine: string): ConversationListEntry | undefined {
  const line = rawLine.trim()
  if (!line || line.startsWith('Saved conversations:') || line.startsWith('ID ')) return undefined
  const match = CONVERSATION_ROW_PATTERN.exec(line)
  const sessionId = match ? sessionIdFrom(match[1]) : undefined
  if (!match || !sessionId) return undefined
  const rawTitle = match[5]?.trim()
  const title = rawTitle && rawTitle !== '(untitled)' ? rawTitle : undefined
  const modifiedAt = match[3] ? parseModifiedTimestamp(match[3]) : undefined
  return {
    sessionId,
    status: parseConversationStatus(match[4]),
    ...(title ? { title } : {}),
    ...(modifiedAt !== undefined ? { modifiedAt } : {})
  }
}

export function parseConversationsList(stdout: string): Map<SessionId, ConversationListEntry> {
  const result = new Map<SessionId, ConversationListEntry>()
  for (const rawLine of stripAnsiAndSpinner(stdout).split('\n')) {
    const entry = parseConversationRow(rawLine)
    if (entry) result.set(entry.sessionId, entry)
  }
  return result
}

async function readBrainModifiedTimes(dataDir: string): Promise<Map<SessionId, number>> {
  const result = new Map<SessionId, number>()
  const brainDir = join(dataDir, 'brain')
  let entries: string[]
  try {
    entries = await readdir(brainDir)
  } catch {
    return result
  }
  await Promise.all(
    entries.map(async (name) => {
      const sessionId = sessionIdFrom(name)
      if (!sessionId) return
      const transcriptPath = join(brainDir, name, '.system_generated', 'logs', 'transcript.jsonl')
      try {
        const info = await stat(transcriptPath)
        result.set(sessionId, info.mtimeMs)
      } catch {
        // Kein lesbares Transkript vorhanden.
      }
    })
  )
  return result
}

export async function listGeminiSessions(
  dataDir: string,
  cliListRaw?: () => Promise<string | undefined>
): Promise<LocatedSession[]> {
  const [history, brainTimes, rawList] = await Promise.all([
    readGeminiHistory(dataDir),
    readBrainModifiedTimes(dataDir),
    cliListRaw ? cliListRaw().catch(() => undefined) : Promise.resolve(undefined)
  ])
  const listed = rawList ? parseConversationsList(rawList) : new Map<SessionId, ConversationListEntry>()

  const sessions: LocatedSession[] = []
  for (const [sessionId, record] of history.entries()) {
    if (!record.cwd) continue
    const cliEntry = listed.get(sessionId)
    const brainMtime = brainTimes.get(sessionId)
    const lastModified = Math.max(record.lastTimestamp ?? 0, cliEntry?.modifiedAt ?? 0, brainMtime ?? 0)
    sessions.push({
      sessionId,
      providerId: 'gemini',
      cwd: record.cwd,
      summary: cliEntry?.title ?? record.firstPrompt ?? '',
      lastModified,
      ...(record.firstTimestamp !== undefined ? { createdAt: record.firstTimestamp } : {})
    })
  }
  sessions.sort((a, b) => b.lastModified - a.lastModified)
  return sessions
}

export function filterSessionsByCwd(
  sessions: readonly LocatedSession[],
  environmentCwd: string,
  platformId: PlatformId
): LocatedSession[] {
  const pathPlatform = pathPlatformFor(platformId)
  return sessions.filter((session) => cwdMatches(environmentCwd, session.cwd, pathPlatform))
}
