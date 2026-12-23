// Entwürfe der Veröffentlichung (agent-driven-interactions/12, Q62, Q63): Das Paket wird einmal eingefroren, genau
// diese Bytes werden geprüft und erst nach dem Wechsel der Fassung gebunden. Inline-HTML geht denselben Weg; Reste
// eines Absturzes räumt der Start weg.
import { link, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '@tests/file-symlink'
import { interactionPackages } from '@src/main/adapters/node-files/interaction-packages'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'

const index = childEntry(ROOT_ENTRY, 'index.html')!
const PAGE = '<!doctype html><h1>Frage</h1><script>minimap.select("f", ["a"])</script>'
let base = ''
let workdir = ''
let appData = ''

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-entwuerfe-')))
  workdir = join(base, 'projekt')
  appData = join(base, 'app-daten')
  await mkdir(join(workdir, 'fragen'), { recursive: true })
  await writeFile(join(workdir, 'fragen', 'index.html'), PAGE)
  await writeFile(join(base, 'geheim.html'), 'geheim')
})
afterEach(() => rm(base, { recursive: true, force: true }))

function ok<T extends object>(value: T): Exclude<T, { reason: string }> {
  if ('reason' in value) throw new Error(`abgewiesen: ${String(value.reason)}`)
  return value as Exclude<T, { reason: string }>
}

