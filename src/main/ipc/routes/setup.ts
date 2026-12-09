/** Anfragen der Einrichtung eines Ordners (setup-onboarding/01). */
import { asObject } from '../../../shared/util/as-object'
import { setup } from '../../../shared/contract/setup'
import type { Language } from '../../../shared/i18n'
import { processLanguage } from '../../../shared/i18n/current'
import type { SetupStatus } from '../../../shared/setup/model'
import { USER_SETUP_TEMPLATES_FOLDER } from '../../../shared/setup/templates'
import type { AppFiles } from '../../host/app-files'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { sessionTemplateSeeder } from '../../setup/session-templates'
import { planSetup, runSetup, setupState, type SetupContext } from '../../setup/setup'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { disposeAll } from '../../lifecycle/dispose-all'
import { environmentPathIn } from './window'

/**
 * Die Ordner, für die der Hinweis ausgeblendet ist, und die, denen der Dialog
 * schon einmal von selbst angeboten wurde (setup-onboarding/02), stehen in
 * `settings.json`, nie im Ordner selbst.
 */
const DISMISSED_KEY = 'setupHintDismissed'
const OFFERED_KEY = 'setupOffered'
/** `false` in `settings.json`: Der Dialog geht nie von selbst auf (etwa in den Testprofilen der E2E-Tests). */
const AUTO_OFFER_KEY = 'setupAutoOffer'

/** Was die Routen der Einrichtung brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface SetupParts {
  files: EnvironmentFiles
  appData: AppData
  appFiles: Pick<AppFiles, 'file' | 'info'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  log: Pick<Logger, 'error'>
}

/** Die Einstellungen und das Protokoll, für die gemerkten Ordner. */
type SettingsParts = Pick<SetupParts, 'appData' | 'log'>

/** Geht der Dialog in einem neuen Ordner von selbst auf? Vorgabe: ja. */
function autoOffer(appData: AppData): boolean {
  try {
    return asObject(appData.read(APP_FILES.settings))[AUTO_OFFER_KEY] !== false
  } catch {
    return true
  }
}

function foldersIn({ appData, log }: SettingsParts, key: string): string[] {
  try {
    const value = asObject(appData.read(APP_FILES.settings))[key]
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
  } catch (error) {
    log.error(`setup.${key}.read`, error)
    return []
  }
}

/** Merkt den Ordner unter `key`; die übrigen Einstellungen bleiben, wie sie sind. */
function addFolder(parts: SettingsParts, key: string, environmentPath: string): void {
  try {
    const folders = foldersIn(parts, key)
    if (!folders.includes(environmentPath)) parts.appData.setKey(APP_FILES.settings, key, [...folders, environmentPath])
  } catch (error) {
    parts.log.error(`setup.${key}.write`, error)
  }
}

/** Die Dateien entstehen in der Sprache, die der Dialog wählt; ohne Wahl in der der Oberfläche (setup-onboarding/05). */
const context = ({ files, appFiles }: SetupParts, language: Language = processLanguage()): SetupContext => ({
  userTemplatesFolder: appFiles.file(USER_SETUP_TEMPLATES_FOLDER),
  appVersion: appFiles.info().version,
  language,
  sessionTemplates: sessionTemplateSeeder(files, language)
})

async function statusOf(parts: SetupParts, environmentPath: string): Promise<SetupStatus> {
  const state = await setupState(parts.files, environmentPath)
  return {
    configured: state.configured,
    hintDismissed: foldersIn(parts, DISMISSED_KEY).includes(environmentPath),
    offered: !autoOffer(parts.appData) || foldersIn(parts, OFFERED_KEY).includes(environmentPath)
  }
}

/** Alle Fenster der Umgebung bekommen den neuen Stand. */
async function publishStatus(parts: SetupParts, environmentPath: string): Promise<void> {
  const status = await statusOf(parts, environmentPath)
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (environment.path === environmentPath && !contents.isDestroyed()) publish(contents, setup.statusChanged, status)
  }
}

export function routeSetup(router: AppRouter, parts: SetupParts): Disposable {
  const { files } = parts
  const environmentPathOf = environmentPathIn(parts.registry)
  return disposeAll(
    [
      router.handle(setup.status, (_input, sender) => statusOf(parts, environmentPathOf(sender))),
      router.handle(setup.plan, ({ root, language }, sender) =>
        planSetup(files, environmentPathOf(sender), root, context(parts, language))
      ),
      router.handle(setup.run, async ({ root, language }, sender) => {
        const environmentPath = environmentPathOf(sender)
        const result = await runSetup(files, environmentPath, root, context(parts, language))
        if (result.kind === 'failed')
          parts.log.error(
            'setup.run',
            new Error(`${result.path}: ${result.fileReason ?? result.reason} ${result.message ?? ''}`)
          )
        await publishStatus(parts, environmentPath)
        return result
      }),
      router.on(setup.dismissHint, (_input, sender) => {
        const environmentPath = environmentPathOf(sender)
        addFolder(parts, DISMISSED_KEY, environmentPath)
        void publishStatus(parts, environmentPath)
      }),
      router.on(setup.markOffered, (_input, sender) => addFolder(parts, OFFERED_KEY, environmentPathOf(sender)))
    ],
    parts.log
  )
}
