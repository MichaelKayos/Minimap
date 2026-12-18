/**
 * Der Katalog der Ereignisse für die Doku (erweiterungen/14), erzeugt aus der
 * Laufzeitbeschreibung: dem Manifest des Vertrags in JSON Schema (ADR 0014,
 * `./contract-manifest.ts`), nicht von Hand. Je Ereignis Name, Satz
 * (`description`), Felder der Nutzlast mit Art und die Arten von Verbindungen.
 * `tests/unit/main/ipc/event-catalog-doc.test.ts` vergleicht ihn mit
 * `docs/ereignisse.md`; `MINIMAP_EVENTS_DOC=write` schreibt ihn dort hinein.
 */
import type { JsonSchema } from '@valibot/to-json-schema'
import { coreEvents } from '../../src/shared/contract/events'
import { contractManifest } from '@src/shared/contract/manifest'

export const CATALOG_START = '<!-- Katalog: erzeugt aus dem Manifest, nicht von Hand ändern -->'
export const CATALOG_END = '<!-- Ende des Katalogs -->'

/** Die Art eines Felds, kurz: Marke, Auswahl oder fester Wert. */
function kindOf(field: JsonSchema | boolean | undefined): string {
  if (typeof field !== 'object') return '?'
  if (field.enum) return field.enum.map((value) => `\`${String(value)}\``).join(', ')
  if (field.const !== undefined) return `\`${String(field.const)}\``
  if (field.type === 'array') return `Liste: ${kindOf(field.items as JsonSchema)}`
  if (field.pattern) return `Kennung (\`${field.pattern}\`)`
  return 'Kennung'
}

function fieldsOf(payload: JsonSchema | boolean | undefined): string {
  if (typeof payload !== 'object') return ''
  const required = new Set(payload.required ?? [])
  return Object.entries(payload.properties ?? {})
    .map(([name, field]) => `\`${name}\`: ${kindOf(field)}${required.has(name) ? '' : ' (kann fehlen)'}`)
    .join('<br>')
}

/** Der Block zwischen den Markierungen, als Markdown-Tabelle. */
export function eventCatalog(): string {
  const manifest = contractManifest()
  const rows = coreEvents.map(({ name, clients }) => {
    const output = manifest[name]?.output
    const payload = output?.properties?.['payload']
    return `| \`${name}\` | ${output?.description ?? ''} | ${fieldsOf(payload)} | ${clients.join(', ')} |`
  })
  return [
    CATALOG_START,
    '',
    '| Ereignis | Was geschah | Nutzlast | Verbindungen |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
    CATALOG_END
  ].join('\n')
}
