import { jsonEditor } from '@src/main/adapters/app-data/editor-profile'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { mkdir, mkdtemp, realpath, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { preview } from '@src/shared/contract/preview'
import { absolutePath } from '@src/shared/brands'
import { sha256OfText, sha1OfBytes } from '@src/main/adapters/node-hash'
import { APP_FILES } from '@src/main/ports/app-data'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { routePreview } from '@src/main/ipc/routes/preview'
import { createSettings } from '@src/main/settings'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakePage } from '@tests/fakes/connection'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeHarness } from '@tests/support/route-harness'

let home: string
const sender = fakePage(1)
const path = 'Plan.md'
beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'minimap-status-')))
})
afterEach(() => rm(home, { recursive: true, force: true }))

async function project(name: string) {
  const root = absolutePath(join(home, name))
  const folder = join(root, '.minimap', 'reviews', 'notes')
  await mkdir(folder, { recursive: true })
  const appData = createAppData((file) => join(home, 'local', file))
  const log = { error: vi.fn(), info: vi.fn() }
  const parts: Parameters<typeof routePreview>[1] = {
    files,
    editor: jsonEditor(appData),
    log,
    settings: createSettings({ store: jsonSettings(appData), broadcast: vi.fn(), log }),
    scopeOf: createConnectionScopes(log.error).scopeOf,
    host: 'win32',
    imageNetwork: async () => ({ reason: 'blocked' as const }),
    previews: { showPreview: vi.fn(), begin: vi.fn() },
    system: {
      dialog: {
        message: vi.fn(),
        chooseFolder: vi.fn(),
        chooseFile: vi.fn(),
        chooseSaveFile: vi.fn(),
        writeChosenFile: vi.fn(),
        fatal: vi.fn()
      },
      shell: { openUrl: vi.fn(), openPath: vi.fn(), openFolder: vi.fn(), reveal: vi.fn(), trash: vi.fn() }
    },
    registry: { environmentOf: () => ({ path: root, name }) }
  }
  const route = routeHarness<Page>((router) => routePreview(router, parts))
  const list = async () => {
    const result = await route.call(preview.reviewNotes, path, sender)
    if ('reason' in result) throw new Error(result.reason)
    return result.notes[0]!
  }
  const create = async () => {
    const result = await route.call(preview.saveReviewNote, { action: 'create', path, body: 'Warum?' }, sender)
    if ('reason' in result) throw new Error(result.reason)
    const file = join(folder, result.note.id + '.md')
    return { file, text: await readFile(file, 'utf8'), ...result }
  }
  const status = (item: { note: { id: string }; version: string }, value: 'open' | 'done') =>
    route.call(
      preview.saveReviewNote,
      { action: 'status', id: item.note.id, version: item.version, status: value },
      sender
    )
  return { folder, list, create, status, route, root }
}

it('behandelt fremdes done als Prüfauftrag, bestätigt exakt diese Fassung und überschreibt keine fremden Änderungen', async () => {
  const app = await project('projekt')
  const item = await app.create()
  const external = item.text.replace('status: open', 'status: done # extern')
  await writeFile(item.file, external)
  const pending = await app.list()
  expect(pending.note.status).toBe('review')
  expect(await app.status(item, 'done')).toEqual({ reason: 'changed' })
  expect(await readFile(item.file, 'utf8')).toBe(external)
  expect(await app.status(pending, 'done')).toMatchObject({ note: { status: 'done' }, version: pending.version })
  expect(await readFile(item.file, 'utf8')).toBe(external)
  expect((await (await project('projekt')).list()).note.status).toBe('done')
  const other = await project('anderer-checkout')
  await writeFile(join(other.folder, item.note.id + '.md'), external)
  expect((await other.list()).note.status).toBe('review')
  await writeFile(item.file, external.replace('Warum?', 'Neuer Inhalt'))
  expect((await app.list()).note.status).toBe('review')
  await writeFile(item.file, external.replace('done', 'review'))
  expect((await app.list()).note.status).toBe('review')
})

it('entzieht der alten Version beim erneuten Öffnen die Bestätigung', async () => {
  const app = await project('projekt')
  const item = await app.create()
  await app.status(item, 'done')
  const done = await app.list()
  expect(done.note.status).toBe('done')
  const confirmed = await readFile(item.file, 'utf8')
  expect(await app.status(item, 'open')).toEqual({ reason: 'changed' })
  expect((await app.list()).note.status).toBe('done')
  await app.status(done, 'open')
  expect((await app.list()).note.status).toBe('open')
  await writeFile(item.file, confirmed)
  expect((await app.list()).note.status).toBe('review')
})

it('zeigt bei nicht verfügbarem lokalem Nachweis nur die Prüfung und schützt beide Dateien', async () => {
  const app = await project('projekt')
  const item = await app.create()
  await app.status(item, 'done')
  const text = await readFile(item.file, 'utf8')
  const local = join(home, 'local', APP_FILES.reviewCompletions)
  const newer = JSON.stringify({ version: 999 })
  await writeFile(local, newer)
  const pending = await app.list()
  expect(pending.note.status).toBe('review')
  expect(await app.status(pending, 'done')).toEqual({ reason: 'failed' })
  expect(await readFile(item.file, 'utf8')).toBe(text)
  expect(await readFile(local, 'utf8')).toBe(newer)
})

it('prüft vor dem Senden die LF-Fassung, den lokalen Entwurf und seine Dateibasis', async () => {
  const { route, root } = await project('projekt')
  const file = join(root, path)
  const disk = 'Plan\r\n'
  await writeFile(file, disk)
  const current = (text: string) => route.call(preview.reviewCurrent, { path, version: sha256OfText(text) }, sender)
  const restore = () => route.call(preview.reviewSource, { path, version: sha256OfText('Entwurf') }, sender)
  expect(await current('Plan\n')).toBe(true)
  expect(await current('Entwurf')).toBe(false)
  await route.call(
    preview.writeMarkdownDraft,
    { path, expected: null, draft: { text: 'Entwurf', baseHash: sha1OfBytes(Buffer.from(disk)) } },
    sender
  )
  expect(await current('Entwurf')).toBe(true)
  expect(await restore()).toBe('Entwurf')
  expect(await current('Plan\n')).toBe(false)
  await writeFile(file, 'Anderer Inhalt')
  expect(await current('Entwurf')).toBe(false)
  expect(await restore()).toBeNull()
})
