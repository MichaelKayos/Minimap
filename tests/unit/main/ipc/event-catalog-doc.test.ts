/**
 * Der Katalog der Ereignisse in `docs/ereignisse.md` entsteht aus dem Manifest
 * (erweiterungen/14, ADR 0014): Weicht er ab, scheitert der Test.
 * `MINIMAP_EVENTS_DOC=write npx vitest run --project node <diese Datei>` schreibt ihn neu.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { listEvents } from '@src/shared/contract/events/catalog'
import { EVENT_USES } from '@src/shared/agent-api/operations/look-up-events'
import { coreEvents } from '@src/shared/contract/events'
import { CATALOG_END, CATALOG_START, eventCatalog } from '@tests/support/event-catalog'
import { ORIGINS } from '@tests/support/event-origins'

const DOC = join(__dirname, '../../../../docs/ereignisse.md')

it('docs/ereignisse.md trägt den Katalog, wie das Manifest ihn beschreibt', () => {
  const text = readFileSync(DOC, 'utf8')
  const start = text.indexOf(CATALOG_START)
  const end = text.indexOf(CATALOG_END) + CATALOG_END.length
  const current = text.slice(start, end)
  if (process.env['MINIMAP_EVENTS_DOC'] === 'write' && current !== eventCatalog()) {
    writeFileSync(DOC, `${text.slice(0, start)}${eventCatalog()}${text.slice(end)}`)
    return
  }
  expect(start).toBeGreaterThan(0)
  expect(current).toBe(eventCatalog())
})

it('der Katalog folgt der Gliederung von events.list, mit Besitzer, Verwendung, Beispiel und Herkunft je Ereignis (agenten-zugriff/79)', () => {
  const catalog = eventCatalog()
  const { groups } = listEvents({ accepts: () => true, manifests: [], uses: EVENT_USES })
  const titles = [...catalog.matchAll(/^#{3,4} `(.+)`$/gm)].map(([, title]) => title)
  expect(titles).toEqual(groups.flatMap(({ group, areas }) => [group, ...areas.map(({ area }) => area)]))
  const listed = groups.flatMap(({ areas }) => areas.flatMap(({ events }) => events))
  const rows = catalog.split('\n').filter((line) => /^\| `[^`]+\.[^`]+` \|/.test(line))
  expect(rows.map((line) => line.split('`')[1])).toEqual(listed.map(({ name }) => name))
  for (const [index, { name, use }] of listed.entries()) {
    const entry = coreEvents.find((one) => one.name === name)!
    expect(rows[index], name).toContain(`\`${JSON.stringify(entry.example)}\``)
    const [extension, origin] = ORIGINS[entry.name]
    expect(rows[index], name).toContain(`\`${origin}\``)
    expect(rows[index], name).toContain(`| \`${extension}\` | ${use.map((one) => `\`${one}\``).join(', ')} |`)
  }
})
