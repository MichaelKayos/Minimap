/**
 * Regeln der Auswahl der Vorlage (`TemplatePicker`, session-templates/05) ohne
 * Vue: welche Vorlagen sie zeigt und welche vorgewählt ist, der geänderte Text
 * je Vorlage, die Datei der Vorlage und die Wahl, die der Start meldet.
 */
import { REPO_TEMPLATES_PATH, templateFileName, type SessionTemplate, type TemplateEntry, type TemplateFileOrigin } from '../../../../shared/workflow/templates'
import type { TemplateChoice } from '../../stores/workflow'
import { NO_TEMPLATE_ID } from './no-template'

/** „Keine Vorlage“: leerer Prompt, gefüllt bleibt nur die Datei. `name` und `description` kommen als Text der Sprache. */
export function noTemplateOf(entry: TemplateEntry, name: string, description: string): SessionTemplate {
  return { id: NO_TEMPLATE_ID, origin: 'builtin', name, description, entries: [entry], defaults: [], prompt: '' }
}

/** Ab zwei Dateien spricht „Keine Vorlage“ von Dateien (session-templates/10). */
export const manyFiles = (files: number | undefined): boolean => (files ?? 1) > 1

/** Die Liste der Auswahl: mit `none` „Keine Vorlage“ zuerst. */
export function pickerTemplates(none: boolean | undefined, noTemplate: SessionTemplate, templates: readonly SessionTemplate[]): SessionTemplate[] {
  return [...(none ? [noTemplate] : []), ...templates]
}

/** Vorgewählt: „Keine Vorlage“, sonst der Standard, sonst die erste. */
export function initialSelection(none: boolean | undefined, standard: SessionTemplate | undefined, templates: readonly SessionTemplate[]): string {
  return (none ? NO_TEMPLATE_ID : undefined) ?? standard?.id ?? templates[0]?.id ?? ''
}

/** Die gewählte Vorlage; gilt die ID nicht (mehr), die erste. */
export function selectedOf(templates: readonly SessionTemplate[], id: string): SessionTemplate | undefined {
  return templates.find((template) => template.id === id) ?? templates[0]
}

/** Der Text der Vorlage: der geänderte, sonst der gefüllte. */
export function textOf(edits: Readonly<Record<string, string>>, template: SessionTemplate | undefined, filled: string): string {
  return template ? edits[template.id] ?? filled : ''
}

/** Ein geänderter Text für genau diese Vorlage. */
export function withEdit(edits: Readonly<Record<string, string>>, id: string, value: string): Record<string, string> {
  return { ...edits, [id]: value }
}

/** Der Text der Vorlage ist wieder der gefüllte. */
export function withoutEdit(edits: Readonly<Record<string, string>>, id: string): Record<string, string> {
  const { [id]: _dropped, ...rest } = edits
  return rest
}

/** Die Wahl, die der Start meldet; ein unveränderter Text geht nicht mit. */
export function pickedOf(template: SessionTemplate, text: string, edited: boolean, withOptions: boolean): TemplateChoice {
  return { template, ...(edited ? { text } : {}), ...(withOptions ? { withOptions } : {}) }
}

/**
 * Datei der Vorlage: im Repository, im Benutzerdatenordner (`localPath` macht
 * den Text der Sprache daraus) oder keine (eingebaut). Auch für den Reiter „Vorlagen“.
 */
export function templateFilePath(origin: SessionTemplate['origin'], id: string, localPath: (name: string) => string): string | undefined {
  if (origin === 'builtin') return undefined
  return filePathOf(origin, id, localPath)
}

export function filePathOf(origin: TemplateFileOrigin, id: string, localPath: (name: string) => string): string {
  const name = templateFileName(id)
  return origin === 'repo' ? `${REPO_TEMPLATES_PATH}/${name}` : localPath(name)
}

/** Was der Prompt-Kopf der Auswahl sagt, ohne Text: was mit dem Ticket geschieht. */
type MoveInfo = { kind: 'stays' } | { kind: 'moves'; target: string }

export function moveInfo(target: string | undefined): MoveInfo {
  return target ? { kind: 'moves', target } : { kind: 'stays' }
}

/** Esc schließt die Auswahl, außer bei der Eingabe von Schriftzeichen. */
export function closesPicker(event: { key: string; isComposing: boolean }): boolean {
  return event.key === 'Escape' && !event.isComposing
}
