/**
 * Der Katalog der Ereignisse für die Doku (erweiterungen/14, architecture/126), erzeugt aus denselben Daten wie
 * `list_events` (`coreEventCatalog` in `src/shared/extension-tools/catalog.ts`: Manifest des Vertrags in JSON Schema,
 * ADR 0014, und das Beispiel aus der Definition), nicht von Hand. Je Erweiterung ein Abschnitt, der Kern zuerst, dann
 * die Kern-Erweiterungen in der Folge von `corePlugins`; je Ereignis Name, Satz, Felder der Nutzlast mit Art, ein
 * Beispiel und die Datei, in der es entsteht (`ORIGINS`, `./event-origins.ts`).
 * `tests/unit/main/ipc/event-catalog-doc.test.ts` vergleicht ihn mit `docs/ereignisse.md`;
 * `MINIMAP_EVENTS_DOC=write` schreibt ihn dort hinein.
 */
import type { JsonSchema } from '@valibot/to-json-schema'
import { coreEvents } from '@src/shared/contract/events'
import { coreEventCatalog, type EventDescription } from '@src/shared/extension-tools/catalog'
import { corePlugins } from '@src/shared/plugins'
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
function row({ name, description, payload, example }: EventDescription): string {
  const origin = ORIGINS[name as keyof typeof ORIGINS]?.[1]
  const clients = allClients.size > 1 ? `<br>Verbindungen: ${clientsOf.get(name) ?? ''}` : ''
  const where = origin ? `\`${origin}\`${clients}` : `?${clients}`
  return `| \`${name}\` | ${description} | ${fieldsOf(payload)} | \`${JSON.stringify(example)}\` | ${where} |`
}

function section(owner: string, events: readonly EventDescription[]): string[] {
  const title = owner === 'core' ? 'Kern (`core`)' : `\`${owner}\``
  const rows = events.filter(({ extension }) => extension === owner).map(row)
  if (rows.length === 0) return [`### ${title}`, '', 'Keine Ereignisse.', '']
  return [
    `### ${title}`,
    '',
    '| Ereignis | Was geschah | Nutzlast | Beispiel der Nutzlast | Herkunft |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    ''
  ]
}

/** Der Block zwischen den Markierungen: je Erweiterung ein Abschnitt mit einer Markdown-Tabelle. */
export function eventCatalog(): string {
  const events = coreEventCatalog()
  const clients =
    allClients.size === 1
      ? [`Jedes Ereignis geht an jede dieser Arten von Verbindungen: ${[...allClients][0]}.`, '']
      : []
  return [
    CATALOG_START,
    '',
    ...clients,
    ...['core', ...corePlugins.map(({ id }) => id)].flatMap((owner) => section(owner, events)),
    CATALOG_END
  ].join('\n')
}
