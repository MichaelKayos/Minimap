/** Dateien durch die CLI ohne Fenster. Jedes Token kennt genau sein Projekt (dateien/93, 97). */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection } from '@src/main/ports/connection'
import { routeSearch } from '@src/main/ipc/routes/search'
import { absolutePath, entryPath } from '@src/shared/brands'
import { search } from '@src/shared/contract/search'
import { servicesOf } from '@tests/fakes/agent-board'
import { fileServicesOver } from '@tests/fakes/file-reading'
import { fileWindowGate } from '@tests/fakes/file-window-gate'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { started, useComposeFolder } from './compose-fakes'
import { project, serveFolders } from './serve-core.board.testutil'

useComposeFolder()

it('liest denselben relativen Pfad je Umgebung und öffnet dafür kein Fenster', async () => {
  const folders = [project(), project()]
  const path = 'stand.md'
  const { ask } = await serveFolders(folders, { level: 'see' })
  for (const [index, root] of folders.entries()) writeFileSync(join(root, path), '# Stand ' + index)
  for (const [index, root] of folders.entries()) {
    const call = (verb: string, input: object) => ask(root, ['files', verb, JSON.stringify(input)])
    expect(await call('read', { path })).toMatchObject({ ok: true, result: { kind: 'text', text: '# Stand ' + index } })
    expect(await call('existing-files', { paths: [path, 'fehlt.md'] })).toMatchObject({
      ok: true,
      result: [path, null]
    })
    expect(await call('show-preview', { path, slot: 'p1' })).toMatchObject({ ok: false, reason: 'no-window' })
  }
  expect(started.order).not.toContain('fenster.start')
})

it('liefert bei Sehen den Inhalt als Ergebnis und als Strom mit Änderungen', async () => {
  const folder = project()
  const text = readFileSync(join(process.cwd(), 'fixtures/markdown/section.md'), 'utf8')
  const path = 'station.md'
  const target = join(folder, path)
  writeFileSync(target, text)
  const { ask, follow } = await serveFolders([folder], { level: 'see' })
  const request = ['--path', path]
  const first = await ask(folder, ['files', 'read', ...request])
  expect(first).toMatchObject({ ok: true, result: { text } })
  const reading = follow(folder, ['files', 'watch', ...request])
  try {
    expect((await reading.next(1)).result['snapshot']).toEqual(first.result)
    writeFileSync(target, '# Fortsetzung')
    expect((await reading.next(2)).result['change']).toMatchObject({ text: '# Fortsetzung' })
  } finally {
    await reading.stop()
  }
  const list = follow(folder, ['files', 'watch-folder', JSON.stringify({ path: '' })])
  try {
    expect((await list.next(1)).result['snapshot']).toMatchObject({
      entries: expect.arrayContaining([expect.objectContaining({ name: path })])
    })
  } finally {
    await list.stop()
  }
  expect(await ask(folder, ['files', 'read', '--path', '../fremd.md'])).toMatchObject({
    ok: false,
    reason: 'outside-scope'
  })
  expect(
    await ask(folder, ['files', 'external-image', JSON.stringify({ address: 'https://example.org/a.png', once: true })])
  ).toMatchObject({ ok: false, reason: 'human-only' })
}, 20000)

it('liefert für dieselben Dokumente dieselben Links und Vorschläge über Fenster und CLI', async () => {
  const folder = project()
  const path = entryPath('station.md')
  writeFileSync(join(folder, path), readFileSync(join(process.cwd(), 'fixtures/markdown/section.md')))
  writeFileSync(join(folder, 'weg.md'), 'Siehe [Station](station.md)')
  const { ask } = await serveFolders([folder], { level: 'see' })
  const home = { path: absolutePath(folder), name: 'Projekt' }
  const scopes = createConnectionScopes(() => {})
  const services = servicesOf(fileServicesOver(environmentFiles), () => [home.path])
  onTestFinished(() => {
    scopes.dispose()
    services.dispose()
  })
  const route = routeHarness<WindowConnection>((router) =>
    routeSearch(router, {
      gate: fileWindowGate({ files: environmentFiles, services }),
      scopeOf: scopes.scopeOf,
      registry: { environmentOf: () => home }
    })
  )
  const page = fakePage(1)
  const links = await route.call(search.markdownLinks, path, page)
  expect(links.incoming[0]?.context).toContain('Station')
  expect((await ask(folder, ['files', 'markdown-links', '--path', path])).result).toEqual(links)
  const suggestions = await route.call(search.markdownSuggestions, undefined, page)
  expect((await ask(folder, ['files', 'markdown-suggestions'])).result).toEqual(suggestions)
})
