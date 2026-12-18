// Der unveränderliche Stand eines Interaktionspakets (sicherheit.md, architektur.md): kopiert beim ersten
// Öffnen einer Fassung, danach gleich, auch wenn sich der Arbeitsordner ändert; Verweise, harte Links und
// Ausbrüche aus dem Arbeitsordner zählen nicht.
import { link, mkdir, mkdtemp, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { tryFileSymlink } from '@tests/file-symlink'
import { interactionPackages } from '@src/main/adapters/node-files/interaction-packages'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'

const index = childEntry(ROOT_ENTRY, 'index.html')!
const style = childEntry(ROOT_ENTRY, 'css', 'app.css')!
let base = ''
let workdir = ''
let appData = ''

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pakete-')))
  workdir = join(base, 'projekt')
  appData = join(base, 'app-daten')
  await mkdir(join(workdir, 'fragen', 'css'), { recursive: true })
  await writeFile(join(workdir, 'fragen', 'index.html'), '<h1>A</h1>')
  await writeFile(join(workdir, 'fragen', 'css', 'app.css'), 'h1 { color: red }')
  await writeFile(join(workdir, 'fragen', 'notizen.unbekannt'), 'nicht ausgeliefert')
  await writeFile(join(base, 'geheim.html'), 'geheim')
})
afterEach(() => rm(base, { recursive: true, force: true }))

const packages = () => interactionPackages(appData)
const request = (version = 1, extra: Partial<{ workdir: string; packagePath: string }> = {}) => ({
  interactionId: 'i1',
  version,
  workdir,
  packagePath: 'fragen',
  entry: index,
  ...extra
})

async function snapshot(version = 1, extra: Partial<{ workdir: string; packagePath: string }> = {}) {
  const taken = await packages().snapshot(request(version, extra))
  if ('reason' in taken) throw new Error(taken.reason)
  return taken
}

const text = async (root: string, entry: typeof index) => {
  const read = await packages().read(root, entry, 1024)
  return 'reason' in read ? read : new TextDecoder().decode(read)
}

describe('Stand eines Pakets', () => {
  it('kopiert die ausgelieferten Dateien und zeigt für dieselbe Fassung immer denselben Inhalt', async () => {
    const first = await snapshot()
    expect(first.digest).toMatch(/^[0-9a-f]{64}$/)
    expect(await text(first.root, index)).toBe('<h1>A</h1>')
    expect(await text(first.root, style)).toBe('h1 { color: red }')
    expect(await readdir(first.root)).toEqual(expect.not.arrayContaining(['notizen.unbekannt']))
    // Der Agent ändert das Paket im Arbeitsordner: Die gezeigte Fassung bleibt, wie sie war.
    await writeFile(join(workdir, 'fragen', 'index.html'), '<h1>B</h1>')
    const again = await snapshot()
    expect(again).toEqual(first)
    expect(await text(again.root, index)).toBe('<h1>A</h1>')
    const next = await snapshot(2)
    expect(next.digest).not.toBe(first.digest)
    expect(await text(next.root, index)).toBe('<h1>B</h1>')
  })

  it('nennt Gründe: Paket fehlt, Paket über einen Verweis außerhalb des Arbeitsordners', async () => {
    expect(await packages().snapshot(request(1, { packagePath: 'fehlt' }))).toEqual({ reason: 'missing' })
    await mkdir(join(base, 'draussen'))
    await symlink(join(base, 'draussen'), join(workdir, 'ausbruch'), 'junction')
    expect(await packages().snapshot(request(1, { packagePath: 'ausbruch' }))).toEqual({ reason: 'outside' })
  })

  it('nimmt einen Arbeitsordner hinter einem Verweis an', async () => {
    await symlink(workdir, join(base, 'verweis'), 'junction')
    const taken = await snapshot(1, { workdir: join(base, 'verweis') })
    expect(await text(taken.root, index)).toBe('<h1>A</h1>')
  })

  it('lässt Dateien mit mehreren harten Links und Verweise draußen', async () => {
    await link(join(base, 'geheim.html'), join(workdir, 'fragen', 'hart.html'))
    const symlinked = await tryFileSymlink(join(base, 'geheim.html'), join(workdir, 'fragen', 'weich.html'))
    const taken = await snapshot()
    expect(await text(taken.root, childEntry(ROOT_ENTRY, 'hart.html')!)).toEqual({ reason: 'missing' })
    if (symlinked) expect(await text(taken.root, childEntry(ROOT_ENTRY, 'weich.html')!)).toEqual({ reason: 'missing' })
  })
})

describe('Unvollständiges Paket', () => {
  it('legt keinen Stand an, solange der Einstieg fehlt; danach dieselbe Fassung vollständig', async () => {
    await rm(join(workdir, 'fragen', 'index.html'))
    expect(await packages().snapshot(request())).toEqual({ reason: 'missing' })
    await writeFile(join(workdir, 'fragen', 'index.html'), '<h1>später</h1>')
    expect(await text((await snapshot()).root, index)).toBe('<h1>später</h1>')
  })
})

describe('Lesen aus einem Stand', () => {
  it('liest nur die geprüfte Datei: kein harter Link, kein Verweis auf dem Weg, nicht zu groß', async () => {
    const root = join(workdir, 'fragen')
    expect(await text(root, index)).toBe('<h1>A</h1>')
    await link(join(base, 'geheim.html'), join(root, 'hart.html'))
    expect(await text(root, childEntry(ROOT_ENTRY, 'hart.html')!)).toEqual({ reason: 'missing' })
    await symlink(base, join(root, 'ordner'), 'junction')
    expect(await text(root, childEntry(ROOT_ENTRY, 'ordner', 'geheim.html')!)).toEqual({ reason: 'missing' })
    expect(await packages().read(root, index, 3)).toEqual({ reason: 'too-large' })
    expect(await text(root, childEntry(ROOT_ENTRY, 'fehlt.html')!)).toEqual({ reason: 'missing' })
  })
})
