/**
 * Adapter „GeminiProvider“ (`id: 'gemini'`):
 * Verbindet `agy`-CLI-Abfragen (Auth, Modelle, Version) und passives Auslesen lokaler
 * Konversationen/Transkripte unter `~/.gemini/antigravity-cli/` als `AgentProvider`.
 */
import { homedir } from 'node:os'
import { efforts } from '../../../shared/agent-provider'
import type { ProviderInstance } from '../../ports/provider-instance'
import type { DesktopArchive, SessionMetadata } from '../../ports/agent-session-data'
import type { FileWatcher } from '../../ports/file-watcher'
import type { HostPlatform } from '../../ports/host-platform'
import { fromSession, sessionReadSupport } from '../turn-stream'
import { createGeminiCli, defaultGeminiDataDir, findAgyBinary, type GeminiCliDeps } from './cli'
import { listGeminiSessions } from './conversations'
import { createGeminiDirectTerminal, listGeminiAgents } from './interactive'
import { watchGeminiTranscripts } from './transcript'
import { geminiTurns, type GeminiPrintRunner } from './turns'

interface GeminiProviderDeps extends GeminiCliDeps {
  print?: GeminiPrintRunner | undefined
}

const EMPTY_DESKTOP_ARCHIVE: DesktopArchive = {
  isArchived: () => false,
  close: () => {}
}

export function geminiProvider(
  platform: Pick<HostPlatform, 'id' | 'shellVariables'>,
  watcher: FileWatcher,
  deps: GeminiProviderDeps = {}
) {
  const cli = createGeminiCli(platform, deps)
  const home = deps.homeDir ?? homedir
  const resolveBinary = deps.findBinary ?? (() => findAgyBinary(platform, home()))
  const resolveDataDir = deps.dataDir ?? (() => defaultGeminiDataDir(home()))
  const turns = geminiTurns({
    findBinary: resolveBinary,
    authStatus: () => cli.authStatus(),
    print: deps.print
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

  const sessions = createGeminiDirectTerminal(() => cli.resolveBinary(), resolveDataDir, platform.id)
  return {
    instanceId: 'gemini',
    authStatus: () => cli.authStatus(),
    turns,
    terminal: {
      strategy: 'direct',
      sessions,
      async availability() {
        const status = await cli.authStatus()
        if (status !== 'signed-in')
          return { reason: status === 'signed-out' ? ('permission-required' as const) : ('unavailable' as const) }
        const models = await cli.listModels()
        return { value: { models: models.map(({ id }) => ({ id, efforts: [...efforts], defaultEffort: null })) } }
      },
      async launch(cwd, options, prompt, env) {
        const effort = efforts.find((item) => item === options.effort)
        if (options.effort && !effort) return { reason: 'unavailable' as const }
        const reply = await sessions.startCommand(
          { folder: '', model: options.model, mode: options.mode, effort, ...(prompt && { prompt }) },
          cwd,
          env
        )
        return reply.ok ? { value: reply.value } : { reason: 'unavailable' as const }
      }
    },
    catalogue: {
      listAgents: () => fromSession(() => listGeminiAgents(resolveDataDir(), () => cli.listConversationsRaw())),
      ...sessionReadSupport(loadSessions, cli, metadata)
    }
  } satisfies ProviderInstance
}
