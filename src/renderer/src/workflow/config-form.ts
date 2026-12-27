/**
 * Regeln der Feature-Übersicht und des Abschnitts „Workflow › Board“ der Einstellungen, ohne Vue:
 * warum eine Spalte bleiben muss, ob ein Entwurf geändert ist und Texte mit `Code`.
 */
import type { WorkflowConfig } from '../../../shared/workflow/model'

/** Warum eine Spalte nicht entfernt werden kann, oder `undefined`: Sie kann weg. */
type KeepReason = 'closed' | 'used' | 'minimum'

export function keepReason(config: WorkflowConfig, id: string, usedStages: readonly string[]): KeepReason | undefined {
  if (id === config.mapping.resolved) return 'closed'
  if (usedStages.includes(id)) return 'used'
  if (config.columns.length <= 2) return 'minimum'
  return undefined
}

/**
 * Geändert gegenüber dem gespeicherten Stand? Beide sind reine Daten aus JSON.
 * `epics` und `looseFeatures` zählen nicht: Der Abschnitt hat dafür keine Oberfläche,
 * und Epics und Priorität ändern sich an anderer Stelle (beim Speichern gilt
 * immer der aktuelle Stand).
 */
export function isDirty(draft: WorkflowConfig | undefined, saved: WorkflowConfig | undefined): boolean {
  if (!draft || !saved) return false
  const { epics: _draftEpics, looseFeatures: _draftLoose, ...draftRest } = draft
  const { epics: _savedEpics, looseFeatures: _savedLoose, ...savedRest } = saved
  return JSON.stringify(draftRest) !== JSON.stringify(savedRest)
}

/** Ein Hinweis, zerlegt: `{{…}}` und Text in Backticks erscheinen als Code. */
export function codeParts(text: string): { text: string; code: boolean }[] {
  return text
    .split(/(\{\{[^}]+\}\}|`[^`]+`)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('`') && part.endsWith('`') && part.length > 1
        ? { text: part.slice(1, -1), code: true }
        : { text: part, code: /^\{\{[^}]+\}\}$/.test(part) }
    )
}

/** Die erste nicht leere Zeile einer Vorlage, für die eingeklappte Ansicht. */
export function firstLine(template: string): string {
  return (
    template
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean) ?? ''
  )
}
