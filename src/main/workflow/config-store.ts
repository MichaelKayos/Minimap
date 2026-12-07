/** Merkt sich die Workflow-Einstellungen je Umgebung in einer JSON-Datei. */
import type { Language } from '../../shared/i18n'
import { messagesFor } from '../../shared/i18n'
import { defaultConfig, normalizeConfig } from '../../shared/workflow/config'
import type { WorkflowConfig } from '../../shared/workflow/model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '../../shared/workflow/prompt'
import { asObject, readJsonFile, writeJsonFile } from '../json-file'

/** Was gilt, bis der Nutzer etwas speichert. Spaltennamen und Vorlage folgen der Sprache. */
export function workflowDefaults(language: Language): WorkflowConfig {
  return defaultConfig(messagesFor(language).workflow.defaultColumns, defaultPrompts[language], defaultFeaturePrompts[language], defaultBoardPrompts[language])
}

/** Ohne gespeicherten Eintrag gilt die Vorgabe. Von Hand Geändertes wird geprüft. */
export function workflowConfig(file: string, environmentPath: string, language: Language): WorkflowConfig {
  const defaults = workflowDefaults(language)
  const stored = asObject(readJsonFile(file))[environmentPath]
  return stored === undefined ? defaults : normalizeConfig(stored, defaults)
}

export function saveWorkflowConfig(
  file: string,
  environmentPath: string,
  config: WorkflowConfig,
  language: Language
): WorkflowConfig {
  const next = normalizeConfig(config, workflowDefaults(language))
  writeJsonFile(file, { ...asObject(readJsonFile(file)), [environmentPath]: next })
  return next
}
