/**
 * Der Katalog der Ereignisse für die Doku (erweiterungen/14, architecture/126), erzeugt aus denselben Daten wie
 * `list_events` (`coreEventCatalog` in `src/shared/extension-tools/catalog.ts`: Manifest des Vertrags in JSON Schema,
 * ADR 0014, und das Beispiel aus der Definition), nicht von Hand. Gliederung, Folge und Verwendung sind die von
 * `events.list` (`src/shared/contract/events/catalog.ts`, agenten-zugriff/79): Gruppe, Bereich, Name; je Ereignis Name,
 * Satz, Besitzer, Verwendung, Felder der Nutzlast mit Art, ein Beispiel und die Datei, in der es entsteht (`ORIGINS`,
 * `./event-origins.ts`).
 * `tests/unit/main/ipc/event-catalog-doc.test.ts` vergleicht ihn mit `docs/ereignisse.md`;
 * `MINIMAP_EVENTS_DOC=write` schreibt ihn dort hinein.
 */
import type { JsonSchema } from '@valibot/to-json-schema'
import { listEvents } from '@src/shared/contract/events/catalog'
import { EVENT_USES } from '@src/shared/agent-api/operations/look-up-events'
import { coreEvents } from '@src/shared/contract/events'
import { coreEventCatalog, type EventDescription } from '@src/shared/extension-tools/catalog'
import { ORIGINS } from './event-origins'

export const CATALOG_START = '<!-- Katalog: erzeugt aus dem Manifest, nicht von Hand ändern -->'
export const CATALOG_END = '<!-- Ende des Katalogs -->'

/** Die Art eines Felds, kurz: Marke, Auswahl oder fester Wert. */
function kindOf(field: JsonSchema | boolean | undefined): string {
  if (typeof field !== 'object') return '?'
  if (field.enum) return field.enum.map((value) => `\`${String(value)}\``).join(', ')
  if (field.const !== undefined) return `\`${String(field.const)}\``
  if (field.type === 'array') return `Liste: ${kindOf(field.items as JsonSchema)}`
  if (field.pattern) return `Kennung (\`${field.pattern}\`)`
  // Eine Variante (etwa der Halter): jede Form mit ihren Feldern, durch „oder“ getrennt.
  const options = field.oneOf ?? field.anyOf
  if (options) return options.map((option) => `{ ${fieldsOf(option).replaceAll('<br>', ', ')} }`).join(' oder ')
  return 'Kennung'
}

function fieldsOf(payload: JsonSchema | boolean | undefined): string {
  if (typeof payload !== 'object') return ''
  const required = new Set(payload.required ?? [])
  const fields = Object.entries(payload.properties ?? {})
  if (fields.length === 0) return '–'
  return fields
    .map(([name, field]) => `\`${name}\`: ${kindOf(field)}${required.has(name) ? '' : ' (kann fehlen)'}`)
    .join('<br>')
}

const clientsOf = new Map(coreEvents.map(({ name, clients }) => [name as string, clients.join(', ')]))
const allClients = new Set(clientsOf.values())

/** Eine Zeile je Ereignis; weichen die Verbindungen eines Ereignisses ab, stehen sie bei der Herkunft. */
function row({ name, extension, description, payload, example }: EventDescription, use: readonly string[]): string {
  const origin = ORIGINS[name as keyof typeof ORIGINS]?.[1]
  const clients = allClients.size > 1 ? `<br>Verbindungen: ${clientsOf.get(name) ?? ''}` : ''
  const where = origin ? `\`${origin}\`${clients}` : `?${clients}`
  const uses = use.map((one) => `\`${one}\``).join(', ') || '–'
  return `| \`${name}\` | ${description} | \`${extension}\` | ${uses} | ${fieldsOf(payload)} | \`${JSON.stringify(example)}\` | ${where} |`
}

const HEAD = [
  '| Ereignis | Was geschah | Gehört zu | Verwendung | Nutzlast | Beispiel der Nutzlast | Herkunft |',
  '| --- | --- | --- | --- | --- | --- | --- |'
]

/** Die Gliederung von `events.list`, ohne eigene Ereignisse der Nutzer-Erweiterungen: Die kennt erst die laufende App. */
function sections(): string[] {
  const described = new Map(coreEventCatalog().map((event) => [event.name, event]))
  const { groups } = listEvents({ accepts: () => true, manifests: [], uses: EVENT_USES })
  return groups.flatMap(({ group, areas }) => [
    `### \`${group}\``,
    '',
    ...areas.flatMap(({ area, events }) => [
      `#### \`${area}\``,
      '',
      ...HEAD,
      ...events.flatMap(({ name, use }) => {
        const event = described.get(name)
        return event ? [row(event, use)] : []
      }),
      ''
    ])
  ])
}

/** Der Block zwischen den Markierungen: je Gruppe ein Abschnitt, je Bereich eine Markdown-Tabelle. */
export function eventCatalog(): string {
  const clients =
    allClients.size === 1
      ? [`Jedes Ereignis geht an jede dieser Arten von Verbindungen: ${[...allClients][0]}.`, '']
      : []
  return [CATALOG_START, '', ...clients, ...sections(), CATALOG_END].join('\n')
}
