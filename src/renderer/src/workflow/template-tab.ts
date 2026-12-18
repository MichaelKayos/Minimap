/**
 * Entscheidungen des Reiters „Vorlagen“ (`ConfigTemplatesTab`) ohne Vue, soweit
 * sie nicht schon in template-form.ts stehen: der Entwurf beim Öffnen, ob
 * gespeichert werden darf und was dann fehlt, die Zielspalte, die Zeile je
 * Einstieg, der Hinweis bei verdeckten Vorlagen, was ein Ergebnis des
 * Schreibens heißt und wie viele Vorgaben angelegt wurden.
 */
import * as v from 'valibot'
import { agentProviderIdSchema } from '../../../shared/agent-provider'
import { sessionModelSchema } from '../../../shared/new-session'
import { fileProblemMessage } from '../errors/readable-error'
import type {
  SeedEntry,
  SessionTemplate,
  TemplateDeleteResult,
  TemplateFileOrigin,
  TemplateLists,
  TemplateWriteResult
} from '../../../shared/workflow/templates'
import { draftOf, entryStateText, takenIds, uniqueTemplateId, type TemplateDraft } from './template-form'

/** Wohin eine neue Vorlage gespeichert wird, solange niemand anders wählt. */
export const NEW_ORIGIN: TemplateFileOrigin = 'local'

/** Der Entwurf zu einer Vorlage; eine Vorgabe, deren ID schon eine Datei trägt, bekommt eine freie. */
export function draftToOpen(template: SessionTemplate, lists: TemplateLists): TemplateDraft {
  const next = draftOf(template, NEW_ORIGIN)
  const taken = takenIds(lists)
  return template.origin === 'builtin' && taken.has(next.id)
    ? { ...next, id: uniqueTemplateId(next.name, taken) }
    : next
}

/** Der Entwurf einer neuen Vorlage: lokal, am Einstieg „Ticket“, mit freier ID zum Namen. */
export function newDraft(name: string, lists: TemplateLists): TemplateDraft {
  return {
    id: uniqueTemplateId(name, takenIds(lists)),
    origin: NEW_ORIGIN,
    name,
    description: '',
    entries: ['ticket'],
    defaults: [],
    prompt: ''
  }
}

/** Die ID folgt dem Namen nur, solange es die Datei noch nicht gibt; danach bleibt der Dateiname. */
export function renamed(draft: TemplateDraft, name: string, isNew: boolean, lists: TemplateLists): TemplateDraft {
  return { ...draft, name, id: isNew ? uniqueTemplateId(name, takenIds(lists)) : draft.id }
}

/** Neu und Vorgaben lassen sich auch unverändert speichern: Das legt die Datei an. */
export function canSaveDraft(state: {
  hasDraft: boolean
  problem: 'name' | 'prompt' | undefined
  busy: boolean
  dirty: boolean
  isNew: boolean
  isBuiltin: boolean
}): boolean {
  return state.hasDraft && !state.problem && !state.busy && (state.dirty || state.isNew || state.isBuiltin)
}

/*
 * Zielspalte: drei Zustände in einem Feld. Ohne Wert gilt `sessionTarget` der
 * Konfiguration; der Wert dafür kann keine Spalten-ID sein (nur a-z, 0-9, - und _).
 */
export const WORKFLOW_TARGET = '*workflow'

/** Der Wert des Felds für den Entwurf. */
export const targetValue = (draft: Pick<TemplateDraft, 'target'>): string => draft.target ?? WORKFLOW_TARGET

/** Wählt eine Zielspalte; „wie im Workflow“ lässt das Ziel weg. */
export function withTarget(draft: TemplateDraft, value: string): TemplateDraft {
  const { target: _old, ...rest } = draft
  return value === WORKFLOW_TARGET ? rest : { ...rest, target: value }
}

/** Ein Ziel, das es als Spalte nicht (mehr) gibt, bleibt auswählbar. */
export function unknownTargetOf(
  draft: Pick<TemplateDraft, 'target'> | undefined,
  columnIds: readonly string[]
): string | undefined {
  const target = draft?.target
  return target && !columnIds.includes(target) ? target : undefined
}

