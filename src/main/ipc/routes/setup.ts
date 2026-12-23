/** Anfragen der Einrichtung eines Ordners (setup-onboarding/01). */
import type { AbsolutePath } from '../../../shared/brands'
import { setup } from '../../../shared/contract/setup'
import type { Language } from '../../../shared/i18n'
import type { Serially } from '../../../shared/util/serially'
import { processLanguage } from '../../../shared/i18n/current'
import type { SetupStatus, SetupResult } from '../../../shared/setup/model'
import { USER_SETUP_TEMPLATES_FOLDER } from '../../../shared/setup/templates'
import type { AppFiles } from '../../host'
import type { Settings } from '../../settings'
import type { Logger } from '../../ports/logger'
import type { Prompts } from '../../prompts'
import { sessionTemplateSeeder, planSetup, runSetup, setupState, type SetupContext } from '../../setup'
import { standardSkillFolders } from '../../workflows'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { environmentPathIn } from './window'

/**
 * Die Ordner, für die der Hinweis ausgeblendet ist, und die, denen der Dialog
 * schon einmal von selbst angeboten wurde (setup-onboarding/02), stehen in den
 * Einstellungen der App, nie im Ordner selbst.
 */
type FolderKey = 'setupHintDismissed' | 'setupOffered'

/** Was die Routen der Einrichtung brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface SetupParts {
  setupAllowed?: (root: string) => boolean
  files: EnvironmentFiles
  settings: Pick<Settings, 'get' | 'set'>
  appFiles: Pick<AppFiles, 'file' | 'info'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
  log: Pick<Logger, 'error'>
  /** Die Prompttexte mit Abweichungen, für Bausteine der Setup-Vorlagen (cli-aufrufe/23); fehlt: die Vorgaben. */
  prompts?: Pick<Prompts, 'filled'> | undefined
  /** Die Warteschlange der Schreibvorgänge je Projekt, geteilt mit `routeWorkflows`. */
  skillWrites: Serially
}

/** Merkt den Ordner unter `key`; die übrigen Einstellungen bleiben, wie sie sind. */
function addFolder({ settings }: Pick<SetupParts, 'settings'>, key: FolderKey, environmentPath: AbsolutePath): void {
  const folders = settings.get(key)
  if (!folders.includes(environmentPath)) settings.set(key, [...folders, environmentPath])
}

/**
 * Die Dateien entstehen in der Sprache, die der Dialog wählt; ohne Wahl in der der Oberfläche (setup-onboarding/05).
 * Den Skill `minimap-tickets` nur mit Haken (setup-onboarding/07).
 */
const context = (
  { files, appFiles, skillWrites, prompts }: SetupParts,
  language: Language = processLanguage(),
  ticketsSkill = false
): SetupContext => ({
  userTemplatePath: (name) => appFiles.file(USER_SETUP_TEMPLATES_FOLDER, name),
  appVersion: appFiles.info().version,
  language,
  sessionTemplates: sessionTemplateSeeder(files, language),
  texts: prompts && ((id) => prompts.filled(id, language)),
  ticketsSkill,
  standardSkills: standardSkillFolders(files, skillWrites)
})

async function statusOf(parts: SetupParts, environmentPath: AbsolutePath): Promise<SetupStatus> {
  const state = await setupState(parts.files, environmentPath)
  return {
    configured: state.configured,
    hintDismissed: parts.settings.get('setupHintDismissed').includes(environmentPath),
    // `setupAutoOffer` aus: Der Dialog geht nie von selbst auf.
    offered: !parts.settings.get('setupAutoOffer') || parts.settings.get('setupOffered').includes(environmentPath)
  }
}

/** Alle Fenster der Umgebung bekommen den neuen Stand. */
async function publishStatus(parts: SetupParts, environmentPath: AbsolutePath): Promise<void> {
  const status = await statusOf(parts, environmentPath)
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (environment.path === environmentPath) publish(contents, setup.statusChanged, status)
  }
}

function reportFailure(log: SetupParts['log'], result: Extract<SetupResult, { kind: 'failed' }>) {
  log.error('setup.run', new Error(`${result.path}: ${result.fileReason ?? result.reason} ${result.message ?? ''}`))
}

export function routeSetup(router: AppRouter, parts: SetupParts): Disposable {
  const { files } = parts
  const environmentPathOf = environmentPathIn(parts.registry)
  return router.area(setup, {
    status: (_input, sender) => statusOf(parts, environmentPathOf(sender)),
    plan: ({ root, language, ticketsSkill }, sender) =>
      planSetup(files, environmentPathOf(sender), root, context(parts, language, ticketsSkill)),
    run: async ({ root, language, ticketsSkill }, sender) => {
      const environmentPath = environmentPathOf(sender)
      if (parts.setupAllowed && !parts.setupAllowed(environmentPath))
        return {
          kind: 'failed' as const,
          path: environmentPath,
          reason: 'error' as const,
          fileReason: 'denied' as const,
          created: []
        }
      const result = await runSetup(files, environmentPath, root, context(parts, language, ticketsSkill))
      if (result.kind === 'failed') reportFailure(parts.log, result)
      await publishStatus(parts, environmentPath)
      return result
    },
    dismissHint: (_input, sender) => {
      const environmentPath = environmentPathOf(sender)
      addFolder(parts, 'setupHintDismissed', environmentPath)
      void publishStatus(parts, environmentPath)
    },
    markOffered: (_input, sender) => addFolder(parts, 'setupOffered', environmentPathOf(sender))
  })
}
