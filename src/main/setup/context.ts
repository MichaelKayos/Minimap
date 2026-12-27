import type { AbsolutePath } from '../../shared/brands'
import type { Language } from '../../shared/i18n'
import { processLanguage } from '../../shared/i18n/current'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { USER_SETUP_TEMPLATES_FOLDER } from '../../shared/setup/templates'
import type { EnvironmentFiles } from '../ports/environment-files'
import { sessionTemplateSeeder } from './session-templates'
import type { SetupContext } from './setup'

/** Was die Einrichtung immer braucht, für den Dialog und für Sandboxes; ohne Wahl in der Sprache der Oberfläche. */
export const setupContext = (
  files: EnvironmentFiles,
  appFiles: { file(...parts: string[]): AbsolutePath; info(): { version: string } },
  /** Die Prompttexte mit Abweichungen, für Bausteine der Vorlagen (cli-aufrufe/23); fehlt: die Vorgaben. */
  prompts?: { filled(id: Parameters<PromptTextOf>[0], language: Language): string },
  language: Language = processLanguage()
): SetupContext => ({
  userTemplatePath: (name) => appFiles.file(USER_SETUP_TEMPLATES_FOLDER, name),
  appVersion: appFiles.info().version,
  language,
  sessionTemplates: sessionTemplateSeeder(files, language),
  texts: prompts && ((id) => prompts.filled(id, language))
})
