/** Anfragen des Bereichs Neue Session. */
import { DEFAULT_PROVIDER_ID, type AgentProviderId } from '../../../shared/agent-provider'
import type { AbsolutePath } from '../../../shared/brands'
import { messages } from '../../../shared/i18n/current'
import { newSession } from '../../../shared/contract/new-session'
import {
  models,
  type NewSessionChoices,
  type NewSessionForm,
  type NewSessionRequest,
  type WorktreeForm
} from '../../../shared/new-session'
import type { ProviderStatusKeeper } from '../../claude-check'
import type { Settings } from '../../settings'
import type { AppData } from '../../ports/app-data'
import type { WindowRegistry } from '../../ports/window-registry'
import { listFolders, resolveFolder } from '../../environment'
import {
  provisionChatWorktree,
  startNewSession,
  type NewSessionDependencies,
  type RunInTerminal,
  type StartInput,
  forgetChoices,
  rememberChoices,
  startChoices,
  toChoices
} from '../../sessions'
import { timeOperation } from '../../../shared/util/timing'
import type { ClaudeData } from '../../ports/claude-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { Logger } from '../../ports/logger'
import { runInStartTerminal, type Terminals } from '../../terminal'
import type { WindowConnection } from '../../ports/connection'
import type { PtyPort } from '../../ports/pty'
import type { AppRouter } from '../sender'
import { publish } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { CopyNote, StartPhase } from '../../../shared/session-progress'
import { environmentPathIn, reportSessionProgress } from './window'
import { startCancels } from './start-cancels'
import { manualReservation, type ManualCheckout } from './manual-reservation'

/** So oft geht die Ausgabe der Vorbereitung höchstens an die Seite. */
const OUTPUT_EVERY_MS = 100

/**
 * Die Ausgabe der Vorbereitung eines Worktrees (worktree-management/06), in
 * Stücken gesammelt und höchstens alle 100 ms geschickt; `flush` schickt den Rest.
 */
function outputReporter(sender: WindowConnection, requestId: number) {
  let pending = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  const flush = (): void => {
    clearTimeout(timer)
    timer = undefined
    if (pending === '') return
    reportSessionProgress(sender, { kind: 'output', requestId, text: pending })
    pending = ''
  }
  return {
    write(text: string): void {
      pending += text
      timer ??= setTimeout(flush, OUTPUT_EVERY_MS)
    },
    flush
  }
}

/** Sagt der Karte „Neue Session“, was jetzt gemerkt ist. */
async function announceChoices(
  appData: AppData,
  files: EnvironmentFiles,
  sender: WindowConnection,
  environmentPath: AbsolutePath
): Promise<void> {
  const choices = await startChoices(appData, files, environmentPath)
  publish(sender, newSession.choicesChanged, choices)
}

/** Merkt sich die Wahl aus dem Dialog, ohne Namen und erste Nachricht. */
function dialogInput(
  { appData, files, log }: Pick<NewSessionRouteDependencies, 'appData' | 'files' | 'log'>,
  environmentPath: AbsolutePath,
  request: NewSessionRequest,
  sender: WindowConnection
): StartInput {
  const choices = toChoices(request)
  // Den Arbeitsstand-Zugang (Ticket 69) merkt sich die App nie: Er gilt nur für diesen Start.
  const access = request.workContexts && { workContexts: true as const }
  if (request.remember === false) return { ...choices, name: request.name, prompt: request.prompt, ...access }
  try {
    rememberChoices(appData, environmentPath, choices)
    void announceChoices(appData, files, sender, environmentPath).catch((error: unknown) =>
      log.error('Wahl melden', error)
    )
  } catch (error) {
    // Der Start geht vor.
    log.error('Wahl für den Schnellstart merken', error)
  }
  return { ...choices, name: request.name, prompt: request.prompt, ...(request.studio && { studio: true }), ...access }
}

