/**
 * Der Katalog der Ereignisse in `docs/ereignisse.md` entsteht aus dem Manifest
 * (erweiterungen/14, ADR 0014): Weicht er ab, scheitert der Test.
 * `MINIMAP_EVENTS_DOC=write npx vitest run --project node <diese Datei>` schreibt ihn neu.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { CATALOG_END, CATALOG_START, eventCatalog } from '@tests/support/event-catalog'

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
