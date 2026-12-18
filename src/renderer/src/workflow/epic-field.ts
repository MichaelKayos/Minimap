/**
 * Das Feld „Epic“ in „Neues Feature“, „Feature bearbeiten“ und „Epic …“ ohne
 * Vue (workflow-board/50): welche Epics zur Wahl stehen, wann die Eingaben für
 * ein neues Epic reichen und welches Epic am Ende gilt. Dazu die Dialoge eines
 * Epics (infrastructure/27): wann „Neues Epic“, „Epic eintragen“ und „Epic bearbeiten“
 * speichern dürfen, ihre Wörter je Modus und was „Epic …“ und „Epic löschen?“ melden.
 */
import { isEpicId } from '../../../shared/workflow/config'
import { unlistedEpicIds } from '../../../shared/workflow/epics'
import type { Feature, WorkflowEpic } from '../../../shared/workflow/model'
import type { Messages } from '../../../shared/i18n'

type EpicWords = Messages['workflow']['epic']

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

/**
 * Die Epics im Feld: wie `epicOptions`, dazu ein vorbelegtes, das es weder gibt
 * noch ein Feature nennt; eine ungültige ID (von Hand in `epic:` geschrieben) nur
 * angezeigt (`readonly`), nicht angeboten: Der Vertrag der Schreibwege nähme sie nicht an.
 */
export function fieldEpicOptions(
  epics: readonly WorkflowEpic[],
  features: readonly Pick<Feature, 'epic'>[],
  value: string
): (EpicOption & { readonly: boolean })[] {
  const all = epicOptions(epics, features).map((one) => ({ ...one, readonly: false }))
  if (!value || value === NEW_EPIC || all.some(({ id }) => id === value)) return all
  return [...all, { id: value, title: value, listed: false, readonly: !isEpicId(value) }]
}

/** Beschreibung: „ein Satz ohne Markdown“, also ohne Zeilenumbrüche. */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** „Neues Epic“, „Epic eintragen“ (ein nur über `epic:` bekanntes) oder „Epic bearbeiten“. */
type EpicFormMode = 'new' | 'register' | 'edit'

/** Geändert gegenüber dem Eintrag; ohne Eintrag (neu, eintragen) immer. */
export function epicFormDirty(
  entry: Pick<WorkflowEpic, 'title' | 'description'> | undefined,
  title: string,
  description: string
): boolean {
  return !entry || title.trim() !== entry.title || oneLine(description) !== entry.description
}

/** Speichern braucht einen Titel; Bearbeiten dazu eine Änderung. */
export const canSaveEpic = (mode: EpicFormMode, title: string, dirty: boolean, busy: boolean): boolean =>
  !busy && !!title.trim() && (mode !== 'edit' || dirty)

/** Die ID: beim Anlegen die, die der Titel ergibt (ohne Titel „…“); sonst die feste. */
export function epicShownId(
  mode: EpicFormMode,
  title: string,
  epicId: string | undefined,
  idFor: (title: string) => string
): string {
  if (mode !== 'new') return epicId ?? ''
  return title.trim() ? idFor(title) : '…'
}

/** Die Wörter des Dialogs je Modus; `done` ist die Meldung nach dem Speichern, mit dem Titel in einer Zeile. */
export function epicFormTexts(
  mode: EpicFormMode,
  epicId: string | undefined,
  state: { busy: boolean; dirty: boolean },
  words: EpicWords
): {
  heading: string
  idHint: string
  submit: string
  submitTitle: string | undefined
  done: (shown: string) => string
} {
  const submit = (label: string): string => (state.busy ? words.newEpic.busy : label)
  if (mode === 'edit')
    return {
      heading: words.edit.title,
      idHint: words.edit.idHint,
      submit: submit(words.edit.save),
      submitTitle: state.dirty ? undefined : words.edit.unchanged,
      done: () => words.edit.saved
    }
  if (mode === 'register')
    return {
      heading: words.register.title(epicId ?? ''),
      idHint: words.register.idHint,
      submit: submit(words.register.submit),
      submitTitle: undefined,
      done: words.register.registered
    }
  return {
    heading: words.newEpic.title,
    idHint: words.newEpic.idHint,
    submit: submit(words.newEpic.create),
    submitTitle: undefined,
    done: words.newEpic.created
  }
}

/** Die Meldung nach „Epic …“: gehört jetzt zu dem Epic (Titel aus der Wahl, sonst die ID), oder ohne Epic. */
export function epicPickNotice(
  featureTitle: string,
  epic: string,
  epicTitle: string | undefined,
  words: EpicWords['pick']
): string {
  return epic ? words.assigned(featureTitle, epicTitle ?? epic) : words.removed(featureTitle)
}

/** Die Meldung nach „Epic löschen?“: nennt die Features, bei denen `epic:` stehen blieb. */
export function epicDeleteNotice(
  title: string,
  result: { failed: readonly string[]; members: number },
  words: EpicWords['delete']
): string {
  return result.failed.length ? words.partial(title, result.failed) : words.deleted(title, result.members)
}