/** Löst Anbieter und Modell beim Schnellstart ohne Dialog auf (gemini-integration). */
function quickStartInput(
  choices: NewSessionChoices,
  { settings, providersStatus }: Pick<NewSessionRouteDependencies, 'settings' | 'providersStatus'>
): StartInput {
  const providers = providersStatus?.status().providers ?? []
  const usable = (id: AgentProviderId): boolean => {
    const entry = providers.find((item) => item.id === id)
    return entry === undefined || entry.state === 'ready' || entry.state === 'checking'
  }
  const defaultProvider = settings?.get('defaultProvider')
  const resolved =
    (choices.providerId && usable(choices.providerId) ? choices.providerId : undefined) ??
    (defaultProvider && usable(defaultProvider) ? defaultProvider : undefined) ??
    providers.find((entry) => entry.state === 'ready')?.id ??
    choices.providerId
  if (!resolved || resolved === choices.providerId) return choices
  const isClaudeModel = choices.model !== undefined && models.some((item) => item === choices.model)
  const incompatibleModel =
    choices.model !== undefined && (resolved === DEFAULT_PROVIDER_ID ? !isClaudeModel : isClaudeModel)
  const { model: _ignored, ...rest } = choices
  return incompatibleModel ? { ...rest, providerId: resolved } : { ...choices, providerId: resolved }
}

export interface NewSessionRouteDependencies extends NewSessionDependencies {
  checkout?: ManualCheckout
  chatAllowed?: (root: string, folder: string, providerId: string) => boolean
  settings?: Pick<Settings, 'get'>
  providersStatus?: Pick<ProviderStatusKeeper, 'status'>
  platform: NewSessionDependencies['platform'] & Pick<HostPlatform, 'claudeTerminal' | 'shellVariables'>
  data: NewSessionDependencies['data'] & Pick<ClaudeData, 'settingsVariables' | 'claudeDefaults'>
  pty: PtyPort
  terminals: NewSessionDependencies['terminals'] & Pick<Terminals, 'openStartTerminal' | 'stopStartTerminal' | 'close'>
  appData: AppData
  registry: Pick<WindowRegistry, 'environmentOf'>
  log: Logger
  /** Dazu, was der Dialog zur Wahl eines Worktrees braucht (worktree-management/04). */
  worktrees: NewSessionDependencies['worktrees'] & {
    form(
      environmentPath: string,
      subject: { ticket?: string | undefined; feature?: string | undefined }
    ): Promise<WorktreeForm>
    /** Gäbe es Befehle der Vorbereitung (worktree-management/06)? */
    expectsSetup(environmentPath: string): Promise<boolean>
  }
}

function manualStart(
  parts: NewSessionRouteDependencies,
  root: AbsolutePath,
  page: WindowConnection,
  signal: AbortSignal,
  label?: string
): NewSessionDependencies {
  const { checkout } = parts
  if (!checkout) return parts
  return {
    ...parts,
    reserveManual: manualReservation(
      checkout,
      root,
      () => !signal.aborted && !page.isClosed() && parts.registry.environmentOf(page)?.path === root,
      label
    )
  }
}

