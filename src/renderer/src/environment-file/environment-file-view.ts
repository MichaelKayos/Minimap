/**
 * Was der Abschnitt „Ordner“ der Einstellungen aus `ENVIRONMENT.md` zeigt (ADR 0038): der Stand als Wort, der
 * Entwurf der Felder als Text und was daraus geschrieben wird. Rein, ohne Vue.
 */
import {
  DOC_KEYS,
  EMPTY_FIELDS,
  type DocKey,
  type EnvironmentFields,
  type EnvironmentFileState
} from '../../../shared/environment-file/model'
import type { EnvironmentFileMessages } from '../../../shared/i18n/de/environment-file'

/** Die Felder als Text der Eingabefelder; `setup` eine Zeile je Befehl. */
export interface EnvironmentDraft {
  name: string
  backlog: string
  whiteboards: string
  setup: string
  docs: Record<DocKey, string>
}

/** Der Stand als Wort, mit dem Grund, wenn die Datei nicht taugt. */
export function stateWord(state: EnvironmentFileState, words: EnvironmentFileMessages): string {
  if (state.state === 'missing') return words.states.missing
  if (state.state === 'invalid') return `${words.states.invalid}: ${words.problems[state.problem]}`
  return state.invalid.length ? words.states.partial : words.states.valid
}

/** Der Entwurf aus Feldern, leere als leerer Text. */
export function draftOf(fields: EnvironmentFields): EnvironmentDraft {
  const doc = (key: DocKey): string => fields.docs[key] ?? ''
  return {
    name: fields.name ?? '',
    backlog: fields.backlog ?? '',
    whiteboards: fields.whiteboards ?? '',
    setup: fields.setup.join('\n'),
    docs: {
      product: doc('product'),
      glossary: doc('glossary'),
      decisions: doc('decisions'),
      design: doc('design'),
      architecture: doc('architecture')
    }
  }
}

/** Die Felder aus dem Entwurf: getrimmt, leer heißt nicht gesetzt, leere Zeilen fallen weg. */
export function fieldsOf(draft: EnvironmentDraft): EnvironmentFields {
  const docs: EnvironmentFields['docs'] = {}
  for (const key of DOC_KEYS) {
    const value = draft.docs[key].trim()
    if (value) docs[key] = value
  }
  return {
    name: draft.name.trim() || null,
    backlog: draft.backlog.trim() || null,
    whiteboards: draft.whiteboards.trim() || null,
    setup: draft.setup
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean),
    docs
  }
}

/** Die Felder, die der Abschnitt zeigt: gelesen, sonst leer. */
export const shownFields = (state: EnvironmentFileState | undefined): EnvironmentFields =>
  state?.state === 'valid' ? state.fields : EMPTY_FIELDS

/** Ob der Entwurf etwas anderes schreiben würde als den gelesenen Stand. */
export const changed = (draft: EnvironmentDraft, fields: EnvironmentFields): boolean =>
  JSON.stringify(fieldsOf(draft)) !== JSON.stringify(fieldsOf(draftOf(fields)))
