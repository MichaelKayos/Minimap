/** Anfragen der Einrichtung eines Ordners (setup-onboarding/01). */
import { join } from 'node:path'
import { app } from 'electron'
import { setup } from '../../../shared/contract/setup'
import type { Language } from '../../../shared/i18n'
import { processLanguage } from '../../../shared/i18n/current'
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

/**
 * Die Ordner, für die der Hinweis ausgeblendet ist, und die, denen der Dialog
 * schon einmal von selbst angeboten wurde (setup-onboarding/02), stehen in
 * `settings.json`, nie im Ordner selbst.
 */
const DISMISSED_KEY = 'setupHintDismissed'
const OFFERED_KEY = 'setupOffered'
/** `false` in `settings.json`: Der Dialog geht nie von selbst auf (etwa in den Testprofilen der E2E-Tests). */
const AUTO_OFFER_KEY = 'setupAutoOffer'
const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

/** Geht der Dialog in einem neuen Ordner von selbst auf? Vorgabe: ja. */
function autoOffer(): boolean {
  try {
    return asObject(readJsonFile(settingsFilePath()))[AUTO_OFFER_KEY] !== false
  } catch {
    return true
  }
}

function foldersIn(key: string): string[] {
  try {
    const value = asObject(readJsonFile(settingsFilePath()))[key]
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
  } catch (error) {
    logError(`setup.${key}.read`, error)
    return []
  }
}

/** Merkt den Ordner unter `key`; die übrigen Einstellungen bleiben, wie sie sind. */
function addFolder(key: string, environmentPath: string): void {
  try {
    const file = settingsFilePath()
    const folders = foldersIn(key)
    if (!folders.includes(environmentPath)) writeJsonFile(file, { ...asObject(readJsonFile(file)), [key]: [...folders, environmentPath] })
  } catch (error) {
    logError(`setup.${key}.write`, error)
  }
}

/** Die Dateien entstehen in der Sprache, die der Dialog wählt; ohne Wahl in der der Oberfläche (setup-onboarding/05). */
const context = (language: Language = processLanguage()): SetupContext => ({
  userTemplatesFolder: join(app.getPath('userData'), USER_SETUP_TEMPLATES_FOLDER),
  appVersion: app.getVersion(),
  language,
  sessionTemplates: sessionTemplateSeeder(language)
})

async function statusOf(environmentPath: string): Promise<SetupStatus> {
  const state = await setupState(environmentPath)
  return { configured: state.configured, hintDismissed: foldersIn(DISMISSED_KEY).includes(environmentPath), offered: !autoOffer() || foldersIn(OFFERED_KEY).includes(environmentPath) }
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
    router.handle(setup.plan, ({ root, language }, sender) => planSetup(environmentPathOf(sender), root, context(language))),
    router.handle(setup.run, async ({ root, language }, sender) => {
      const environmentPath = environmentPathOf(sender)
      const result = await runSetup(environmentPath, root, context(language))
      if (result.kind === 'failed') logError('setup.run', new Error(`${result.path}: ${result.reason} ${result.message ?? ''}`))
      await publishStatus(environmentPath)
      return result
    }),
    router.on(setup.dismissHint, (_input, sender) => {
      const environmentPath = environmentPathOf(sender)
      addFolder(DISMISSED_KEY, environmentPath)
      void publishStatus(environmentPath)
    }),
    router.on(setup.markOffered, (_input, sender) => addFolder(OFFERED_KEY, environmentPathOf(sender)))
  ])
}
