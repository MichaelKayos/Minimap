/**
 * Die Startvorlagen der Einrichtung (setup-onboarding/01) über session-templates/04:
 * `planBuiltinTemplates` für den Dialog, `seedBuiltinTemplates` zum Anlegen in
 * `.minimap/templates/`. Beide überschreiben nie und schreiben nicht durch
 * Verweise aus dem Ordner hinaus; das Format der Vorlagen gehört dorthin.
 */
import type { Language } from '../../shared/i18n'
import type { EnvironmentFiles } from '../ports/environment-files'
import { builtinTemplates } from '../../shared/workflow/builtin-templates'
import type { WorkflowConfig } from '../../shared/workflow/model'
import { REPO_TEMPLATES_PATH, templateFileName, type SeedEntry } from '../../shared/workflow/templates'
import { planBuiltinTemplates, seedBuiltinTemplates } from '../workflow/templates'
import type { SessionTemplateSeeder } from './setup'

const pathOf = (id: string): string => `${REPO_TEMPLATES_PATH}/${templateFileName(id)}`

/** Gibt es danach Vorlagen-Dateien im Ordner? Dann gehören die Prompts nicht mehr in `workflow.json`. */
const filesExist = (entries: SeedEntry[]): boolean =>
  entries.some(({ action, reason }) => action === 'create' || reason === 'exists')

export function sessionTemplateSeeder(files: EnvironmentFiles, language: Language): SessionTemplateSeeder {
  const set = (config: WorkflowConfig) => builtinTemplates(language, config)
  return {
    async plan(environmentPath, config) {
      const entries = await planBuiltinTemplates(files, { origin: 'repo', environmentPath }, set(config))
      return entries.map(({ id, action }) => ({ path: pathOf(id), action }))
    },
    async seed(environmentPath, config) {
      const entries = await seedBuiltinTemplates(files, { origin: 'repo', environmentPath }, set(config))
      const created = entries.filter(({ action }) => action === 'create').map(({ id }) => pathOf(id))
      const failed = entries.find(({ reason }) => reason === 'failed')
      return failed
        ? {
            kind: 'failed',
            path: pathOf(failed.id),
            fileReason: failed.problem?.reason ?? 'failed',
            created,
            filesExist: filesExist(entries)
          }
        : { kind: 'done', created, filesExist: filesExist(entries) }
    }
  }
}
