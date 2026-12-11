import type { Effort, Model, NewSessionRequest, PermissionMode } from '../../../shared/new-session'
import type { DialogPreset, SessionLink } from './dialog-preset'

/** Die Eingaben des Dialogs; `''` steht in jeder Auswahl für „Standard“. */
export interface NewSessionInput {
  folder: string
  model: Model | ''
  effort: Effort | ''
  permissionMode: PermissionMode | ''
  name: string
  prompt: string
}

/** Eine Einstellung der eingeklappten Zeile: welche, und der Name der Wahl. */
interface OptionSummaryItem {
  key: 'model' | 'effort' | 'permissionMode'
  value: string
}

/** Die eingeklappte Zeile: je Einstellung der Name der Wahl, ohne Wahl „Standard“. */
export function optionSummary(
  options: {
    models: { value: Model | ''; label: string }[]
    efforts: { value: Effort | ''; label: string }[]
    permissionModes: { value: PermissionMode | ''; label: string }[]
  },
  input: Pick<NewSessionInput, 'model' | 'effort' | 'permissionMode'>,
  standardShort: string
): OptionSummaryItem[] {
  const name = <Value extends string>(list: { value: Value | ''; label: string }[], value: Value | ''): string =>
    value ? (list.find((option) => option.value === value)?.label ?? value) : standardShort
  return [
    { key: 'model', value: name(options.models, input.model) },
    { key: 'effort', value: name(options.efforts, input.effort) },
    { key: 'permissionMode', value: name(options.permissionModes, input.permissionMode) }
  ]
}

/** Der Start: leere Wahl heißt „nicht gesetzt“ (`undefined`). */
export function startRequest(input: NewSessionInput): NewSessionRequest {
  return {
    folder: input.folder,
    model: input.model || undefined,
    effort: input.effort || undefined,
    permissionMode: input.permissionMode || undefined,
    name: input.name,
    prompt: input.prompt
  }
}

/**
 * Nach einem gescheiterten Start, der seinen Worktree schon angelegt hatte:
 * Ein neuer Versuch (auch im Terminal zur Bestätigung) startet in diesem
 * Worktree, statt einen zweiten anzulegen (worktree-management/04).
 */
export function retryRequest(
  request: NewSessionRequest | undefined,
  result: { ok: boolean; worktree?: string | undefined }
): NewSessionRequest | undefined {
  if (result.ok || !request || result.worktree === undefined) return request
  return { ...request, worktree: { kind: 'existing', path: result.worktree } }
}

/**
 * Der Start im vorhandenen Worktree der Anfrage, mit (`setup`: „Ausführen“)
 * oder ohne zugelassene Befehle der Vorbereitung (Q34). Nur für eine Anfrage,
 * die schon im Worktree startet (`retryRequest`); sonst bleibt sie, wie sie ist.
 */
export function withSetup(
  request: NewSessionRequest | undefined,
  setup: string[] | undefined
): NewSessionRequest | undefined {
  if (request?.worktree?.kind !== 'existing') return request
  const { path } = request.worktree
  return { ...request, worktree: setup === undefined ? { kind: 'existing', path } : { kind: 'existing', path, setup } }
}

/**
 * Mit welchem Ticket oder Feature die neue Session verknüpft wird, und ob ein
 * Ticket dabei die Spalte wechselt. Ohne Ticket-Vorgabe gilt die Wahl im Feld
 * „Verknüpfen mit“ (`picked`, sessions/60), die mit `preset.link` beginnt.
 */
export function ticketLinkFor(
  preset: DialogPreset | undefined,
  moveTicket: boolean,
  picked: SessionLink | undefined
): SessionLink | undefined {
  if (preset?.ticket) return { path: preset.ticket.path, stage: moveTicket ? preset.ticket.moveTo?.id : undefined }
  return picked
}

/** Strg+Enter (auf dem Mac Cmd+Enter) startet, einmal je Druck und nicht mitten in einer Texteingabe per IME. */
export function isStartShortcut(
  event: { key: string; repeat: boolean; isComposing: boolean } & Partial<Record<'metaKey' | 'ctrlKey', boolean>>,
  modifier: 'metaKey' | 'ctrlKey'
): { matches: boolean; start: boolean } {
  const matches = event.key === 'Enter' && !!event[modifier]
  return { matches, start: matches && !event.repeat && !event.isComposing }
}