/** Der Ort der Datei aus dem Feld „Speichern in“. */
export const originOf = (value: string): TemplateFileOrigin => (value === 'repo' ? 'repo' : 'local')

/** Der Wert des Anbieter-Felds für den Entwurf; leer heißt „wie App-Einstellung“. */
export const providerValue = (draft: Pick<TemplateDraft, 'provider'>): string => draft.provider ?? ''

/** Setzt den optionalen Standard-Anbieter im Entwurf; leer oder ungültig lässt ihn weg. */
export function withProvider(draft: TemplateDraft, value: string): TemplateDraft {
  const { provider: _old, ...rest } = draft
  const parsed = v.safeParse(agentProviderIdSchema, value)
  return parsed.success ? { ...rest, provider: parsed.output } : rest
}

/** Der Wert des Modell-Felds für den Entwurf; leer heißt „Standard“. */
export const modelValue = (draft: Pick<TemplateDraft, 'model'>): string => draft.model ?? ''

/** Setzt das optionale Modell im Entwurf; leer oder ungültig lässt es weg. */
export function withModel(draft: TemplateDraft, value: string): TemplateDraft {
  const { model: _old, ...rest } = draft
  const parsed = v.safeParse(sessionModelSchema, value.trim())
  return parsed.success ? { ...rest, model: parsed.output } : rest
}

interface EntryRowInfo {
  /** Diese Vorlage ist dort Standard. */
  standard: boolean
  /** Was die Zeile neben „Standard“ sagt (`entryStateText`). */
  text: string | undefined
  /** „Zum Standard machen“ geht. */
  canMake: boolean
}

/** Was die Zeile eines Einstiegs zeigt; der Text kommt aus dem Katalog (`entryStateText`). */
export function entryRowOf(
  state: Parameters<typeof entryStateText>[0],
  words: Parameters<typeof entryStateText>[1]
): EntryRowInfo {
  return {
    standard: state.kind === 'default',
    text: entryStateText(state, words),
    canMake: state.kind === 'implicit' || state.kind === 'other'
  }
}

/** Die Repo-Vorlage, die die gewählte lokale verdeckt (`shadowing`), oder umgekehrt (`shadowed`). */
export function shadowKind(
  draft: TemplateDraft | undefined,
  lists: TemplateLists,
  isNew: boolean,
  isBuiltin: boolean
): 'shadowing' | 'shadowed' | undefined {
  if (!draft || isNew || isBuiltin) return undefined
  if (draft.origin === 'local' && lists.repo.some(({ id }) => id === draft.id)) return 'shadowing'
  if (draft.origin === 'repo' && lists.local.some(({ id }) => id === draft.id)) return 'shadowed'
  return undefined
}

/** Was ein Ergebnis des Schreibens oder Löschens sagt, wenn es nicht gelang; `failed` trägt die Meldung. */
type ResultReason =
  | { kind: 'changed' }
  | { kind: 'exists' }
  | { kind: 'refused' }
  | { kind: 'failed'; message: string }
  | { kind: 'none' }

export function reasonOf(result: TemplateWriteResult | TemplateDeleteResult): ResultReason {
  switch (result.kind) {
    case 'changed':
      return { kind: 'changed' }
    case 'exists':
      return { kind: 'exists' }
    case 'refused':
      return { kind: 'refused' }
    case 'failed':
      return { kind: 'failed', message: fileProblemMessage(result) }
    case 'deleted':
    case 'missing':
    case 'saved':
    default:
      return { kind: 'none' }
  }
}

/** Wie viele Vorgaben angelegt und wie viele übersprungen wurden. */
export function seedCounts(entries: readonly Pick<SeedEntry, 'action'>[]): { created: number; skipped: number } {
  const created = entries.filter(({ action }) => action === 'create').length
  return { created, skipped: entries.length - created }
}

/** Gibt es etwas anzulegen? Sonst bleibt „Anlegen“ gesperrt. */
export const hasSomethingToSeed = (entries: readonly Pick<SeedEntry, 'action'>[]): boolean =>
  entries.some(({ action }) => action === 'create')
