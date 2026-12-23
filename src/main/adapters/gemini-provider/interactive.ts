/**
 * Interaktive Gemini-Sessions (`agy`) direkt im Minimap-PTY:
 * Start- und Resume-Befehle, Status-Ermittlung aktiver Unterhaltungen sowie
 * Erkennung neu entstandener Conversation-IDs. Die Argumente kommen aus dem Weg `antigravity.terminal` des Katalogs
 * (cli-aufrufe/05); die Umgebung der Session legt sich wie bisher über die des Prozesses.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SessionId } from '../../../shared/brands'
import { antigravityTerminalCall, antigravityTerminalInput } from '../../../shared/cli-calls/antigravity'
import { composeCall } from '../../../shared/cli-calls/compose'
import { withGitTemplate, type ReadBranches } from '../../../shared/cli-calls/template'
import type { CallPlan, PathOverrides } from '../../../shared/cli-calls/types'
import { cwdMatches, pathPlatformFor } from '../../../shared/path-containment'
import type { ListedAgent, StartInput } from '../../../shared/sessions/provider-io'
import type { TemplateContext } from '../../../shared/template-variables/types'
import type { DirectTerminalSessions, SessionResult, TerminalCommand } from '../../ports/agent-provider'
import type { PlatformId } from '../../ports/host-platform'
import { parseConversationsList } from './conversations'
import { readGeminiHistory } from './history'
import { inspectTranscript } from './transcript'
import { programLaunch } from '../agent-programs/batch-launch'

type SessionEnv = Readonly<Record<string, string>>
type BaseEnv = Readonly<Record<string, string | undefined>>

const NOT_INSTALLED_MESSAGE = 'Antigravity CLI (agy) not found.'
const INVALID_CALL_MESSAGE = 'Antigravity CLI (agy) call could not be composed.'

function mergeEnvironment(env?: SessionEnv, baseEnv: BaseEnv = process.env): Record<string, string | undefined> {
  return { ...baseEnv, ...(env ?? {}) }
}

type TerminalInput = ReturnType<typeof antigravityTerminalInput>
/** Werte und Profil eines Aufrufs (cli-aufrufe/31): das Profil setzt den Modus mit den Abweichungen des Wegs. */
type TerminalValues = ReturnType<typeof antigravityTerminalCall>

/** Der Aufruf des Wegs `antigravity.terminal`; `undefined`, wenn er sich nicht zusammensetzen lässt. */
function terminalPlan(
  call: TerminalValues,
  input: TerminalInput,
  overrides: PathOverrides = {},
  help?: string,
  template?: TemplateContext
) {
  if ('reason' in input) return undefined
  const perCall = { ...call, input, ...(help !== undefined && { help }), ...(template && { template }) }
  const plan = composeCall('antigravity.terminal', overrides, perCall)
  return 'reason' in plan ? undefined : plan
}

/** Die Argumente des Wegs `antigravity.terminal`; `undefined`, wenn sie sich nicht zusammensetzen lassen. */
function terminalArgs(call: TerminalValues, input = antigravityTerminalInput(undefined)): string[] | undefined {
  const plan = terminalPlan(call, input)
  return plan && [...plan.args]
}

/** Der Startprompt, wie `agy -i` ihn bekam, ohne Rand. */
function sentPrompt(prompt: string): string | undefined {
  const input = antigravityTerminalInput(prompt)
  return 'reason' in input ? undefined : input.value.trim()
}

const startArgs = (input: StartInput) =>
  terminalArgs(antigravityTerminalCall(input), antigravityTerminalInput(input.prompt))
const resumeArgs = (sessionId: SessionId) => terminalArgs({ values: { resume: { value: sessionId } } })

function command(binary: string, args: string[] | undefined, env?: SessionEnv, baseEnv?: BaseEnv): TerminalCommand {
  return { file: binary, args: args ?? [], env: mergeEnvironment(env, baseEnv), startMarker: null }
}

/** Baut den direkten `agy`-Startbefehl inkl. gewählter Flags und Worktree-Umgebung. */
export function buildGeminiStartCommand(
  binary: string,
  input: StartInput,
  env?: SessionEnv,
  baseEnv?: BaseEnv
): TerminalCommand {
  return command(binary, startArgs(input), env, baseEnv)
}

/** Baut den direkten `agy --resume <id>`-Befehl inkl. Worktree-Umgebung. */
export function buildGeminiResumeCommand(
  binary: string,
  sessionId: SessionId,
  env?: SessionEnv,
  baseEnv?: BaseEnv
): TerminalCommand {
  return command(binary, resumeArgs(sessionId), env, baseEnv)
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
  platformId: PlatformId,
  /** Die gespeicherten Abweichungen des Wegs (cli-aufrufe/08) und die Hilfe von `agy` für Zusatzargumente (Q9). */
  stored: {
    overrides: () => PathOverrides
    help?: () => Promise<string | undefined>
    /** Branch und Basis des Startordners für Vorlagenvariablen in den Zusätzen (cli-aufrufe/35, Q26). */
    branches?: ReadBranches
  } = { overrides: () => ({}) }
): DirectTerminalSessions {
  const pathPlatform = pathPlatformFor(platformId)

  /**
   * `template`: der Kontext des Starts für Zusatzargumente und Zusatzvariablen (cli-aufrufe/35); Fortsetzen nimmt den
   * Kontext aus dem Startordner, Branch und Basis über `branches` (Q26).
   */
  async function planned(
    call: TerminalValues,
    input: TerminalInput,
    cwd: string,
    template?: TemplateContext
  ): Promise<CallPlan | undefined> {
    const overrides = stored.overrides()
    const help = overrides.extra?.length ? await stored.help?.().catch(() => undefined) : undefined
    const request = await withGitTemplate(
      'antigravity.terminal',
      { values: call.values, overrides, ...(template && { template }) },
      cwd,
      stored.branches
    )
    return terminalPlan(call, input, overrides, help, request.template)
  }

  /** Ein Aufruf, der sich nicht zusammensetzen lässt, startet nicht; seine Zusatzvariablen kommen über die Session. */
  async function withBinary(plan: Promise<CallPlan | undefined>, env?: SessionEnv) {
    const binary = await resolveBinary().catch(() => undefined)
    if (!binary) return { ok: false, failure: { kind: 'not-started', message: NOT_INSTALLED_MESSAGE } } as const
    const ready = await plan
    if (!ready) return { ok: false, failure: { kind: 'not-started', message: INVALID_CALL_MESSAGE } } as const
    // Ein `agy.cmd` startet über sein Ziel (Q30), der Startprompt unverändert als Argument; ohne Ziel nichts.
    const launch = programLaunch(binary, ready.args, platformId)
    if (!launch) return { ok: false, failure: { kind: 'not-started', message: NOT_INSTALLED_MESSAGE } } as const
    const result: SessionResult<TerminalCommand> = {
      ok: true,
      value: command(launch.file, launch.args, { ...env, ...ready.env })
    }
    return result
  }

  return {
    startCommand: (input, cwd, env) =>
      withBinary(
        planned(antigravityTerminalCall(input), antigravityTerminalInput(input.prompt), cwd, input.template),
        env
      ),
    resumeCommand: (sessionId, cwd, env) =>
      withBinary(planned({ values: { resume: { value: sessionId } } }, antigravityTerminalInput(undefined), cwd), env),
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
