import { fileDigest } from '@src/main/adapters/node-files/import-digest'
import { locked } from '@src/main/adapters/node-files/write'
import { pathPlatform } from '@src/main/adapters/platform'
import { openJournal } from '@src/main/adapters/sqlite/import-journal'
import { mkdtemp, rm, writeFile, readFile, mkdir, stat, realpath, utimes, chmod } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { defaultImportOptions, type ImportRun } from '@src/shared/outside-import'
import { createImportStore } from '@src/main/adapters/sqlite/import-store'
import { outsideStamp } from '@src/main/adapters/node-files/outside-paths'
import type { ImportStore } from '@src/main/ports/import-store'

let root: string, env: AbsolutePath, source: string, target: string, store: ImportStore
const signal = new AbortController().signal
beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'imports-')))
  env = absolutePath(join(root, 'ziel'))
  source = join(root, 'quelle')
  target = join(env, 'datei')
  await mkdir(env)
  await writeFile(source, 'neu')
  store = createImportStore(join(root, 'profil'))
})
afterEach(async () => {
  store.dispose()
  await rm(root, { recursive: true, force: true })
})

async function plan(): Promise<ImportRun> {
  return {
    id: 'r',
    started: 1,
    sources: [source],
    options: defaultImportOptions(),
    status: 'running',
    items: [
      {
        source,
        target: 'datei',
        size: 3,
        sourceStamp: outsideStamp(await stat(source)),
        targetStamp: await stat(target).then(outsideStamp, () => ''),
        directory: false,
        sensitive: false,
        conflict: 'none',
        git: 'unknown',
        status: 'pending'
      }
    ]
  }
}

it('kopiert eine neue Datei und merkt sich ihren Stand', async () => {
  expect(await store.execute(env, await plan(), signal)).toEqual({ value: true })
  expect(await readFile(target, 'utf8')).toBe('neu')
  expect(await store.state(env)).toMatchObject({
    value: { runs: [{ status: 'complete', items: [{ status: 'copied', written: outsideStamp(await stat(target)) }] }] }
  })
})

it('erkennt eine verspätete Änderung und überspringt fremde Inhalte', async () => {
  const run = await plan()
  await writeFile(target, 'fremd')
  await store.execute(env, run, signal)
  expect(await store.state(env)).toMatchObject({
    value: { runs: [{ status: 'partial', items: [{ reason: 'changed' }] }] }
  })
  expect(await readFile(target, 'utf8')).toBe('fremd')
})

it('wartet bei knappem Sicherungsbudget und schützt den alten Inhalt', async () => {
  await writeFile(target, 'alt')
  await store.setBudget(env, 1)
  expect(await store.execute(env, await plan(), signal)).toEqual({ reason: 'budget' })
  expect(await readFile(target, 'utf8')).toBe('alt')
})
it('nimmt nur unveränderte Zugänge zurück und wiederholt den Schritt ohne Wirkung', async () => {
  await store.execute(env, await plan(), signal)
  expect(await store.undo(env, 'r')).toEqual({ value: true })
  await expect(stat(target)).rejects.toMatchObject({ code: 'ENOENT' })
  await writeFile(target, 'später')
  await store.undo(env, 'r')
  expect(await readFile(target, 'utf8')).toBe('später')
})

it('lässt nachträgliche Bearbeitung im Projekt bestehen', async () => {
  await store.execute(env, await plan(), signal)
  await writeFile(target, 'später')
  expect(await store.undo(env, 'r')).toEqual({ reason: 'changed' })
  expect(await readFile(target, 'utf8')).toBe('später')
})

it('setzt nach Abbruch und Neustart fort und stellt die Sicherung wieder her', async () => {
  await writeFile(target, 'alt')
  expect(await store.execute(env, await plan(), AbortSignal.abort())).toEqual({ reason: 'cancelled' })
  store.dispose()
  store = createImportStore(join(root, 'profil'))
  expect(await store.resume(env, 'r', signal)).toEqual({ value: true })
  expect(await readFile(target, 'utf8')).toBe('neu')
  expect(await store.undo(env, 'r')).toEqual({ value: true })
  expect(await readFile(target, 'utf8')).toBe('alt')
})

it.each([false, true])('erkennt den Dateiersatz nach Absturz, Austausch erfolgt %s', async (exchanged) => {
  const run = await plan()
  const item = run.items[0]!
  item.status = 'copying'
  if (exchanged) {
    await writeFile(target, 'neu')
    item.written = outsideStamp(await stat(target))
    await rm(source)
  }
  const db = openJournal(join(root, 'profil'))
  db.insert(env, run)
  db.close()
  expect(await store.state(env)).toMatchObject({
    value: { runs: [{ status: 'interrupted', items: [{ status: exchanged ? 'copied' : 'pending' }] }] }
  })
  expect(await store.resume(env, 'r', signal)).toEqual({ value: true })
  expect(await store.state(env)).toMatchObject({
    value: { runs: [{ status: 'complete', items: [{ status: 'copied' }] }] }
  })
  expect(await readFile(target, 'utf8')).toBe('neu')
})
it('ignoriert gesperrte und abgewählte Einträge auch bei der Platzprüfung und beim Fortsetzen', async () => {
  await writeFile(target, 'alt')
  const run = await plan()
  const item = run.items[0]!
  item.status = 'failed'
  item.conflict = 'blocked'
  run.items.push({ ...item, status: 'skipped', conflict: 'exists' })
  await store.setBudget(env, 1)
  expect(await store.execute(env, run, signal)).toEqual({ value: true })
  expect(await store.resume(env, 'r', signal)).toEqual({ value: true })
  expect(await readFile(target, 'utf8')).toBe('alt')
})