export function routeNewSession(router: AppRouter, dependencies: NewSessionRouteDependencies): Disposable {
  const { platform, data, files, pty, terminals, appData, log } = dependencies
  const environmentPathOf = environmentPathIn(dependencies.registry)
  // Die Variablen gelten, bis der Dialog neu aufgeht: Die Login-Shell braucht
  // spürbar lange, und jeder Wechsel im Dialog fragt neu.
  let shellVariables: Promise<Record<string, string | undefined>> | undefined
  const cancels = startCancels()
  return router.area(newSession, {
    provision: async ({ worktree, providerId, requestId }, sender) => {
      const root = environmentPathOf(sender)
      const permitted = (path: string) =>
        !sender.isClosed() &&
        dependencies.registry.environmentOf(sender)?.path === root &&
        path === worktree.expected.path &&
        !!dependencies.chatAllowed?.(root, path, providerId)
      if (!permitted(worktree.expected.path))
        return { ok: false, failure: { kind: 'invalid-input', message: messages().failures.common.executionDenied } }
      const running = cancels.begin(sender, requestId)
      try {
        const form = await dependencies.worktrees.form(root, { ticket: worktree.ticket, feature: worktree.feature })
        if (!form.bases.includes(worktree.base) || !permitted(worktree.expected.path) || running.signal.aborted)
          return {
            ok: false,
            failure: {
              kind: 'invalid-input',
              message: messages().failures.newSession.worktreeFailed(
                messages().failures.newSession.worktreeReasons.unavailable
              )
            }
          }
        return await provisionChatWorktree(dependencies, root, worktree, sender, running.signal, permitted)
      } finally {
        running.end()
      }
    },
    start: ({ request, requestId, terminal, connection }, sender) =>
      timeOperation('sessions:start', async () => {
        const path = environmentPathOf(sender)
        // Ohne `await` vor einer Eingabe aus dem Dialog: Sie ist schon vollständig.
        const input = request
          ? dialogInput(dependencies, path, request, sender)
          : quickStartInput(await startChoices(appData, files, path), dependencies)
        const viaTerminal: RunInTerminal | undefined =
          terminal &&
          ((args, cwd, stop, env) =>
            runInStartTerminal(
              platform,
              args,
              cwd,
              { size: terminal, connection },
              sender,
              requestId,
              pty,
              log,
              terminals,
              stop,
              env
            ))
        const output = outputReporter(sender, requestId)
        const progress = (phase: StartPhase) => {
          output.flush()
          reportSessionProgress(sender, { kind: 'start', requestId, phase })
        }
        const copyNote = (note: CopyNote) => {
          output.flush()
          reportSessionProgress(sender, { kind: 'copy', requestId, note })
        }
        const running = cancels.begin(sender, requestId)
        return startNewSession(
          manualStart(dependencies, path, sender, running.signal, request?.name),
          path,
          input,
          sender,
          progress,
          viaTerminal,
          request?.worktree,
          output.write,
          running.signal,
          copyNote
        ).finally(() => {
          running.end()
          output.flush()
        })
      }),
    cancel: async ({ requestId }, sender) => cancels.cancel(sender, requestId),
    form: async (_input, sender): Promise<NewSessionForm> => {
      shellVariables = undefined
      return {
        // Wie beim Schnellstart.
        choices: await startChoices(appData, files, environmentPathOf(sender))
      }
    },
    choices: (_input, sender) => startChoices(appData, files, environmentPathOf(sender)),
    resetChoices: async (_input, sender) => {
      const path = environmentPathOf(sender)
      forgetChoices(appData, path)
      await announceChoices(appData, files, sender, path)
    },
    claudeDefaults: async ({ folder, model }, sender) => {
      const startFolder = await resolveFolder(files, environmentPathOf(sender), folder)
      if (!startFolder) return {}
      shellVariables ??= platform.shellVariables(data.settingsVariables).catch((error: unknown) => {
        shellVariables = undefined
        throw error
      })
      return data.claudeDefaults(startFolder, await shellVariables, model)
    },
    worktreeForm: async ({ ticket, feature }, sender) => {
      const path = environmentPathOf(sender)
      const { worktrees } = dependencies
      const [form, prepares] = await Promise.all([
        worktrees.form(path, { ticket, feature }),
        worktrees.expectsSetup(path)
      ])
      return prepares && !form.unavailable ? { ...form, prepares } : form
    },
    folders: (_input, sender) => listFolders(files, environmentPathOf(sender)),
    // Der eine Weg hinein (terminal/76): dieselben Funktionen wie für Sessions und Shells.
    closeTerminal: ({ requestId }, sender) => terminals.close({ kind: 'start', requestId }, sender)
  })
}
