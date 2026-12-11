/** Anfragen des Bereichs Neue Session. */
import type { AbsolutePath } from '../../../shared/brands'
import { newSession } from '../../../shared/contract/new-session'
import type { NewSessionForm, NewSessionRequest, WorktreeForm } from '../../../shared/new-session'
import type { AppData } from '../../ports/app-data'
import type { WindowRegistry } from '../../ports/window-registry'
import { listFolders, resolveFolder } from '../../environment'
import {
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
import type { Page } from '../../ports/page'
import type { PtyPort } from '../../ports/pty'
import type { AppRouter } from '../sender'
import { publish } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { CopyNote, StartPhase } from '../../../shared/session-progress'
import { environmentPathIn, reportSessionProgress } from './window'
import { startCancels } from './start-cancels'

/** So oft geht die Ausgabe der Vorbereitung höchstens an die Seite. */
const OUTPUT_EVERY_MS = 100

/**
 * Die Ausgabe der Vorbereitung eines Worktrees (worktree-management/06), in
 * Stücken gesammelt und höchstens alle 100 ms geschickt; `flush` schickt den Rest.
 */
function outputReporter(sender: Page, requestId: number) {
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
  sender: Page,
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
  sender: Page
): StartInput {
  const choices = toChoices(request)
  try {
    rememberChoices(appData, environmentPath, choices)
    void announceChoices(appData, files, sender, environmentPath).catch((error: unknown) =>
      log.error('Wahl melden', error)
    )
  } catch (error) {
    // Der Start geht vor.
    log.error('Wahl für den Schnellstart merken', error)
  }
  return { ...choices, name: request.name, prompt: request.prompt }
}

export interface NewSessionRouteDependencies extends NewSessionDependencies {
  platform: NewSessionDependencies['platform'] & Pick<HostPlatform, 'claudeTerminal' | 'shellVariables'>
  data: NewSessionDependencies['data'] & Pick<ClaudeData, 'settingsVariables' | 'claudeDefaults'>
  pty: PtyPort
  terminals: NewSessionDependencies['terminals'] &
    Pick<
      Terminals,
      'openStartTerminal' | 'stopStartTerminal' | 'writeStartTerminal' | 'resizeStartTerminal' | 'closeStartTerminal'
    >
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

export function routeNewSession(router: AppRouter, dependencies: NewSessionRouteDependencies): Disposable {
  const { platform, data, files, pty, terminals, appData, log } = dependencies
  const environmentPathOf = environmentPathIn(dependencies.registry)
  // Die Variablen gelten, bis der Dialog neu aufgeht: Die Login-Shell braucht
  // spürbar lange, und jeder Wechsel im Dialog fragt neu.
  let shellVariables: Promise<Record<string, string | undefined>> | undefined
  const cancels = startCancels()
  return router.area(newSession, {
    start: ({ request, requestId, terminal }, sender) =>
      timeOperation('sessions:start', async () => {
        const path = environmentPathOf(sender)
        // Ohne `await` vor einer Eingabe aus dem Dialog: Sie ist schon vollständig.
        const input = request
          ? dialogInput(dependencies, path, request, sender)
          : await startChoices(appData, files, path)
        const viaTerminal: RunInTerminal | undefined =
          terminal &&
          ((args, cwd, stop, env) =>
            runInStartTerminal(platform, args, cwd, terminal, sender, requestId, pty, log, terminals, stop, env))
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
          dependencies,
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
    writeTerminal: ({ requestId, data }, sender) => terminals.writeStartTerminal(sender, requestId, data),
    resizeTerminal: ({ requestId, size }, sender) => terminals.resizeStartTerminal(sender, requestId, size),
    closeTerminal: ({ requestId }, sender) => terminals.closeStartTerminal(sender, requestId)
  })
}