it('zeigt abgelaufene Sicherungen nicht mehr an', async () => {
  await writeFile(target, 'alt')
  await store.execute(env, await plan(), signal)
  const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 8 * 86400000)
  try {
    const result = await store.state(env)
    if ('reason' in result) throw Error(result.reason)
    expect(result.value.runs[0]?.items[0]?.backup).toBeUndefined()
    expect(await store.undo(env, 'r')).toEqual({ reason: 'expired' })
    expect(await readFile(target, 'utf8')).toBe('neu')
  } finally {
    now.mockRestore()
  }
})

it('reserviert das Sicherungsbudget gemeinsam für alle offenen Umgebungen', async () => {
  const other = absolutePath(join(root, 'anderes-ziel'))
  await mkdir(other)
  const otherTarget = join(other, 'datei')
  await writeFile(otherTarget, 'alt')
  await writeFile(target, 'alt')
  await store.setBudget(env, 5)
  const first = await plan()
  const second = await plan()
  second.items[0]!.targetStamp = outsideStamp(await stat(otherTarget))
  const running = store.execute(env, first, signal)
  expect(store.progress(env, first.id)).toMatchObject({ pending: 1, files: 1 })
  expect(store.progress(other, first.id)).toBeNull()
  expect(await store.execute(other, second, signal)).toEqual({ reason: 'busy' })
  expect(await store.setBudget(other, 7)).toEqual({ reason: 'busy' })
  expect(await running).toEqual({ value: true })
  expect(store.progress(env, first.id)).toBeNull()
  expect(await store.execute(other, second, signal)).toEqual({ reason: 'budget' })
  expect(await readFile(otherTarget, 'utf8')).toBe('alt')
})

it('schließt beim Beenden erst nach der letzten Bestätigung des Abbruchs', async () => {
  const abort = new AbortController()
  const running = store.execute(env, await plan(), abort.signal)
  abort.abort()
  store.dispose()
  expect(await store.state(env)).toEqual({ reason: 'storage' })
  expect(await running).toEqual({ reason: 'cancelled' })
  store = createImportStore(join(root, 'profil'))
  expect(await store.state(env)).toMatchObject({ value: { runs: [{ status: 'interrupted', reason: 'cancelled' }] } })
})
it('überschreibt keine gleich große Änderung mit zurückgesetzter Zeit', async () => {
  const when = new Date('2025-01-01')
  await writeFile(target, 'alt')
  await utimes(target, when, when)
  const run = await plan()
  run.items[0]!.targetDigest = await fileDigest(target)
  await writeFile(target, 'abc')
  await utimes(target, when, when)
  expect(outsideStamp(await stat(target))).toBe(run.items[0]!.targetStamp)
  await store.execute(env, run, signal)
  expect(await readFile(target, 'utf8')).toBe('abc')
})

it('erkennt beim Rückgängigmachen gleich große Änderungen trotz passender Metadaten', async () => {
  const run = await plan()
  await store.execute(env, run, signal)
  await writeFile(target, 'abc')
  const db = openJournal(join(root, 'profil'))
  db.item(env, run.id, 0, { ...run.items[0]!, written: outsideStamp(await stat(target)) })
  db.close()
  expect(await store.undo(env, run.id)).toEqual({ reason: 'changed' })
  expect(await readFile(target, 'utf8')).toBe('abc')
})

it('wartet bei Rücknahme auf die Schreibsperre des Editors und prüft das Ziel erneut', async () => {
  await store.execute(env, await plan(), signal)
  let pending
  await locked(target, async () => {
    pending = store.undo(env, 'r')
    await new Promise((resolve) => setTimeout(resolve, 80))
    await writeFile(target, 'bearbeitet')
  })
  expect(await pending).toEqual({ reason: 'changed' })
  expect(await readFile(target, 'utf8')).toBe('bearbeitet')
})

it('bewahrt Ausführungsrechte beim Ersetzen und Wiederherstellen', async () => {
  await writeFile(target, 'alt')
  if (pathPlatform !== 'win32') await chmod(target, 0o751)
  const expected = (await stat(target)).mode & 0o777
  await store.execute(env, await plan(), signal)
  expect((await stat(target)).mode & 0o777).toBe(expected)
  await store.undo(env, 'r')
  expect((await stat(target)).mode & 0o777).toBe(expected)
})
