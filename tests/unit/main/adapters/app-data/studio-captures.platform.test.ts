import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { studioCaptures } from '@src/main/adapters/app-data/studio-captures'
import type { CaptureStore } from '@src/main/ports/capture-store'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { CaptureInfo } from '@src/shared/browser-capture'
import { fakeCaptureStore } from '@tests/fakes/capture-store'

let folder: string | undefined
afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

const root = 'C:/Projekte/kunden' as AbsolutePath
const other = 'C:/Projekte/anders' as AbsolutePath
const info = (captureId: string): CaptureInfo => ({
  captureId,
  documentEpoch: 3,
  viewport: { width: 1440, height: 900 },
  rect: { x: 10, y: 20, width: 100, height: 50 },
  size: { width: 200, height: 100 },
  scale: 2,
  bytes: 4
})
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47])

function onDisk(): CaptureStore {
  folder = mkdtempSync(join(tmpdir(), 'minimap-captures-'))
  const base = folder
  return studioCaptures((...parts) => absolutePath(join(base, ...parts)))
}

// Dieselben Fälle für den Adapter und die Attrappe: Beide zählen Bild und Angaben.
describe.each([
  ['App-Daten', onDisk],
  ['Attrappe', fakeCaptureStore]
])('Ablage der Aufnahmen (design-studio/14): %s', (_name, make) => {
  it('beginnt leer, zählt je Umgebung getrennt und wächst mit jeder Aufnahme', async () => {
    const store = make()
    expect(await store.usage(root)).toBe(0)
    expect(await store.save(root, info('cp-000000000000000000'), png)).toEqual({ ok: true })
    const first = await store.usage(root)
    expect(first).toBeGreaterThanOrEqual(png.byteLength)
    expect(await store.usage(other)).toBe(0)
    await store.save(root, info('cp-000000000000000001'), png)
    expect(await store.usage(root)).toBe(Number(first) * 2)
  })

  it('ordnet eine Aufnahme einer Rückmeldung zu und löscht mit ihr nur deren Aufnahmen', async () => {
    const store = make()
    await store.save(root, info('cp-000000000000000001'), png)
    const single = await store.usage(root)
    await store.save(root, info('cp-000000000000000000'), png)
    expect(await store.link(root, 'cp-000000000000000000', 'an-01m9k00000000000aa')).toEqual({ ok: true })
    expect(await store.removeLinked(root, 'an-01m9k00000000000bb')).toEqual({ ok: true })
    expect(await store.usage(root)).toBeGreaterThan(Number(single))
    expect(await store.removeLinked(root, 'an-01m9k00000000000aa')).toEqual({ ok: true })
    expect(await store.usage(root)).toBe(single)
    expect(await store.removeLinked(other, 'an-01m9k00000000000aa')).toEqual({ ok: true })
  })

  it('eine fehlende Aufnahme zuzuordnen ist nichts', async () => {
    const store = make()
    expect(await store.link(root, 'cp-000000000000000000', 'an-01m9k00000000000aa')).toEqual({ ok: true })
    expect(await store.usage(root)).toBe(0)
  })
})

describe('Ablage der Aufnahmen in den App-Daten', () => {
  it('legt Bild und Angaben je Umgebung unter einem Hash ab, Dateien nur für den Benutzer', async () => {
    const store = onDisk()
    await store.save(root, info('cp-000000000000000000'), png)
    const [hash] = readdirSync(join(folder!, 'studio-captures'))
    expect(hash).toMatch(/^[0-9a-f]{64}$/u)
    const files = readdirSync(join(folder!, 'studio-captures', hash!)).sort()
    expect(files).toEqual(['cp-000000000000000000.json', 'cp-000000000000000000.png'])
    if (process.platform !== 'win32')
      expect(statSync(join(folder!, 'studio-captures', hash!, files[1]!)).mode & 0o777).toBe(0o600)
  })

  it('meldet unavailable, wenn der Ordner nicht anzulegen ist', async () => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-captures-'))
    const base = folder
    // Eine Datei, wo der Ordner hin soll.
    writeFileSync(join(base, 'studio-captures'), 'x')
    const store = studioCaptures((...parts) => absolutePath(join(base, ...parts)))
    expect(await store.save(root, info('cp-000000000000000000'), png)).toEqual({ reason: 'unavailable' })
  })
})

describe('Aufnahme ohne Rückmeldung löschen (design-studio/15)', () => {
  it('löscht Bild und Angaben; eine fehlende ist schon weg; eine fremde Kennung nie', async () => {
    const store = onDisk()
    await store.save(root, info('cp-000000000000000000'), png)
    expect(await store.remove(root, 'cp-000000000000000000')).toEqual({ ok: true })
    expect(await store.usage(root)).toBe(0)
    expect(await store.remove(root, 'cp-000000000000000000')).toEqual({ ok: true })
    expect(await store.remove(root, '../x')).toEqual({ reason: 'unavailable' })
  })
})
