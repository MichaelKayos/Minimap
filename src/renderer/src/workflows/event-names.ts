/**
 * Ereignisse des Katalogs mit Namen für Menschen (workflows/75): die Liste der Wahl, die Felder des Filters und eine
 * Zeile, die ein gewähltes Ereignis beschreibt. Ohne Namen, etwa bei `ext.<id>.*`, steht der technische.
 */
import { coreEventNames } from '../../../shared/contract/events'
import { eventNameTexts } from '../../../shared/i18n/event-names'
import { asObject } from '../../../shared/util/as-object'
import { filterFields, type FilterField, type ProjectValues } from '../../../shared/workflows/trigger-events'
import { currentLanguage } from '../composables/use-i18n'

/** Ein Wert mit dem Namen, unter dem er zur Wahl steht. */
interface Choice {
  readonly value: string
  readonly label: string
}

/** Was das Projekt an Werten kennt; ohne Eintrag bleibt das Feld ein Textfeld. */
export type ProjectChoices = Partial<Record<ProjectValues, readonly Choice[]>>

/** Der Filter `where`, wie er in der Definition steht, auch ein ungültiger. */
export type Where = Readonly<Record<string, unknown>>

interface EventGroup {
  readonly group: string
  readonly events: readonly { readonly name: string; readonly label: string }[]
}

/** Ein Feld des Filters; `value` ist ein Wert aus `options`, der Text des Felds oder leer. */
export interface FilterRow {
  readonly name: string
  readonly label: string
  readonly kind: 'select' | 'text'
  readonly value: string
  /** Für das Feld gibt es feste Wörter oder Werte des Projekts. */
  readonly known: boolean
  /** Bei `text` sind es Vorschläge. */
  readonly options: readonly Choice[]
}

export const eventTexts = () => eventNameTexts[currentLanguage()]

const areaOf = (name: string): string => name.split('.')[0] ?? ''
const groupOf = (name: string): string => eventTexts().groups[areaOf(name)] ?? eventTexts().own
const labelOf = (name: string): string => eventTexts().events[name]?.label ?? name
/** Der Name eines Felds der Nutzlast; ohne Namen der technische. */
export const fieldLabel = (event: string, field: string): string =>
  eventTexts().events[event]?.fields?.[field] ?? eventTexts().fields[field] ?? field

/** Die Ereignisse zu einer Suche, nach Gruppen; ein gewähltes außerhalb des Katalogs steht am Ende. */
export function eventGroups(query: string, selected: string): EventGroup[] {
  const needle = query.trim().toLocaleLowerCase()
  const names = new Set<string>(selected ? [...coreEventNames, selected] : coreEventNames)
  const groups = new Map<string, { name: string; label: string }[]>(
    Object.values(eventTexts().groups).map((group) => [group, []])
  )
  for (const name of names) {
    const [group, label] = [groupOf(name), labelOf(name)]
    if (!`${group} ${label} ${name}`.toLocaleLowerCase().includes(needle)) continue
    groups.set(group, [...(groups.get(group) ?? []), { name, label }])
  }
  return [...groups].filter(([, events]) => events.length).map(([group, events]) => ({ group, events }))
}

const plain = (value: unknown): value is string => typeof value === 'string' && value !== '' && value.trim() === value

/** Ein Wert als Text eines Formularfelds. Was kein einfaches Wort ist, etwa ein Präfix, steht als JSON. */
function token(value: unknown): string {
  if (value === undefined) return ''
  return plain(value) ? value : JSON.stringify(value)
}

/** Die benannten Werte eines Felds: seine festen Wörter oder die des Projekts. */
function choicesOf(field: FilterField, project: ProjectChoices): readonly Choice[] {
  const names = eventTexts().values[field.name]
  if (field.words) return field.words.map((value) => ({ value, label: names?.[value] ?? value }))
  return (field.project && project[field.project]) ?? []
}

function valueLabel(value: unknown, choices: readonly Choice[]): string {
  if (value === '') return eventTexts().empty
  const { prefix } = asObject(value)
  if (typeof prefix === 'string') return eventTexts().prefix(prefix)
  return choices.find((choice) => choice.value === value)?.label ?? token(value)
}

/** Die Felder des Ereignisses, dazu jedes, das nur im Filter steht: Sonst ließe es sich nicht lösen. */
function fieldsOf(event: string, where: Where): FilterField[] {
  const fields = filterFields(event)
  const known = new Set(fields.map(({ name }) => name))
  return [...fields, ...Object.keys(where).flatMap((name) => (known.has(name) ? [] : [{ name }]))]
}

/** Labels bleiben ein Textfeld mit Vorschlägen: Das Projekt nennt nur die, die schon an einem Pull Request stehen. */
function isSelect(field: FilterField, value: unknown, choices: readonly Choice[]): boolean {
  if (value !== undefined && !plain(value)) return true
  return choices.length > 0 && field.project !== 'labels'
}

export function filterRows(event: string, where: Where, project: ProjectChoices): FilterRow[] {
  return fieldsOf(event, where).map((field) => {
    const value = where[field.name]
    const choices = choicesOf(field, project)
    const known = !!(field.words ?? field.project)
    const row = { name: field.name, label: fieldLabel(event, field.name), value: token(value), known }
    if (!isSelect(field, value, choices)) return { ...row, kind: 'text', options: choices }
    const missing = row.value !== '' && !choices.some((choice) => choice.value === row.value)
    const kept = missing ? [{ value: row.value, label: valueLabel(value, choices) }] : []
    return { ...row, kind: 'select', options: [...choices, ...kept] }
  })
}

/** Der Filter mit einem anderen Wert für `field`. Derselbe Wert lässt ihn, wie er ist; ohne Rest gibt es keinen. */
export function withFilter(where: Where, field: string, value: string): Where | undefined {
  if (value === token(where[field])) return where
  const { [field]: _old, ...rest } = where
  const next = value.trim() ? { ...where, [field]: value.trim() } : rest
  return Object.keys(next).length ? next : undefined
}

/** „Pull Request · Label „ready-for-dev“ gesetzt“: ein Ereignis mit seinem Filter in einer Zeile. */
export function describeEvent(event: string, where: Where, project: ProjectChoices): string {
  const sentences = eventTexts().events[event]?.chosen ?? {}
  let label = labelOf(event)
  const parts: string[] = []
  for (const field of fieldsOf(event, where)) {
    const value = where[field.name]
    if (value === undefined) continue
    const shown = valueLabel(value, choicesOf(field, project))
    const sentence = sentences[field.name]
    if (sentence && plain(value)) label = sentence(shown)
    else parts.push(field.words ? shown : `${fieldLabel(event, field.name)}: ${shown}`)
  }
  return [groupOf(event), label, ...parts].join(' · ')
}
