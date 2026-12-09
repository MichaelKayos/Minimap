import type { Effort, Model, NewSessionRequest, PermissionMode } from '../../../shared/new-session'
import type { DialogPreset, TicketLink } from '../shell/dialog-preset'

/** Die Eingaben des Dialogs; `''` steht in jeder Auswahl für „Standard“. */
export interface NewSessionInput {
  folder: string
  model: Model | ''
  effort: Effort | ''
  permissionMode: PermissionMode | ''
  name: string
  prompt: string
}

/** Die eingeklappte Zeile: „Standard · Standard · Standard“, sonst die Namen der Wahl. */
export function optionSummary(
  options: {
    models: { value: Model | ''; label: string }[]
    efforts: { value: Effort | ''; label: string }[]
    permissionModes: { value: PermissionMode | ''; label: string }[]
  },
  input: Pick<NewSessionInput, 'model' | 'effort' | 'permissionMode'>,
  standardShort: string
): string {
  const name = <Value extends string>(list: { value: Value | ''; label: string }[], value: Value | ''): string =>
    value ? (list.find((option) => option.value === value)?.label ?? value) : standardShort
  return [
    name(options.models, input.model),
    name(options.efforts, input.effort),
    name(options.permissionModes, input.permissionMode)
  ].join(' · ')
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

/** Mit welchem Ticket die neue Session verknüpft wird, und ob es dabei die Spalte wechselt. */
export function ticketLinkFor(preset: DialogPreset | undefined, moveTicket: boolean): TicketLink | undefined {
  if (preset?.ticket) return { path: preset.ticket.path, stage: moveTicket ? preset.ticket.moveTo?.id : undefined }
  return preset?.link
}

/** Strg+Enter (auf dem Mac Cmd+Enter) startet, einmal je Druck und nicht mitten in einer Texteingabe per IME. */
export function isStartShortcut(
  event: { key: string; repeat: boolean; isComposing: boolean } & Partial<Record<'metaKey' | 'ctrlKey', boolean>>,
  modifier: 'metaKey' | 'ctrlKey'
): { matches: boolean; start: boolean } {
  const matches = event.key === 'Enter' && !!event[modifier]
  return { matches, start: matches && !event.repeat && !event.isComposing }
}
