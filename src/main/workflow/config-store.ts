/** Merkt sich die Workflow-Einstellungen je Umgebung in einer JSON-Datei. */
import type { AbsolutePath } from '../../shared/brands'
import type { Language } from '../../shared/i18n'
import { messagesFor } from '../../shared/i18n'
import { defaultConfig, normalizeConfig, withUnknownKeys } from '../../shared/workflow/config'
import type { WorkflowConfig } from '../../shared/workflow/model'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '../../shared/workflow/prompt'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'

/** Was gilt, bis der Nutzer etwas speichert. Spaltennamen und Vorlage folgen der Sprache. */
export function workflowDefaults(language: Language): WorkflowConfig {
  return defaultConfig(
    messagesFor(language).workflow.defaultColumns,
    defaultPrompts[language],
    defaultFeaturePrompts[language],
    defaultBoardPrompts[language]
  )
}

/** Ohne gespeicherten Eintrag gilt die Vorgabe. Von Hand Geändertes wird geprüft. */
export function workflowConfig(data: AppData, environmentPath: AbsolutePath, language: Language): WorkflowConfig {
  const defaults = workflowDefaults(language)
  const stored = asObject(data.read(APP_FILES.workflow))[environmentPath]
  return stored === undefined ? defaults : normalizeConfig(stored, defaults)
}

/** Der gespeicherte lokale Eintrag, so wie er in der Datei steht, samt unbekannter Schlüssel. */
export function storedWorkflowEntry(data: AppData, environmentPath: AbsolutePath): unknown {
  return asObject(data.read(APP_FILES.workflow))[environmentPath]
}

/**
 * Speichert die geprüfte Konfiguration. Schlüssel des bisherigen Eintrags,
 * die die App nicht kennt, bleiben dahinter stehen, auch in den Einträgen von
 * `epics` (workflow-board/48); zurück kommt nur die geprüfte Konfiguration.
 */
export function saveWorkflowConfig(
  data: AppData,
  environmentPath: AbsolutePath,
  config: WorkflowConfig,
  language: Language
): WorkflowConfig {
  const next = normalizeConfig(config, workflowDefaults(language))
  const previous = asObject(data.read(APP_FILES.workflow))[environmentPath]
  data.setKey(APP_FILES.workflow, environmentPath, withUnknownKeys({ ...next }, previous))
  return next
}
