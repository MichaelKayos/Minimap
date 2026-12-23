import { mkdir, mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeStudioNotes } from '@src/main/ipc/plugins/design-studio/studio-notes'
import { countsForNotes, NOTES_COLLECT_MS } from '@src/main/studio/notes-watch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { studioNotes } from '@src/shared/contract/studio-notes'
import type { NotesSnapshot } from '@src/shared/studio/note'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const id = 'an-01m9k00000000000aa'
const input = {
  id,
  prototype: 'pr-01m9fh5nt0garhjtdh',
  route: '/kunden',
  viewport: { width: 1440, height: 900 },
  targets: [{ role: 'button', name: '+ Neu', testId: 'create-customer' }],
  comment: 'Beschriftung ausschreiben.'
}

describe('Route der Rückmeldungen', () => {
  let directory: string
  let env: AbsolutePath
  const page = fakePage(1)

  const captures = { linkCapture: vi.fn(async () => undefined), removeNoteCaptures: vi.fn(async () => undefined) }

  function setUp() {
    const scopes = createConnectionScopes(vi.fn())
    return routeHarness<Page>((router) =>
      routeStudioNotes(router, {
        files: environmentFiles,
        watcher: fakeFileWatcher(),
        registry: { environmentOf: () => ({ path: env }) as never },
        scopeOf: scopes.scopeOf,
        log: { error: vi.fn() },
        now: () => new Date('2026-12-12T09:00:00Z'),
        wait: async () => undefined,
        captures
      })
    )
  }

  const snapshots = (): NotesSnapshot[] =>
    page.send.mock.calls
      .filter(([channel]) => channel === studioNotes.snapshot.channel)
      .map(([, value]) => value as NotesSnapshot)

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-notes-route-')))
    env = absolutePath(join(directory, 'projekt'))
    await mkdir(env)
    page.send.mockClear()
    captures.linkCapture.mockClear()
    captures.removeNoteCaptures.mockClear()
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('legt an, meldet den Stand und ändert nur gegen den gelesenen Stand', async () => {
    const route = setUp()
    await route.call(studioNotes.show, undefined, page)
    const created = await route.call(studioNotes.create, input, page)
    expect(created).toMatchObject({ ok: true, revision: 1 })
    expect(await route.call(studioNotes.create, input, page)).toEqual({ reason: 'exists' })
    expect(snapshots().at(-1)?.notes).toMatchObject([{ id, kind: 'editable', review: 'open', revision: 1 }])
    const version = 'version' in created ? created.version : ''
    const changed = await route.call(studioNotes.change, { id, version, review: 'in-review' }, page)
    expect(changed).toMatchObject({ ok: true, revision: 2 })
    expect(await route.call(studioNotes.change, { id, version, comment: 'alt' }, page)).toMatchObject({
      reason: 'changed',
      current: { revision: 2, comment: 'Beschriftung ausschreiben.' }
    })
    const file = await readFile(join(env, '.minimap/studio/notes', `${id}.md`), 'utf8')
    expect(file).toContain('created_at: 2026-12-12T09:00:00.000Z')
    expect(file).toContain('review: in-review')
  })

  it('ohne Umgebung schreibt es nichts', async () => {
    const scopes = createConnectionScopes(vi.fn())
    const route = routeHarness<Page>((router) =>
      routeStudioNotes(router, {
        files: environmentFiles,
        watcher: fakeFileWatcher(),
        registry: { environmentOf: () => null },
        scopeOf: scopes.scopeOf,
        log: { error: vi.fn() }
      })
    )
    expect(await route.call(studioNotes.create, input, page)).toEqual({ reason: 'no-environment' })
  })

  it('ordnet die Aufnahme nur in den App-Daten zu, nie in der Datei, und löscht sie mit der Rückmeldung', async () => {
    const route = setUp()
    const captureId = 'cp-01m9k00000000000aa'
    const created = await route.call(studioNotes.create, { ...input, captureId }, page)
    expect(captures.linkCapture).toHaveBeenCalledWith(env, captureId, id)
    const file = await readFile(join(env, '.minimap/studio/notes', `${id}.md`), 'utf8')
    expect(file).not.toContain(captureId)
    await route.call(studioNotes.create, { ...input, captureId }, page)
    expect(captures.linkCapture).toHaveBeenCalledTimes(1)
    const version = 'version' in created ? created.version : ''
    expect(await route.call(studioNotes.remove, { id, version: 'alt' }, page)).toMatchObject({ reason: 'changed' })
    expect(captures.removeNoteCaptures).not.toHaveBeenCalled()
    expect(await route.call(studioNotes.remove, { id, version }, page)).toMatchObject({ ok: true })
    expect(captures.removeNoteCaptures).toHaveBeenCalledWith(env, id)
  })
})

describe('Wächter der Rückmeldungen', () => {
  const folder = join('C:', 'p', '.minimap', 'studio', 'notes')

  it('sammelt etwa 200 ms und zählt nur Rückmeldungen nach dem ID-Muster', () => {
    expect(NOTES_COLLECT_MS).toBe(200)
    expect(countsForNotes(folder, folder)).toBe(true)
    expect(countsForNotes(folder, join(folder, `${id}.md`))).toBe(true)
    expect(countsForNotes(folder, join(folder, `.${id}.md.minimap-3fa2.tmp`))).toBe(false)
    expect(countsForNotes(folder, join(folder, `${id}.md~`))).toBe(false)
    expect(countsForNotes(folder, join(folder, `${id}.md.tmp~`))).toBe(false)
    expect(countsForNotes(folder, join(folder, 'notizen.md'))).toBe(false)
  })
})
