/**
 * Die eigenen Komponenten im Katalog „Komponenten“ (agent-driven-interactions/60; Q95, komponenten.md): je
 * Definition, die ein Agent hier gespeichert hat, die gewählte Version mit ihren Feldern (Art und Pflicht als Wort),
 * dem kopierbaren Aufruf von create_interaction und der Form der Antwort, die der Agent bekäme. Ohne Wahl gilt die
 * neueste Version; eine frühere bleibt wählbar. Rein, ohne DOM.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { ComponentDefinition, ComponentField } from '../../../shared/interactions/components/definition'

interface OwnComponent {
  id: string
  title: string
  definitions: readonly ComponentDefinition[]
}

interface FieldRow {
  id: string
  label: string
  kind: string
  need: string
}

interface ComponentView {
  id: string
  title: string
  origin: string
  versions: number[]
  version: number
  fields: FieldRow[]
  /** Die Argumente von create_interaction als JSON. */
  call: string
  /** Die Nutzlast des Ereignisses `answer` mit Beispielwerten je Feld. */
  answer: string
}

const json = (value: unknown): string => JSON.stringify(value, null, 2)

/** Ein Beispielwert je Feld: die erste Option, eine Zahl oder Text als Platzhalter. */
function sampleOf(field: ComponentField): unknown {
  if ('options' in field) return field.kind === 'choice' ? field.options[0]?.id : [field.options[0]?.id]
  return field.kind === 'number' ? 0 : '…'
}

/** Die Ansicht einer Komponente in der gewählten Version; eine unbekannte Wahl zeigt die neueste. */
export function componentView(
  component: OwnComponent,
  chosen: number | undefined,
  words: Pick<InteractionMessages, 'componentUse' | 'library'>
): ComponentView | undefined {
  const definition = component.definitions.find((each) => each.version === chosen) ?? component.definitions.at(-1)
  if (!definition) return undefined
  const { componentUse } = words
  return {
    id: component.id,
    title: definition.title,
    origin: words.library.origins.own,
    versions: component.definitions.map((each) => each.version),
    version: definition.version,
    fields: definition.fields.map((field) => ({
      id: field.id,
      label: field.label,
      kind: componentUse.kinds[field.kind],
      need: field.optional ? componentUse.optional : componentUse.required
    })),
    call: json({
      name: 'create_interaction',
      arguments: {
        requestKey: `${definition.id}-1`,
        content: {
          type: 'component',
          componentId: definition.id,
          version: definition.version,
          inputs: { subject: '…' }
        }
      }
    }),
    answer: json({
      componentId: definition.id,
      version: definition.version,
      values: Object.fromEntries(definition.fields.map((field) => [field.id, sampleOf(field)]))
    })
  }
}
