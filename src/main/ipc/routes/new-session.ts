/** Anfragen des Bereichs Neue Session. */
import { join } from 'node:path'
import { app } from 'electron'
import { newSession } from '../../../shared/contract/new-session'
import type { NewSessionForm, NewSessionRequest } from '../../../shared/new-session'
import { listFolders, resolveFolder } from '../../folders'
import { logError } from '../../logger'
import { startNewSession, type NewSessionDependencies, type RunInTerminal, type StartInput } from '../../new-session'
import { forgetChoices, rememberChoices, startChoices, toChoices } from '../../new-session-choices'
import { timeOperation } from '../../../shared/timing'
import type { ClaudeData } from '../../ports/claude-data'
import type { HostPlatform } from '../../ports/host-platform'
import { closeStartTerminal, resizeStartTerminal, runInStartTerminal, writeStartTerminal } from '../../start-terminal'
import type { TerminalSpawner } from '../../terminals'
import type { AppRouter } from '../sender'
import { publish } from '../publish'
import type { WebContents } from 'electron'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf, reportSessionProgress } from './window'

const choicesFilePath = (): string => join(app.getPath('userData'), 'new-session.json')

/** Sagt der Karte „Neue Session“, was jetzt gemerkt ist. */
async function announceChoices(sender: WebContents, environmentPath: string): Promise<void> {
  const choices = await startChoices(choicesFilePath(), environmentPath)
  if (!sender.isDestroyed()) publish(sender, newSession.choicesChanged, choices)
}

/** Merkt sich die Wahl aus dem Dialog, ohne Namen und erste Nachricht. */
function dialogInput(environmentPath: string, request: NewSessionRequest, sender: WebContents): StartInput {
  const choices = toChoices(request)
  try {
    rememberChoices(choicesFilePath(), environmentPath, choices)
    void announceChoices(sender, environmentPath).catch((error: unknown) => logError('Wahl melden', error))
  } catch (error) {
    // Der Start geht vor.
    logError('Wahl für den Schnellstart merken', error)
  }
  return { ...choices, name: request.name, prompt: request.prompt }
}

export interface NewSessionRouteDependencies extends NewSessionDependencies {
  platform: NewSessionDependencies['platform'] &
    Pick<HostPlatform, 'claudeTerminal' | 'canSignalTerminalProcess' | 'shellVariables'>
  data: NewSessionDependencies['data'] & Pick<ClaudeData, 'settingsVariables' | 'claudeDefaults'>
  /** Ohne gilt node-pty im Hauptprozess. */
  spawnPty?: TerminalSpawner | undefined
}

export function routeNewSession(router: AppRouter, dependencies: NewSessionRouteDependencies): Disposable {
  const { platform, data, spawnPty } = dependencies
  // Die Variablen gelten, bis der Dialog neu aufgeht: Die Login-Shell braucht
  // spürbar lange, und jeder Wechsel im Dialog fragt neu.
  let shellVariables: Promise<Record<string, string | undefined>> | undefined
  return disposeAll([
    router.handle(newSession.start, ({ request, requestId, terminal }, sender) =>
      timeOperation('sessions:start', async () => {
        const path = environmentPathOf(sender)
        // Ohne `await` vor einer Eingabe aus dem Dialog: Sie ist schon vollständig.
        const input = request ? dialogInput(path, request, sender) : await startChoices(choicesFilePath(), path)
        const viaTerminal: RunInTerminal | undefined = terminal && ((args, cwd, stop) =>
          runInStartTerminal(platform, args, cwd, terminal, sender, requestId, spawnPty, stop))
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
        choices: await startChoices(choicesFilePath(), environmentPathOf(sender))
      }
    }),
    router.handle(newSession.choices, (_input, sender) => startChoices(choicesFilePath(), environmentPathOf(sender))),
    router.handle(newSession.resetChoices, async (_input, sender) => {
      const path = environmentPathOf(sender)
      forgetChoices(choicesFilePath(), path)
      await announceChoices(sender, path)
    }),
    router.handle(newSession.claudeDefaults, async ({ folder, model }, sender) => {
      const startFolder = await resolveFolder(environmentPathOf(sender), folder)
      if (!startFolder) return {}
      shellVariables ??= platform.shellVariables(data.settingsVariables).catch((error: unknown) => {
        shellVariables = undefined
        throw error
      })
      return data.claudeDefaults(startFolder, await shellVariables, model)
    }),
    router.handle(newSession.folders, (_input, sender) => listFolders(environmentPathOf(sender))),
    router.on(newSession.writeTerminal, ({ requestId, data }, sender) => writeStartTerminal(sender, requestId, data)),
    router.on(newSession.resizeTerminal, ({ requestId, size }, sender) =>
      resizeStartTerminal(sender, requestId, size)
    ),
    router.on(newSession.closeTerminal, ({ requestId }, sender) => closeStartTerminal(sender, requestId))
  ])
}
