import { jsonWindowProfile } from '@src/main/adapters/app-data/window-profile'
import { absolutePath, entryPath } from '@src/shared/brands'
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import type { AppData } from '@src/main/ports/app-data'
import { createLayoutStore, LAYOUT_WRITE_DELAY_MS, missingFiles, missingPaths } from '@src/main/windows/layout-store'
import type { StoredLayout } from '@src/shared/contract/stored-layout'
import { sid } from '@tests/fakes/session-id'

let folder: string
let file: string
let data: AppData
const log = { error: vi.fn() }
const environment = absolutePath('/projekte/nordlicht')

/** Zwei Felder nebeneinander: eine Datei und eine Session, die Session aktiv. */
const twoPanes: StoredLayout = {
  root: {
    kind: 'split',
    direction: 'row',
    children: [
      { kind: 'pane', content: { kind: 'file', path: 'docs/notiz.md' } },
      { kind: 'pane', content: { kind: 'session', id: sid('a'), reading: false } }
    ],
    shares: [30, 70]
  },
  active: 1
}

beforeEach(() => {
  vi.useFakeTimers()
  folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-layouts-')))
  file = join(folder, 'layouts.json')
  data = createAppData((name) => join(folder, name))
  log.error.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

const stored = () => JSON.parse(readFileSync(file, 'utf8'))

describe('layouts.json (app-rahmen/43)', () => {
  it('schreibt gedrosselt: nach etwa 500 ms die letzte Anordnung, mit version und je Pfad der Umgebung', async () => {
    const writer = createLayoutStore(jsonWindowProfile(data, log).layouts, log).writer()
    const old = writer.set(environment, { ...twoPanes, active: 0 })
    const last = writer.set(environment, twoPanes)
    vi.advanceTimersByTime(LAYOUT_WRITE_DELAY_MS - 1)
    expect(readdirSync(folder)).toEqual([])
    vi.advanceTimersByTime(1)
    await expect(old).resolves.toBe('superseded')
    await expect(last).resolves.toBe('stored')
    expect(stored()).toEqual({ version: 1, [environment]: twoPanes })
    // Atomar: Neben der Datei bleibt nichts liegen.
    expect(readdirSync(folder)).toEqual(['layouts.json'])
  })

  it('schreibt, was noch wartet, beim Schließen des Fensters (dispose)', async () => {
    const writer = createLayoutStore(jsonWindowProfile(data, log).layouts, log).writer()
    const result = writer.set(environment, twoPanes)
    writer.dispose()
    await expect(result).resolves.toBe('stored')
    expect(stored()).toEqual({ version: 1, [environment]: twoPanes })
  })

  it('überschreibt beim späten Dispose einer älteren Seite keinen neueren Stand', async () => {
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const old = store.writer()
    const current = store.writer()
    const obsolete = old.set(environment, null)
    const latest = current.set(environment, twoPanes)
    current.dispose()
    old.dispose()

    await expect(latest).resolves.toBe('stored')
    await expect(obsolete).resolves.toBe('superseded')
    expect(stored()).toEqual({ version: 1, [environment]: twoPanes })
  })

  it('bestätigt eine fehlgeschlagene Revision nicht und hält die letzte Datei lesbar', async () => {
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: twoPanes }))
    const update = vi.fn(() => {
      throw new Error('Zugriff verweigert')
    })
    const writer = createLayoutStore(jsonWindowProfile({ ...data, update }, log).layouts, log).writer()
    const result = writer.set(environment, null)
    writer.dispose()

    expect(await result).toBe('failed')
    expect(stored()).toEqual({ version: 1, [environment]: twoPanes })
  })

  it('übernimmt aus einem geladenen Stand keine Korrektur mehr, wenn ein anderer Schreiber ihn geändert hat', async () => {
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: twoPanes }))
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const user = store.writer()
    const newer = { ...twoPanes, active: 0 }
    const correction = store.writer()
    const result = user.set(environment, newer)
    expect(await correction.set(environment, null, twoPanes)).toBe('superseded')
    user.dispose()
    await expect(result).resolves.toBe('stored')

    const late = correction.set(environment, null, twoPanes)
    correction.dispose()
    expect(await late).toBe('superseded')
    expect(store.remembered(environment)).toEqual(newer)
  })

  it('liest die gemerkte Anordnung wieder; andere Umgebungen bleiben beim Schreiben, null entfernt nur die eigene', async () => {
    writeFileSync(file, JSON.stringify({ version: 1, '/anderes': twoPanes }))
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const writer = store.writer()
    const written = writer.set(environment, twoPanes)
    writer.dispose()
    await expect(written).resolves.toBe('stored')
    expect(store.remembered(environment)).toEqual(twoPanes)
    const again = store.writer()
    const cleared = again.set(environment, null)
    again.dispose()
    await expect(cleared).resolves.toBe('stored')
    expect(stored()).toEqual({ version: 1, '/anderes': twoPanes })
    expect(store.remembered(environment)).toBeNull()
  })

  it('unterscheidet fehlende und kaputte Anordnungen; ohne version gilt Fassung 1 (dateien/29)', () => {
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    expect(store.remembered(environment)).toBeNull()
    writeFileSync(file, '{ kaputt')
    expect(store.remembered(environment)).toBe('unavailable')
    writeFileSync(file, JSON.stringify({ [environment]: twoPanes }))
    expect(store.remembered(environment)).toEqual(twoPanes)
    const broken = { ...twoPanes, root: { ...twoPanes.root, shares: [100] } }
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: broken }))
    expect(store.remembered(environment)).toBe('unavailable')
    const absolute = { root: { kind: 'pane', content: { kind: 'file', path: '/etc/passwd' } }, active: 0 }
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: absolute }))
    expect(store.remembered(environment)).toBe('unavailable')
    const outside = { root: { kind: 'pane', content: { kind: 'file', path: 'docs/../../geheim' } }, active: 0 }
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: outside }))
    expect(store.remembered(environment)).toBe('unavailable')
    expect(log.error).not.toHaveBeenCalled()
  })

  it('überschreibt eine neuere Fassung nicht und bestätigt keinen Schreibvorgang', async () => {
    const newer = JSON.stringify({ version: 2, [environment]: 'von morgen' })
    writeFileSync(file, newer)
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    expect(store.remembered(environment)).toBe('unavailable')
    const writer = store.writer()
    const result = writer.set(environment, twoPanes)
    writer.dispose()
    expect(await result).toBe('failed')
    expect(readFileSync(file, 'utf8')).toBe(newer)
  })
})

