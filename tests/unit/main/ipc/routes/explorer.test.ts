/** Die Anfrage „Dateien vorhanden?“ für Dateipfade im Terminal (terminal/55), auf dem echten Router. */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, type EntryPath } from '@src/shared/brands'
import { explorer } from '@src/shared/contract/explorer'
import { routeExplorer } from '@src/main/ipc/routes/explorer'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import type { Page } from '@src/main/ports/page'
import { routeHarness } from '@tests/support/route-harness'
import { memoryFiles } from '@tests/fakes/memory-files'

const home: OpenEnvironment = { path: absolutePath('/umgebung'), name: 'umgebung' }
const sender = { id: 1 } as Page

/** Die Route mit Dateien im Speicher; nur, was `filesExist` braucht, ist echt. */
function filesExist(environment: OpenEnvironment | null = home) {
  const files = memoryFiles({ 'src/foo.ts': 'x', 'docs/a.md': '# A' })
  const registry = { environmentOf: vi.fn(() => environment) }
  const parts = { files, registry } as unknown as Parameters<typeof routeExplorer>[1]
  const route = routeHarness<Page>((router) => routeExplorer(router, parts))
  return (entries: string[]) => route.call(explorer.filesExist, entries as EntryPath[], sender)
}

describe('explorer.filesExist', () => {
  it('sagt je Eintrag, ob er eine vorhandene Datei der Umgebung ist', async () => {
    expect(await filesExist()(['src/foo.ts', 'docs/a.md'])).toEqual([true, true])
  })

  it('nimmt einen Ordner nicht als Datei', async () => {
    expect(await filesExist()(['src', 'docs'])).toEqual([false, false])
  })

  it('nimmt einen fehlenden Eintrag nicht als Datei', async () => {
    expect(await filesExist()(['src/weg.ts', 'src/foo.ts'])).toEqual([false, true])
  })

  it('nimmt einen Eintrag außerhalb der Umgebung nicht als Datei, auch über ..', async () => {
    expect(await filesExist()(['../umgebung/src/foo.ts', '/umgebung/src/foo.ts', 'src/../../x.ts'])).toEqual([
      false,
      false,
      false
    ])
  })

  it('antwortet ohne Umgebung nur mit false statt mit einem Fehler', async () => {
    expect(await filesExist(null)(['src/foo.ts'])).toEqual([false])
  })

  it('weist mehr Einträge zurück, als eine Zeile haben kann', async () => {
    await expect(filesExist()(Array.from({ length: 65 }, () => 'src/foo.ts'))).rejects.toThrow()
  })
})
