/**
 * Ordnern und Dateien folgen im Kern ohne Fenster (dateien/95): Schließt die Umgebung, bleibt kein Wächter und kein
 * Zeitgeber von ihr; die andere läuft weiter.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { expect, it, vi } from 'vitest'
import type * as EnvironmentModule from '@src/main/environment'
import type { EnvironmentServices } from '@src/main/ports/environment-services'
import { absolutePath, entryPath } from '@src/shared/brands'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { started, useComposeFolder } from './compose-fakes'
import { project, serveFolders } from './serve-core.board.testutil'

const built = vi.hoisted((): { services?: EnvironmentServices } => ({}))
vi.mock('@src/main/environment', async (original) => {
  const real = await original<typeof EnvironmentModule>()
  const createEnvironmentServices: typeof real.createEnvironmentServices = (given) => {
    const services = real.createEnvironmentServices(given)
    built.services = services as unknown as EnvironmentServices
    return services
  }
  return { ...real, createEnvironmentServices }
})

useComposeFolder()

/** Ein Abonnent ohne Fenster, der einem Ordner und einer Datei dieses Projekts folgt. */
function follower(folder: string) {
  if (!built.services) throw new Error('Der Zusammenbau hat keinen Auflöser gebaut.')
  const { signal } = new AbortController()
  const target = { caller: { kind: 'external' }, environment: absolutePath(folder) } as const
  const service = built.services.until(signal, 'fileWatching', target)
  if ('reason' in service) throw new Error(service.reason)
  const heard = { listing: vi.fn(), file: vi.fn() }
  service.folder(entryPath('docs'), heard.listing)
  service.file(entryPath('docs/a.md'), heard.file)
  return heard
}

it('mit der Umgebung enden ihre Wächter und Beobachtungen, ohne ein Fenster', async () => {
  const [own, other] = [project(), project()]
  for (const folder of [own, other]) {
    mkdirSync(join(folder, 'docs'))
    writeFileSync(join(folder, 'docs/a.md'), '# A')
  }
  const watcher = fakeFileWatcher()
  const { ask } = await serveFolders([own, other], { over: { watcher } })
  // Der erste Aufruf mit seinem Token öffnet den Ordner.
  for (const folder of [own, other]) expect(await ask(folder, ['core', 'status'])).toMatchObject({ ok: true })
  const [here, there] = [follower(own), follower(other)]
  await vi.waitFor(() => {
    for (const { listing, file } of [here, there]) {
      expect(listing).toHaveBeenCalledWith({ folder: 'docs', entries: [expect.objectContaining({ name: 'a.md' })] })
      expect(file).toHaveBeenCalledWith(expect.objectContaining({ kind: 'text', text: '# A' }))
    }
  })
  const openIn = (folder: string) =>
    watcher.watches.filter(({ root, closed }) => !closed && (root === folder || root.startsWith(folder + sep)))
  expect(openIn(own).map(({ root }) => root)).toContain(join(own, 'docs'))

  rmSync(own, { recursive: true })
  await ask(own, ['core', 'status'])
  expect(openIn(own)).toEqual([])
  const calls = [here.listing.mock.calls.length, here.file.mock.calls.length]
  // Länger als ein Blick auf die Datei.
  await new Promise((resolve) => setTimeout(resolve, 1_200))
  expect([here.listing.mock.calls.length, here.file.mock.calls.length]).toEqual(calls)

  expect(openIn(other).map(({ root }) => root)).toContain(join(other, 'docs'))
  writeFileSync(join(other, 'docs/a.md'), '# Geändert')
  await vi.waitFor(() => expect(there.file).toHaveBeenLastCalledWith(expect.objectContaining({ text: '# Geändert' })), {
    timeout: 5_000
  })
  expect(started.order).not.toContain('fenster.start')
}, 30_000)

it('ohne Fenster beendet das Schließen auch Suchen und Index und sperrt alte Zugriffe', async () => {
  const folder = project()
  writeFileSync(join(folder, 'hier.md'), '# Hier')
  const signals: AbortSignal[] = []
  const { ask } = await serveFolders([folder], {
    over: {
      textSearch: {
        search: ({ signal }) =>
          new Promise((resolve) => {
            signals.push(signal)
            signal.addEventListener('abort', () => resolve({ complete: false }), { once: true })
          })
      }
    }
  })
  expect(await ask(folder, ['core', 'status'])).toMatchObject({ ok: true })
  if (!built.services) throw new Error('Der Zusammenbau hat keinen Auflöser gebaut.')
  const { signal } = new AbortController()
  const target = { caller: { kind: 'external' }, environment: absolutePath(folder) } as const
  const files = built.services.until(signal, 'fileSearch', target)
  const texts = built.services.until(signal, 'textSearch', target)
  const index = built.services.until(signal, 'markdownIndex', target)
  if ('reason' in files || 'reason' in texts || 'reason' in index) throw new Error('Die Suche fehlt.')
  const listed = vi.fn()
  const received = vi.fn()
  files.start({}, 1, listed)
  texts.start({}, { searchId: 1, query: 'Hier' }, received)
  expect((await index.suggestions()).documents).toContainEqual({ path: 'hier.md', headings: ['Hier'] })
  await vi.waitFor(() => {
    expect(signals[0]?.aborted).toBe(false)
    expect(listed).toHaveBeenCalledWith(expect.objectContaining({ done: true }))
  })
  rmSync(folder, { recursive: true })
  await ask(folder, ['core', 'status'])
  expect(signals[0]?.aborted).toBe(true)
  listed.mockClear()
  files.start({}, 2, listed)
  texts.start({}, { searchId: 2, query: 'Hier' }, received)
  expect((await index.suggestions()).documents).toEqual([])
  expect(signals).toHaveLength(1)
  expect(received).not.toHaveBeenCalled()
  expect(listed).not.toHaveBeenCalled()
  expect(started.order).not.toContain('fenster.start')
}, 30_000)
