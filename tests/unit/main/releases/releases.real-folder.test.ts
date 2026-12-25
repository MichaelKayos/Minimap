/** Release-Dateien in einem echten Ordner mit dem echten Wächter (releases/03): eine Änderung von außen kommt an. */
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { ReleaseFolder } from '@src/shared/releases/change'
import { chokidarFileWatcher } from '@src/main/adapters/chokidar/file-watcher'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createReleases } from '@src/main/releases'
import { fakePage, type FakePage } from '@tests/fakes/connection'

const settle = { timeout: 10_000 }
const scopes = createConnectionScopes(vi.fn())
let environment: AbsolutePath
let page: FakePage
let releases: ReturnType<typeof createReleases>

beforeEach(async () => {
  environment = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-releases-'))))
  page = fakePage(1)
  releases = createReleases({
    files: environmentFiles,
    watcher: chokidarFileWatcher(),
    scopeOf: scopes.scopeOf,
    log: { error: vi.fn() },
    rootOf: async () => '.scratch',
    onBoard: () => ({ dispose() {} })
  })
})

afterEach(async () => {
  scopes.endScopeOf(page)
  releases.dispose()
  await rm(environment, { recursive: true, force: true })
})

const last = (): ReleaseFolder | undefined => page.send.mock.lastCall?.[1] as ReleaseFolder | undefined
const names = (): string[] | undefined => last()?.files.map(({ fileName }) => fileName)

it('meldet einen Ordner, der erst entsteht, und jede Änderung von außen', async () => {
  releases.watch(environment, page)
  await vi.waitFor(() => expect(names()).toEqual([]), settle)

  const plan = join(environment, '.scratch', 'releases', 'plan')
  await mkdir(plan, { recursive: true })
  await writeFile(join(plan, '0.1.0.md'), '---\nversion: "0.1.0"\n---\n')
  await vi.waitFor(() => expect(names()).toEqual(['0.1.0.md']), settle)

  await writeFile(join(plan, '0.1.0.md'), '---\nversion: "0.1.0"\nname: "Neu"\n---\n')
  await vi.waitFor(() => expect(last()?.files[0]?.read).toMatchObject({ release: { name: 'Neu' } }), settle)
})

it('legt das erste Release in einem leeren Basisordner an und schreibt es mit CRLF und BOM zurück', async () => {
  const release = { version: '0.1.0', name: 'Erstes', plannedReleaseDate: null }
  expect(await releases.create(environment, release)).toEqual({ ok: true, fileName: '0.1.0.md' })
  expect(await releases.create(environment, release)).toEqual({ reason: 'exists' })

  const path = join(environment, '.scratch', 'releases', 'plan', '0.1.0.md')
  const crlf = `\uFEFF${(await readFile(path, 'utf8')).replace(/\n/g, '\r\n')}`
  await writeFile(path, crlf)
  releases.watch(environment, page)
  await vi.waitFor(() => expect(names()).toEqual(['0.1.0.md']), settle)
  const hash = last()?.files[0]?.hash ?? ''
  const change = { fileName: '0.1.0.md', hash, fields: { status: 'in-progress' } }
  expect(await releases.save(environment, [change])).toEqual({ ok: true })
  expect(await readFile(path, 'utf8')).toBe(crlf.replace('"planned"', '"in-progress"'))
})
