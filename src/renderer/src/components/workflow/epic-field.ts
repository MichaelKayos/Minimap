/**
 * Das Feld „Epic“ in „Neues Feature“, „Feature bearbeiten“ und „Epic …“ ohne
 * Vue (workflow-board/50): welche Epics zur Wahl stehen, wann die Eingaben für
 * ein neues Epic reichen und welches Epic am Ende gilt.
 */
import { isEpicId } from '../../../../shared/workflow/config'
import { unlistedEpicIds } from '../../../../shared/workflow/epics'
import type { Feature, WorkflowEpic } from '../../../../shared/workflow/model'

/** Der Wert von „Neues Epic …“: kein Zeichen einer Epic-ID, also keine Verwechslung. */
export const NEW_EPIC = '+new'

/** Was das Feld zeigt: `''` für „Kein Epic“, eine ID, oder `NEW_EPIC` mit Titel und Beschreibung. */
export interface EpicChoice {
  value: string
  title: string
  description: string
}

export const noEpicChoice = (value = ''): EpicChoice => ({ value, title: '', description: '' })

/** Ein Epic zur Wahl: eingetragen (`title` aus `epics`) oder nur über `epic:` bekannt. */
interface EpicOption {
  id: string
  title: string
  listed: boolean
}

/**
 * Die Epics zur Wahl: die eingetragenen in ihrer Reihenfolge, danach die nur
 * über `epic:` bekannten alphabetisch (Entscheidung 6).
 */
export function epicOptions(epics: readonly WorkflowEpic[], features: readonly Pick<Feature, 'epic'>[]): EpicOption[] {
  return [
    ...epics.map(({ id, title }) => ({ id, title, listed: true })),
    ...unlistedEpicIds(features, epics)
      .filter((id) => isEpicId(id))
      .map((id) => ({ id, title: id, listed: false }))
  ]
}

/**
 * Eine ID aus `epic:` für Vorbelegung und Auswahl: nur, wenn sie eine gültige
 * Epic-ID ist. Eine von Hand geschriebene („Farm Wirtschaft“) ginge im Vertrag
 * der Schreibwege unter; dort gilt „Kein Epic“.
 */
export const usableEpic = (id: string | undefined): string => (id && isEpicId(id) ? id : '')

/** Reichen die Eingaben? Ein neues Epic braucht einen Titel. */
export const epicChoiceReady = (choice: EpicChoice): boolean => choice.value !== NEW_EPIC || !!choice.title.trim()

/** Ist es ein neues Epic, das erst angelegt werden muss? */
export const isNewEpic = (choice: EpicChoice): boolean => choice.value === NEW_EPIC

/** Hat sich das Epic gegenüber `current` (die ID aus `epic:`, leer: keins) geändert? */
export const epicChanged = (choice: EpicChoice, current: string): boolean =>
  isNewEpic(choice) || choice.value !== current

/** Die Anzahl der Features je Epic, für „3 Features“ in der Auswahl. */
export function featureCountOf(features: readonly Pick<Feature, 'epic'>[], id: string): number {
  return features.filter((one) => one.epic === id).length
}
