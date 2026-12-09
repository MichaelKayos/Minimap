/** Anfragen des Bereichs Neue Session. */
import { newSession } from '../../../shared/contract/new-session'
import type { NewSessionForm, NewSessionRequest } from '../../../shared/new-session'
import type { AppData } from '../../ports/app-data'
import type { WindowRegistry } from '../../ports/window-registry'
import { listFolders, resolveFolder } from '../../environment/folders'
import {
  startNewSession,
  type NewSessionDependencies,
  type RunInTerminal,
  type StartInput
} from '../../sessions/new-session'
import { forgetChoices, rememberChoices, startChoices, toChoices } from '../../sessions/new-session-choices'
import { timeOperation } from '../../../shared/util/timing'
import type { ClaudeData } from '../../ports/claude-data'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { HostPlatform } from '../../ports/host-platform'
import type { Logger } from '../../ports/logger'
import { runInStartTerminal } from '../../terminal/start-terminal'
import { closeStartTerminal, resizeStartTerminal, writeStartTerminal } from '../../terminal/terminals'
import type { Page } from '../../ports/page'
import type { PtyPort } from '../../ports/pty'
import type { AppRouter } from '../sender'
import { publish } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import { disposeAll } from '../../lifecycle/dispose-all'
import { environmentPathIn, reportSessionProgress } from './window'

/** Sagt der Karte „Neue Session“, was jetzt gemerkt ist. */
async function announceChoices(
  appData: AppData,
  files: EnvironmentFiles,
  sender: Page,
  environmentPath: string
): Promise<void> {
  const choices = await startChoices(appData, files, environmentPath)
  if (!sender.isDestroyed()) publish(sender, newSession.choicesChanged, choices)
}

/** Merkt sich die Wahl aus dem Dialog, ohne Namen und erste Nachricht. */
function dialogInput(
  { appData, files, log }: Pick<NewSessionRouteDependencies, 'appData' | 'files' | 'log'>,
  environmentPath: string,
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
  appData: AppData
  registry: Pick<WindowRegistry, 'environmentOf'>
  log: Logger
}

export function routeNewSession(router: AppRouter, dependencies: NewSessionRouteDependencies): Disposable {
  const { platform, data, files, pty, appData, log } = dependencies
  const environmentPathOf = environmentPathIn(dependencies.registry)
  // Die Variablen gelten, bis der Dialog neu aufgeht: Die Login-Shell braucht
  // spürbar lange, und jeder Wechsel im Dialog fragt neu.
  let shellVariables: Promise<Record<string, string | undefined>> | undefined
  return disposeAll(
    [
      router.handle(newSession.start, ({ request, requestId, terminal }, sender) =>
        timeOperation('sessions:start', async () => {
          const path = environmentPathOf(sender)
          // Ohne `await` vor einer Eingabe aus dem Dialog: Sie ist schon vollständig.
          const input = request
            ? dialogInput(dependencies, path, request, sender)
            : await startChoices(appData, files, path)
          const viaTerminal: RunInTerminal | undefined =
            terminal &&
            ((args, cwd, stop) =>
              runInStartTerminal(
                platform,
                args,
                cwd,
                terminal,
                sender,
                requestId,
                pty,
                log,
                dependencies.scopeOf,
                stop
              ))
          return startNewSession(
            dependencies,
            path,
            input,
            sender,
            (phase) => reportSessionProgress(sender, { kind: 'start', requestId, phase }),
            viaTerminal
          )
        })
      ),
      router.handle(newSession.form, async (_input, sender): Promise<NewSessionForm> => {
        shellVariables = undefined
        return {
          // Wie beim Schnellstart.
          choices: await startChoices(appData, files, environmentPathOf(sender))
        }
      }),
      router.handle(newSession.choices, (_input, sender) => startChoices(appData, files, environmentPathOf(sender))),
      router.handle(newSession.resetChoices, async (_input, sender) => {
        const path = environmentPathOf(sender)
        forgetChoices(appData, path)
        await announceChoices(appData, files, sender, path)
      }),
      router.handle(newSession.claudeDefaults, async ({ folder, model }, sender) => {
        const startFolder = await resolveFolder(files, environmentPathOf(sender), folder)
        if (!startFolder) return {}
        shellVariables ??= platform.shellVariables(data.settingsVariables).catch((error: unknown) => {
          shellVariables = undefined
          throw error
        })
        return data.claudeDefaults(startFolder, await shellVariables, model)
      }),
      router.handle(newSession.folders, (_input, sender) => listFolders(files, environmentPathOf(sender))),
      router.on(newSession.writeTerminal, ({ requestId, data }, sender) => writeStartTerminal(sender, requestId, data)),
      router.on(newSession.resizeTerminal, ({ requestId, size }, sender) =>
        resizeStartTerminal(sender, requestId, size)
      ),
      router.on(newSession.closeTerminal, ({ requestId }, sender) => closeStartTerminal(sender, requestId))
    ],
    log
  )
}
