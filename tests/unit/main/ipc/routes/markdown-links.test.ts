import { it, expect, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { search } from '@src/shared/contract/search'
import { createMarkdownIndexes } from '@src/main/explorer'
import { routeSearch } from '@src/main/ipc/routes/search'
import { servicesOf } from '@tests/fakes/agent-board'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fileWindowGate } from '@tests/fakes/file-window-gate'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

it('liefert lokale Abschnitte, Code, Ordner und Rückverweise ohne externe Zugriffe', async () => {
  const files = memoryFiles({
    'docs/Plan.md': 'Vorwort\n\n## Start\nText\n## Weiter\nEnde',
    'src/a.ts': 'a\nb\nc\nd',
    'A.md': 'Siehe [Plan](docs/Plan.md#start)',
    'B.md': 'Dazu [[Plan#Start|Planung]]',
    'C.md': '[Extern](https://example.invalid/x)',
    '.minimap/reviews/notes/privat.md': '[[Plan]]'
  })
  const log = { error: vi.fn() }
  const scopes = createConnectionScopes(log.error)
  const home = { path: absolutePath('/projekt'), name: 'Projekt' }
  const services = servicesOf({ markdownIndex: { create: createMarkdownIndexes({ files }) } }, () => [home.path])
  const route = routeHarness<Page>((router) =>
    routeSearch(router, {
      gate: fileWindowGate({ files, services }),
      scopeOf: scopes.scopeOf,
      registry: { environmentOf: () => home }
    })
  )
  const sender = fakePage(1)
  const path = entryPath('docs/Plan.md')
  expect(await route.call(search.linkExcerpt, { path, heading: 'start' }, sender)).toEqual({
    kind: 'text',
    text: '## Start\nText'
  })
  expect(await route.call(search.linkExcerpt, { path: entryPath('src/a.ts'), line: 2, endLine: 3 }, sender)).toEqual({
    kind: 'text',
    text: 'b\nc'
  })
  expect(await route.call(search.linkExcerpt, { path: entryPath('src') }, sender)).toEqual({
    kind: 'folder',
    names: ['a.ts']
  })
  expect(await route.call(search.linkExcerpt, { path: entryPath('../weg') }, sender)).toEqual({ kind: 'missing' })
  const { incoming } = await route.call(search.markdownLinks, path, sender)
  expect(incoming.map((link) => link.source).sort()).toEqual(['A.md', 'B.md'])
  expect(incoming[0]?.context).toContain('Plan')
  const { outgoing } = await route.call(search.markdownLinks, entryPath('A.md'), sender)
  expect(outgoing[0]?.target).toBe('docs/Plan.md#start')
  scopes.dispose()
  services.dispose()
})