describe('interactionPackages: Entwürfe', () => {
  it('liefert für Inline-HTML und ein Paket mit derselben Seite denselben Stand', async () => {
    const packages = interactionPackages(appData)
    const fromPackage = ok(await packages.stage({ workdir, entry: index, packagePath: 'fragen' }))
    const inline = ok(await packages.stage({ workdir, entry: index, inline: PAGE }))
    expect(inline.digest).toBe(fromPackage.digest)
    expect([...inline.files]).toEqual([...fromPackage.files])
    const a = ok(await packages.bind(fromPackage.id, { interactionId: 'i-paket', version: 1 }))
    const b = ok(await packages.bind(inline.id, { interactionId: 'i-inline', version: 1 }))
    expect(await readFile(join(a.root, 'index.html'), 'utf8')).toBe(await readFile(join(b.root, 'index.html'), 'utf8'))
    // Das Öffnen ohne Entwurf (`snapshot`) kommt bei Inline-HTML zum selben Stand.
    const lazy = ok(
      await packages.snapshot({ interactionId: 'i-spaet', version: 1, workdir, entry: index, inline: PAGE })
    )
    expect(lazy.digest).toBe(a.digest)
  })

  it('nennt Verweise, harte Links und nicht ausgelieferte Namen als ausgelassen', async () => {
    await link(join(base, 'geheim.html'), join(workdir, 'fragen', 'hart.html'))
    await symlink(base, join(workdir, 'fragen', 'ordner'), 'junction')
    const symlinked = await tryFileSymlink(join(base, 'geheim.html'), join(workdir, 'fragen', 'weich.html'))
    await writeFile(join(workdir, 'fragen', 'notizen.unbekannt'), 'x')
    const draft = ok(await interactionPackages(appData).stage({ workdir, entry: index, packagePath: 'fragen' }))
    expect([...draft.files.keys()]).toEqual(['index.html'])
    const skipped = draft.skipped.toSorted((a, b) => a.path.localeCompare(b.path))
    expect(skipped).toEqual([
      { path: 'hart.html', cause: 'link' },
      { path: 'notizen.unbekannt', cause: 'name' },
      { path: 'ordner', cause: 'link' },
      ...(symlinked ? [{ path: 'weich.html', cause: 'link' }] : [])
    ])
  })

  // Review B6: Eine Kopie des Studios liegt im Punktordner `.minimap/studio/imports/<Prototyp>/`; der Entwurf nimmt
  // sie mit Skript und Stil wie jedes andere Paket.
  it('nimmt eine Studio-Kopie im Punktordner mit allen Dateien', async () => {
    const folder = join(workdir, '.minimap', 'studio', 'imports', 'pr-x')
    await mkdir(folder, { recursive: true })
    await writeFile(
      join(folder, 'index.html'),
      '<script src="app.js"></script><link rel="stylesheet" href="style.css">'
    )
    await writeFile(join(folder, 'app.js'), 'document.body.dataset.ok = "1"')
    await writeFile(join(folder, 'style.css'), 'body { color: red }')
    const packagePath = '.minimap/studio/imports/pr-x'
    const draft = ok(await interactionPackages(appData).stage({ workdir, entry: index, packagePath }))
    expect([...draft.files.keys()].toSorted()).toEqual(['app.js', 'index.html', 'style.css'])
    expect(draft.skipped).toEqual([])
  })

  it('weist ein Paket außerhalb des Arbeitsordners und ein fehlendes ab', async () => {
    await mkdir(join(base, 'draussen'))
    await symlink(join(base, 'draussen'), join(workdir, 'ausbruch'), 'junction')
    const packages = interactionPackages(appData)
    expect(await packages.stage({ workdir, entry: index, packagePath: 'ausbruch' })).toEqual({ reason: 'outside' })
    expect(await packages.stage({ workdir, entry: index, packagePath: 'fehlt' })).toEqual({ reason: 'missing' })
  })

  it('bindet genau die geprüften Bytes, auch wenn sich der Arbeitsordner danach ändert', async () => {
    const packages = interactionPackages(appData)
    const draft = ok(await packages.stage({ workdir, entry: index, packagePath: 'fragen' }))
    await writeFile(join(workdir, 'fragen', 'index.html'), '<p>geändert</p>')
    // Das Öffnen derselben Fassung während des Bindens wartet und kopiert nicht aus dem Arbeitsordner.
    const bound = packages.bind(draft.id, { interactionId: 'i1', version: 2 })
    const opened = ok(
      await packages.snapshot({ interactionId: 'i1', version: 2, workdir, entry: index, packagePath: 'fragen' })
    )
    expect(ok(await bound).digest).toBe(draft.digest)
    expect(opened.digest).toBe(draft.digest)
    expect(await readFile(join(opened.root, 'index.html'), 'utf8')).toBe(PAGE)
    expect(await readdir(join(appData, '.drafts'))).toEqual([])
  })

  it('lässt einen vorhandenen Stand und verwirft den Entwurf', async () => {
    const packages = interactionPackages(appData)
    const first = ok(
      await packages.snapshot({ interactionId: 'i1', version: 1, workdir, entry: index, packagePath: 'fragen' })
    )
    const draft = ok(await packages.stage({ workdir, entry: index, inline: '<p>anders</p>' }))
    expect(ok(await packages.bind(draft.id, { interactionId: 'i1', version: 1 })).digest).toBe(first.digest)
    expect(await readdir(join(appData, '.drafts'))).toEqual([])
  })

  it('räumt beim Start alte Entwürfe, halbe Stände und Dateikopien weg, neue bleiben', async () => {
    const packages = interactionPackages(appData)
    const kept = ok(await packages.stage({ workdir, entry: index, inline: PAGE }))
    const old = ok(await packages.stage({ workdir, entry: index, inline: '<p>alt</p>' }))
    await mkdir(join(appData, '.copies', 'g-alt'), { recursive: true })
    await mkdir(join(appData, '.copies', 'g-neu'), { recursive: true })
    await mkdir(join(appData, 'i1', '.abc.part'), { recursive: true })
    await mkdir(join(appData, 'i1', 'v1'), { recursive: true })
    const past = new Date(Date.now() - 60_000)
    for (const path of [
      join(appData, '.drafts', old.id),
      join(appData, '.copies', 'g-alt'),
      join(appData, 'i1', '.abc.part')
    ])
      await utimes(path, past, past)
    await packages.sweep(Date.now() - 1_000)
    expect(await readdir(join(appData, '.drafts'))).toEqual([kept.id])
    expect(await readdir(join(appData, '.copies'))).toEqual(['g-neu'])
    expect(await readdir(join(appData, 'i1'))).toEqual(['v1'])
  })
})
