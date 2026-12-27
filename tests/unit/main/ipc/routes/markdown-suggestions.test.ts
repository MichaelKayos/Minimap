import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { search } from '@src/shared/contract/search'
import { createFileSearch } from '@src/main/explorer'
import { routeSearch } from '@src/main/ipc/routes/search'
import { ConnectionScope } from '@src/main/page/connection-scope'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

it('liefert Vorschläge nur aus der Umgebung ohne Verweise, ignorierte Dateien und fremde Inhalte', async () => {
  const files = memoryFiles({
    '.gitignore': 'intern/\n',
    'docs/a.md': '# Eins\n## Zwei',
    'docs/b.png': 'Kein Text für den Editor',
    'intern/privat.png': '',
    'build/out.js': ''
  })
  const read = vi.spyOn(files, 'readText')
  const list = files.list.bind(files)
  vi.spyOn(files, 'list').mockImplementation(async (...args) => {
    const entries = await list(...args)
    if (Array.isArray(entries)) entries.push({ name: 'extern.png', kind: 'link' })
    return entries
  })
  const scope = new ConnectionScope(vi.fn())
  const home = { path: absolutePath('/projekt'), name: 'Projekt' }
  const route = routeHarness<Page>((router) =>
    routeSearch(
      router,
      files,
      { environmentOf: (sender) => (sender.id === windowConnectionId(1) ? home : null) },
      () => scope,
      { error: vi.fn() },
      createFileSearch(),
      { startTextSearch: vi.fn(), stopTextSearch: vi.fn() }
    )
  )
  const result = await route.call(search.markdownSuggestions, undefined, fakePage(1))
  expect(result.documents).toEqual([{ path: 'docs/a.md', headings: ['Eins', 'Zwei'] }])
  expect(result.files).toContain('docs/b.png')
  expect(result.files).not.toContain('intern/privat.png')
  expect(result.files).not.toContain('build/out.js')
  expect(result.files.some((file) => file.endsWith('extern.png'))).toBe(false)
  expect(read.mock.calls.map((call) => call[1])).toEqual(['.gitignore', 'docs/a.md'])
  expect(await route.call(search.markdownSuggestions, undefined, fakePage(2))).toEqual({
    documents: [],
    files: [],
    truncated: true
  })
  scope.dispose()
})
