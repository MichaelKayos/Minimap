/**
 * Interaktive Gemini-Sessions (`agy`) direkt im Minimap-PTY:
 * Start- und Resume-Befehle, Status-Ermittlung aktiver Unterhaltungen sowie
 * Erkennung neu entstandener Conversation-IDs.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SessionId } from '../../../shared/brands'
import { cwdMatches, pathPlatformFor } from '../../../shared/path-containment'
import type { ListedAgent, StartInput } from '../../../shared/sessions/provider-io'
import type { DirectTerminalSessions, SessionResult, TerminalCommand } from '../../ports/agent-provider'
import type { PlatformId } from '../../ports/host-platform'
import { parseConversationsList } from './conversations'
import { readGeminiHistory } from './history'
import { inspectTranscript } from './transcript'

type SessionEnv = Readonly<Record<string, string>>
type BaseEnv = Readonly<Record<string, string | undefined>>

const NOT_INSTALLED_MESSAGE = 'Antigravity CLI (agy) not found.'

function mergeEnvironment(env?: SessionEnv, baseEnv: BaseEnv = process.env): Record<string, string | undefined> {
  return { ...baseEnv, ...(env ?? {}) }
}

/** Baut den direkten `agy`-Startbefehl inkl. gewählter Flags und Worktree-Umgebung. */
export function buildGeminiStartCommand(
  binary: string,
  input: StartInput,
  env?: SessionEnv,
  baseEnv?: BaseEnv
): TerminalCommand {
  const args: string[] = []
  const model = input.model?.trim()
  if (model) args.push('--model', model)
  if (input.mode) args.push('--mode', input.mode)
  if (input.effort) args.push('--effort', input.effort)
  if (input.prompt && input.prompt.trim().length > 0) args.push('-i', input.prompt)
  return {
    file: binary,
    args,
    env: mergeEnvironment(env, baseEnv),
    startMarker: null
  }
}

/** Baut den direkten `agy --resume <id>`-Befehl inkl. Worktree-Umgebung. */
export function buildGeminiResumeCommand(
  binary: string,
  sessionId: SessionId,
  env?: SessionEnv,
  baseEnv?: BaseEnv
): TerminalCommand {
  return {
    file: binary,
    args: ['--resume', sessionId],
    env: mergeEnvironment(env, baseEnv),
    startMarker: null
  }
}

/**
 * Ermittelt laufende Gemini-Unterhaltungen aus `agy conversations list --limit 0`
 * (nur `active`) und leitet ihren Status aus dem jeweiligen Transkript ab.
 * Kein `attachId`: fremde laufende `agy`-Terminals lassen sich nicht übernehmen.
 */
export async function listGeminiAgents(
  dataDir: string,
  listConversationsRaw: () => Promise<string | undefined>
): Promise<ListedAgent[]> {
  const raw = await listConversationsRaw().catch(() => undefined)
  if (!raw) return []
  const listed = parseConversationsList(raw)
  const active = [...listed.values()].filter((entry) => entry.status === 'active')
  if (!active.length) return []

  const history = await readGeminiHistory(dataDir)
  const brainDir = join(dataDir, 'brain')

  return Promise.all(
    active.map(async (entry): Promise<ListedAgent> => {
      const cwd = history.get(entry.sessionId)?.cwd
      const transcriptPath = join(brainDir, entry.sessionId, '.system_generated', 'logs', 'transcript.jsonl')
      const content = await readFile(transcriptPath, 'utf8').catch(() => undefined)
      const transcriptStatus = content !== undefined ? inspectTranscript(content).status : undefined
      const activityFields =
        transcriptStatus === 'needs-you'
          ? { status: 'waiting' as const }
          : transcriptStatus === 'ready'
            ? { state: 'done' as const }
            : { status: 'busy' as const }

      return {
        sessionId: entry.sessionId,
        kind: 'interactive',
        ...(cwd ? { cwd } : {}),
        ...(entry.title ? { name: entry.title } : {}),
        ...(entry.modifiedAt !== undefined ? { startedAt: entry.modifiedAt } : {}),
        ...activityFields
      }
    })
  )
}

/** Baut die `DirectTerminalSessions`-Fähigkeit des Gemini-Providers. */
export function createGeminiDirectTerminal(
  resolveBinary: () => Promise<string | undefined>,
  resolveDataDir: () => string,
  platformId: PlatformId
): DirectTerminalSessions {
  const pathPlatform = pathPlatformFor(platformId)

  async function withBinary(build: (binary: string) => TerminalCommand): Promise<SessionResult<TerminalCommand>> {
    const binary = await resolveBinary().catch(() => undefined)
    if (!binary) return { ok: false, failure: { kind: 'not-started', message: NOT_INSTALLED_MESSAGE } }
    return { ok: true, value: build(binary) }
  }

  return {
    startCommand: (input, _cwd, env) => withBinary((binary) => buildGeminiStartCommand(binary, input, env)),
    resumeCommand: (sessionId, _cwd, env) => withBinary((binary) => buildGeminiResumeCommand(binary, sessionId, env)),
    async snapshotKnownIds(cwd) {
      const history = await readGeminiHistory(resolveDataDir())
      const known = new Set<SessionId>()
      for (const [sessionId, record] of history.entries()) {
        if (record.cwd !== undefined && cwdMatches(cwd, record.cwd, pathPlatform)) known.add(sessionId)
      }
      return known
    },
    async discoverStartedSession(cwd, knownIds, prompt, output) {
      const history = await readGeminiHistory(resolveDataDir())
      const candidates = [...history.entries()].filter(
        ([sessionId, record]) =>
          !knownIds.has(sessionId) && record.cwd !== undefined && cwdMatches(cwd, record.cwd, pathPlatform)
      )
      // Gleichzeitige Starts im selben Ordner sind kein Identitätsnachweis.
      const candidate = candidates.length === 1 ? candidates[0] : undefined
      if (!candidate) return
      const [id, record] = candidate
      if (prompt) return record.firstPrompt === prompt.trim() ? id : undefined
      // Beim leeren Start liefert erst die eigene PTY einen Bezug zum Verlauf.
      if (output?.includes(id) || (record.firstPrompt && output?.includes(record.firstPrompt))) return id
      return undefined
    }
  }
}
