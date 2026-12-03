/** Anfragen des Bereichs Neue Session. */
import { join } from 'node:path'
import { app } from 'electron'
import { newSession } from '../../../shared/contract/new-session'
import type { NewSessionForm, NewSessionRequest } from '../../../shared/new-session'
import { defaultsFrom, readShellVariables, settingsPlaces, type Variables } from '../../claude-settings'
import { listFolders, resolveFolder } from '../../folders'
import { logError } from '../../logger'
import { startNewSession, type StartInput } from '../../new-session'
import { rememberChoices, startChoices, toChoices } from '../../new-session-choices'
import { timeOperation } from '../../performance'
import type { Platform } from '../../platform'
import { sessionIdOfAttachId } from '../../sessions'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf, reportSessionProgress } from './window'

const choicesFilePath = (): string => join(app.getPath('userData'), 'new-session.json')

/** Merkt sich die Wahl aus dem Dialog, ohne Namen und erste Nachricht. */
function dialogInput(environmentPath: string, request: NewSessionRequest): StartInput {
  const choices = toChoices(request)
  try {
    rememberChoices(choicesFilePath(), environmentPath, choices)
  } catch (error) {
    // Der Start geht vor.
    logError('Wahl für den Schnellstart merken', error)
  }
  return { ...choices, name: request.name, prompt: request.prompt }
}

export function routeNewSession(router: AppRouter, platform: Platform): Disposable {
  // Die Variablen gelten, bis der Dialog neu aufgeht: Die Login-Shell braucht
  // spürbar lange, und jeder Wechsel im Dialog fragt neu.
  let shellVariables: Promise<Variables> | undefined
  return disposeAll([
    router.handle(newSession.start, ({ request, requestId }, sender) =>
      timeOperation('sessions:start', async () => {
        const path = environmentPathOf(sender)
        // Ohne `await` vor einer Eingabe aus dem Dialog: Sie ist schon vollständig.
        const input = request ? dialogInput(path, request) : await startChoices(choicesFilePath(), path)
        return startNewSession(platform, sessionIdOfAttachId, path, input, sender, (phase) =>
          reportSessionProgress(sender, { kind: 'start', requestId, phase })
        )
      })
    ),
    router.handle(newSession.form, async (_input, sender): Promise<NewSessionForm> => {
      shellVariables = undefined
      return {
        // Wie beim Schnellstart.
        choices: await startChoices(choicesFilePath(), environmentPathOf(sender)),
        shortcutModifier: platform.shortcutModifier,
        startShortcut: platform.menuShortcut('Enter')
      }
    }),
    router.handle(newSession.claudeDefaults, async ({ folder, model }, sender) => {
      const startFolder = await resolveFolder(environmentPathOf(sender), folder)
      if (!startFolder) return {}
      shellVariables ??= readShellVariables(platform).catch((error: unknown) => {
        shellVariables = undefined
        throw error
      })
      return defaultsFrom(startFolder, settingsPlaces(platform), await shellVariables, model)
    }),
    router.handle(newSession.folders, (_input, sender) => listFolders(environmentPathOf(sender)))
  ])
}
