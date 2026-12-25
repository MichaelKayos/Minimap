/**
 * Interaktive Gemini-Sessions (`agy`) direkt im Minimap-PTY:
 * Start- und Resume-Befehle, Status-Ermittlung aktiver Unterhaltungen sowie
 * Erkennung neu entstandener Conversation-IDs. Den Aufruf des Wegs `antigravity.terminal` bereitet der Startdienst vor
 * (cli-aufrufe/52), mit Programm und Umgebung; hier entsteht daraus nur der Befehl der PTY.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SessionId } from '../../../shared/brands'
import { antigravityTerminalCall, antigravityTerminalInput } from '../../../shared/cli-calls/antigravity'
import { refusalFailure } from '../../../shared/cli-calls/refusal'
import { stopReasonOf, type CallRefusal, type PerCall } from '../../../shared/cli-calls/types'
import { cwdMatches, pathPlatformFor } from '../../../shared/path-containment'
import type { Refused } from '../../../shared/file-problem'
import type { ListedAgent } from '../../../shared/sessions/provider-io'
import type { CliCalls } from '../../ports/agent-cli'
import type { DirectTerminalSessions, SessionResult, TerminalCommand } from '../../ports/agent-provider'
import type { PlatformId } from '../../ports/host-platform'
import { parseConversationsList } from './conversations'
import { readGeminiHistory } from './history'
import { inspectTranscript } from './transcript'
import { programLaunch } from '../agent-programs/batch-launch'

type SessionEnv = Readonly<Record<string, string>>

/** Der Startprompt, wie `agy -i` ihn bekam, ohne Rand. */
function sentPrompt(prompt: string): string | undefined {
  const input = antigravityTerminalInput(prompt)
  return 'reason' in input ? undefined : input.value.trim()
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

type Prepared = { value: TerminalCommand } | Refused<CallRefusal>
const sessionResult = (made: Prepared): SessionResult<TerminalCommand> =>
  'reason' in made ? { ok: false, failure: refusalFailure(made.reason) } : { ok: true, value: made.value }

interface GeminiTerminal extends DirectTerminalSessions {
  /** Der Befehl eines neuen Starts oder sein Grund (cli-aufrufe/53), für `launch` des Anbieters. */
  prepareStart(...input: Parameters<DirectTerminalSessions['startCommand']>): Promise<Prepared>
}

/** Baut die `DirectTerminalSessions`-Fähigkeit des Gemini-Providers. */
export function createGeminiDirectTerminal(
  { prepare }: Pick<CliCalls, 'prepare'>,
  resolveDataDir: () => string,
  platformId: PlatformId
): GeminiTerminal {
  const pathPlatform = pathPlatformFor(platformId)

  /** Ein Aufruf, der sich nicht vorbereiten lässt, startet nicht und nennt seinen Grund. */
  async function command(
    { values, profile, template }: Pick<PerCall, 'values' | 'profile' | 'template'>,
    prompt: string | undefined,
    cwd: string,
    worktree: SessionEnv | undefined
  ): Promise<Prepared> {
    const input = antigravityTerminalInput(prompt)
    if ('reason' in input) return { reason: input.reason === 'too-large' ? 'too-large' : 'value-invalid' }
    const request = { values, input, ...(profile && { profile }), ...(template && { template }) }
    const plan = await prepare('antigravity.terminal', { ...request, ...(worktree && { worktree }) }, cwd)
    if ('reason' in plan) return { reason: stopReasonOf(plan.reason) }
    if (plan.program === undefined) return { reason: 'not-installed' }
    // Ein `agy.cmd` startet über sein Ziel (Q30), der Startprompt unverändert als Argument; ohne Ziel nichts.
    const launch = programLaunch(plan.program, plan.args, platformId)
    if (!launch) return { reason: 'program-incompatible' }
    return { value: { ...launch, env: { ...plan.environment }, startMarker: null } }
  }

  const prepareStart: GeminiTerminal['prepareStart'] = (input, cwd, env) =>
    command(
      { ...antigravityTerminalCall(input), ...(input.template && { template: input.template }) },
      input.prompt,
      cwd,
      env
    )

  return {
    prepareStart,
    startCommand: async (...input) => sessionResult(await prepareStart(...input)),
    resumeCommand: async (sessionId, cwd, env) =>
      sessionResult(await command({ values: { resume: { value: sessionId } } }, undefined, cwd, env)),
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
      // Verglichen mit dem Text, den `-i` bekam (Schutzsatz), ohne Rand.
      if (prompt) return record.firstPrompt === sentPrompt(prompt) ? id : undefined
      // Beim leeren Start liefert erst die eigene PTY einen Bezug zum Verlauf.
      if (output?.includes(id) || (record.firstPrompt && output?.includes(record.firstPrompt))) return id
      return undefined
    }
  }
}
