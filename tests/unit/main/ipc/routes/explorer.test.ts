/** Die Anfrage „Vorhandene Dateien“ für Dateipfade im Terminal (terminal/59), auf dem echten Router und echten Ordnern. */
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { absolutePath, type EntryPath } from '@src/shared/brands'
import { explorer } from '@src/shared/contract/explorer'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { routeExplorer } from '@src/main/ipc/routes/explorer'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fileWindowGate } from '@tests/fakes/file-window-gate'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

const sender = fakePage(1)
let root: string
let home: OpenEnvironment

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-route-explorer-')))
  const path = join(root, 'umgebung')
  await mkdir(join(path, 'src'), { recursive: true })
  await mkdir(join(path, 'docs'), { recursive: true })
  await writeFile(join(path, 'src', 'foo.ts'), 'x')
  await writeFile(join(path, 'docs', 'a.md'), '# A')
  home = { path: absolutePath(path), name: 'umgebung' }
})

afterAll(() => rm(root, { recursive: true, force: true }))

/** Die Route mit dem Node-Adapter; nur, was `existingFiles` braucht, ist echt. */
function explorerRoute(environment: OpenEnvironment | null = home) {
  const registry = { environmentOf: vi.fn(() => environment) }
  const gate = fileWindowGate({ files: environmentFiles, host: process.platform === 'win32' ? 'win32' : 'linux' })
  const parts = {
    files: environmentFiles,
    registry,
    gate,
    scopeOf: createConnectionScopes(vi.fn()).scopeOf
  } as unknown as Parameters<typeof routeExplorer>[1]
  return routeHarness<Page>((router) => routeExplorer(router, parts))
}

function existingFiles(environment: OpenEnvironment | null = home) {
  const route = explorerRoute(environment)
  return (entries: string[]) => route.call(explorer.existingFiles, entries as EntryPath[], sender)
}

describe('explorer.existingFiles', () => {
  it('gibt je vorhandener Datei der Umgebung ihren Eintrag', async () => {
    expect(await existingFiles()(['src/foo.ts', 'docs/a.md'])).toEqual(['src/foo.ts', 'docs/a.md'])
  })

  it('nimmt einen Ordner nicht als Datei', async () => {
    expect(await existingFiles()(['src', 'docs'])).toEqual([null, null])
  })

  it('nimmt einen fehlenden Eintrag nicht als Datei', async () => {
    expect(await existingFiles()(['src/weg.ts', 'src/foo.ts'])).toEqual([null, 'src/foo.ts'])
  })

  it('nimmt einen Eintrag außerhalb der Umgebung nicht als Datei, auch über ..', async () => {
    expect(await existingFiles()(['src/../../x.ts', '../anderswo/src/foo.ts'])).toEqual([null, null])
  })

  it('gibt einen Eintrag mit .., der drinnen bleibt, aufgelöst zurück', async () => {
    expect(await existingFiles()(['../umgebung/src/foo.ts', 'docs/../src/foo.ts'])).toEqual([
      'src/foo.ts',
      'src/foo.ts'
    ])
  })

  it('antwortet ohne Umgebung nur mit null statt mit einem Fehler', async () => {
    expect(await existingFiles(null)(['src/foo.ts'])).toEqual([null])
  })

  it('weist mehr Einträge zurück, als eine Zeile haben kann', async () => {
    await expect(existingFiles()(Array.from({ length: 65 }, () => 'src/foo.ts'))).rejects.toThrow()
  })
})

it('prüft Dateien, Ordner und Verweise über die Grenze vor dem Öffnen', async () => {
  const route = explorerRoute()
  const resolve = (path: string) => route.call(explorer.linkTarget, path as EntryPath, sender)
  await symlink(root, join(home.path, 'hinaus'), process.platform === 'win32' ? 'junction' : 'dir')
  expect(await resolve('docs')).toEqual({ kind: 'folder', path: 'docs' })
  expect(await resolve('docs/a.md')).toEqual({ kind: 'file', path: 'docs/a.md' })
  expect(await resolve('hinaus')).toBeNull()
  expect(await resolve('fehlt')).toBeNull()
})