describe('missingFiles', () => {
  it('nennt die Dateien der Anordnung, die es nicht mehr als Datei gibt', async () => {
    const kind = vi.fn((_environment: string, path: string) =>
      Promise.resolve(path === 'docs/notiz.md' ? ('folder' as const) : ('file' as const))
    )
    expect(await missingFiles({ kind }, environment, twoPanes)).toEqual({ missing: ['docs/notiz.md'] })
    expect(kind).toHaveBeenCalledWith(environment, 'docs/notiz.md')
  })

  it('eine verweigerte Prüfung ergibt einen unvollständigen Stand', async () => {
    const kind = vi.fn(async () => ({ reason: 'denied' as const }))
    expect(await missingFiles({ kind }, environment, twoPanes)).toEqual({
      missing: ['docs/notiz.md'],
      incomplete: true
    })
  })

  it('missingPaths: dasselbe für beliebige Pfade, etwa bei Zurück und Vor (app-rahmen/44); eine abgewiesene Nachfrage zählt als fehlend', async () => {
    const kind = vi.fn((_environment: string, path: string) =>
      path === 'weg.md' ? Promise.reject(new Error('nein')) : Promise.resolve('file' as const)
    )
    expect(await missingPaths({ kind }, environment, [entryPath('da.md'), entryPath('weg.md')])).toEqual(['weg.md'])
  })
})
