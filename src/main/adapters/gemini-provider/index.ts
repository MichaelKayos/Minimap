/**
 * Adapter „GeminiProvider“ (`id: 'gemini'`):
 * Verbindet `agy`-CLI-Abfragen (Auth, Modelle, Version) und passives Auslesen lokaler
 * Konversationen/Transkripte unter `~/.gemini/antigravity-cli/` als `AgentProvider`.
 */
import { homedir } from 'node:os'
import { efforts } from '../../../shared/agent-provider'
import { stopReasonOf } from '../../../shared/cli-calls/types'
import type { ProviderInstance } from '../../ports/provider-instance'
import type { DesktopArchive, SessionMetadata } from '../../ports/agent-session-data'
import type { FileWatcher } from '../../ports/file-watcher'
import type { HostPlatform } from '../../ports/host-platform'
import { fromSession, sessionReadSupport } from '../session-read'
import { createGeminiCli, defaultGeminiDataDir, type GeminiCliDeps } from './cli'
import { listGeminiSessions } from './conversations'
import { createGeminiDirectTerminal, listGeminiAgents } from './interactive'
import { watchGeminiTranscripts } from './transcript'
import { agyAgentCli, geminiTurns, type GeminiPrintRunner } from './turns'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import type { AgentCli, CliCalls } from '../../ports/agent-cli'

interface GeminiProviderDeps extends GeminiCliDeps {
  dataDir?: () => string
  homeDir?: () => string
  print?: GeminiPrintRunner | undefined
  /** Die Variablen des MCP-Endpunkts für Turns ohne Terminal (mcp-server/03, Q9). */
  environment?: (() => Readonly<Record<string, string>>) | undefined
  /** Die Texte des Katalogs in der Sprache der App für die Turns (cli-aufrufe/17). */
  promptText?: PromptTextOf | undefined
  /** Der Startdienst über dem Port von `agy` (`createCliCalls`), für Turns, Terminal und Proben (cli-aufrufe/52). */
  launch: (cli: AgentCli) => CliCalls
}

const EMPTY_DESKTOP_ARCHIVE: DesktopArchive = {
  isArchived: () => false,
  close: () => {}
}

export function geminiProvider(platform: Pick<HostPlatform, 'id'>, watcher: FileWatcher, deps: GeminiProviderDeps) {
  const calls = deps.launch(agyAgentCli(platform.id, deps.print))
  const cli = createGeminiCli(calls, deps)
  const home = deps.homeDir ?? homedir
  const resolveDataDir = deps.dataDir ?? (() => defaultGeminiDataDir(home()))
  const probes = {
    probeList: cli.probeList,
    probeAttach: cli.probeAttach,
    async version() {
      const found = await calls.programs.version('antigravity')
      return 'reason' in found ? undefined : found.version
    }
  }
  const turns = geminiTurns({
    calls,
    access: cli.access,
    environment: deps.environment,
    promptText: deps.promptText
  })

  const loadSessions = () => listGeminiSessions(resolveDataDir(), () => cli.listConversationsRaw())

  const metadata: SessionMetadata = {
    async getSessionInfo(sessionId) {
      const sessions = await loadSessions()
      return sessions.find((session) => session.sessionId === sessionId)
    },
    // Zurückhaltend gegenüber agy: niemals schreibend in agy-Dateien oder settings.json eingreifen.
    renameSession: async () => undefined,
    archiveSession: async () => undefined,
    watchTranscripts: (changed) => watchGeminiTranscripts(resolveDataDir(), watcher, changed),
    watchJobs: async () => ({ close: () => {} }),
    watchDesktopArchive: async () => EMPTY_DESKTOP_ARCHIVE,
    readHostApp: async () => undefined,
    startedSessionId: async () => undefined,
    liveJobAttachId: async () => undefined
  }

  const sessions = createGeminiDirectTerminal(calls, resolveDataDir, platform.id)
  return {
    instanceId: 'gemini',
    authStatus: () => cli.authStatus(),
    turns,
    terminal: {
      strategy: 'direct',
      sessions,
      async availability() {
        const found = await calls.programs.locate('antigravity')
        if ('reason' in found) return { reason: stopReasonOf(found.reason) }
        const access = await cli.access()
        if (typeof access !== 'string') return { reason: stopReasonOf(access.reason) }
        if (access === 'signed-out') return { reason: 'permission-required' as const }
        if (access !== 'signed-in') return { reason: 'unavailable' as const }
        const models = await cli.listModels()
        return { value: { models: models.map(({ id }) => ({ id, efforts: [...efforts], defaultEffort: null })) } }
      },
      async launch(cwd, options, prompt, env) {
        const effort = efforts.find((item) => item === options.effort)
        if (options.effort && !effort) return { reason: 'unavailable' as const }
        return sessions.prepareStart(
          { folder: '', model: options.model, profile: options.profile, effort, ...(prompt && { prompt }) },
          cwd,
          env
        )
      }
    },
    catalogue: {
      listAgents: () => fromSession(() => listGeminiAgents(resolveDataDir(), () => cli.listConversationsRaw())),
      ...sessionReadSupport(loadSessions, probes, metadata)
    }
  } satisfies ProviderInstance
}
