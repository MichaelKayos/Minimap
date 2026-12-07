/** Anfragen der Einrichtung eines Ordners (app-rahmen/22). */
import { join } from 'node:path'
import { app } from 'electron'
import { setup } from '../../../shared/contract/setup'
import { currentLanguage } from '../../../shared/i18n/current'
import type { SetupStatus } from '../../../shared/setup/model'
import { USER_SETUP_TEMPLATES_FOLDER } from '../../../shared/setup/templates'
import { asObject, readJsonFile, writeJsonFile } from '../../json-file'
import { logError } from '../../logger'
import { sessionTemplateSeeder } from '../../setup/session-templates'
import { planSetup, runSetup, setupState, type SetupContext } from '../../setup/setup'
import { environmentWindowContents } from '../../windows'
import { publish } from '../publish'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { environmentPathOf } from './window'

/** Die Ordner, für die der Hinweis ausgeblendet ist, stehen in `settings.json`, nie im Ordner selbst. */
const DISMISSED_KEY = 'setupHintDismissed'
const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

function dismissedFolders(): string[] {
  try {
    const value = asObject(readJsonFile(settingsFilePath()))[DISMISSED_KEY]
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
  } catch (error) {
    logError('setup.dismissed.read', error)
    return []
  }
}

function dismissHint(environmentPath: string): void {
  try {
    const file = settingsFilePath()
    const folders = dismissedFolders()
    if (!folders.includes(environmentPath)) writeJsonFile(file, { ...asObject(readJsonFile(file)), [DISMISSED_KEY]: [...folders, environmentPath] })
  } catch (error) {
    logError('setup.dismissed.write', error)
  }
}

const context = (): SetupContext => ({
  userTemplatesFolder: join(app.getPath('userData'), USER_SETUP_TEMPLATES_FOLDER),
  appVersion: app.getVersion(),
  language: currentLanguage(),
  sessionTemplates: sessionTemplateSeeder(currentLanguage())
})

async function statusOf(environmentPath: string): Promise<SetupStatus> {
  const state = await setupState(environmentPath)
  return { configured: state.configured, hintDismissed: dismissedFolders().includes(environmentPath) }
}

/** Alle Fenster der Umgebung bekommen den neuen Stand. */
async function publishStatus(environmentPath: string): Promise<void> {
  const status = await statusOf(environmentPath)
  for (const { environment, contents } of environmentWindowContents()) {
    if (environment.path === environmentPath && !contents.isDestroyed()) publish(contents, setup.statusChanged, status)
  }
}

export function routeSetup(router: AppRouter): Disposable {
  return disposeAll([
    router.handle(setup.status, (_input, sender) => statusOf(environmentPathOf(sender))),
    router.handle(setup.plan, ({ root }, sender) => planSetup(environmentPathOf(sender), root, context())),
    router.handle(setup.run, async ({ root }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await runSetup(environmentPath, root, context())
      if (result.kind === 'failed') logError('setup.run', new Error(`${result.path}: ${result.reason} ${result.message ?? ''}`))
      await publishStatus(environmentPath)
      return result
    }),
    router.on(setup.dismissHint, (_input, sender) => {
      const environmentPath = environmentPathOf(sender)
      dismissHint(environmentPath)
      void publishStatus(environmentPath)
    })
  ])
}
