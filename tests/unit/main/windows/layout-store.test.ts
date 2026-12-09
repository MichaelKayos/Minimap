import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '../../../../src/main/adapters/app-data'
import type { AppData } from '../../../../src/main/ports/app-data'
import {
  createLayoutStore,
  LAYOUT_WRITE_DELAY_MS,
  missingFiles,
  missingPaths
} from '../../../../src/main/windows/layout-store'
import type { StoredLayout } from '../../../../src/shared/contract/stored-layout'

let folder: string
let file: string
let data: AppData
const log = { error: vi.fn() }
const environment = '/projekte/nordlicht'

/** Zwei Felder nebeneinander: eine Datei und eine Session, die Session aktiv. */
const twoPanes: StoredLayout = {
  root: {
    kind: 'split',
    direction: 'row',
    children: [
      { kind: 'pane', content: { kind: 'file', path: 'docs/notiz.md' } },
      { kind: 'pane', content: { kind: 'session', id: 'a', reading: false } }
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
  it('schreibt gedrosselt: nach etwa 500 ms die letzte Anordnung, mit version und je Pfad der Umgebung', () => {
    const writer = createLayoutStore(data, log).writer()
    writer.set(environment, { ...twoPanes, active: 0 })
    writer.set(environment, twoPanes)
    vi.advanceTimersByTime(LAYOUT_WRITE_DELAY_MS - 1)
    expect(readdirSync(folder)).toEqual([])
    vi.advanceTimersByTime(1)
    expect(stored()).toEqual({ version: 1, [environment]: twoPanes })
    // Atomar: Neben der Datei bleibt nichts liegen.
    expect(readdirSync(folder)).toEqual(['layouts.json'])
  })

  it('schreibt, was noch wartet, beim Schließen des Fensters (dispose)', () => {
    const writer = createLayoutStore(data, log).writer()
    writer.set(environment, twoPanes)
    writer.dispose()
    expect(stored()).toEqual({ version: 1, [environment]: twoPanes })
  })

  it('liest die gemerkte Anordnung wieder; andere Umgebungen bleiben beim Schreiben, null entfernt nur die eigene', () => {
    writeFileSync(file, JSON.stringify({ version: 1, '/anderes': twoPanes }))
    const store = createLayoutStore(data, log)
    const writer = store.writer()
    writer.set(environment, twoPanes)
    writer.dispose()
    expect(store.remembered(environment)).toEqual(twoPanes)
    const again = store.writer()
    again.set(environment, null)
    again.dispose()
    expect(stored()).toEqual({ version: 1, '/anderes': twoPanes })
    expect(store.remembered(environment)).toBeUndefined()
  })

  it('übergeht eine kaputte Datei, eine neuere oder unbekannte Fassung und einen kaputten Eintrag, ohne Meldung', () => {
    const store = createLayoutStore(data, log)
    writeFileSync(file, '{ kaputt')
    expect(store.remembered(environment)).toBeUndefined()
    writeFileSync(file, JSON.stringify({ version: 2, [environment]: twoPanes }))
    expect(store.remembered(environment)).toBeUndefined()
    writeFileSync(file, JSON.stringify({ [environment]: twoPanes }))
    expect(store.remembered(environment)).toBeUndefined()
    const broken = { ...twoPanes, root: { ...twoPanes.root, shares: [100] } }
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: broken }))
    expect(store.remembered(environment)).toBeUndefined()
    const absolute = { root: { kind: 'pane', content: { kind: 'file', path: '/etc/passwd' } }, active: 0 }
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: absolute }))
    expect(store.remembered(environment)).toBeUndefined()
    const outside = { root: { kind: 'pane', content: { kind: 'file', path: 'docs/../../geheim' } }, active: 0 }
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: outside }))
    expect(store.remembered(environment)).toBeUndefined()
    expect(log.error).not.toHaveBeenCalled()
  })

  it('überschreibt eine neuere Fassung nicht', () => {
    const newer = JSON.stringify({ version: 2, [environment]: 'von morgen' })
    writeFileSync(file, newer)
    const writer = createLayoutStore(data, log).writer()
    writer.set(environment, twoPanes)
    writer.dispose()
    expect(readFileSync(file, 'utf8')).toBe(newer)
  })
})

describe('missingFiles', () => {
  it('nennt die Dateien der Anordnung, die es nicht mehr als Datei gibt', async () => {
    const kind = vi.fn((_environment: string, path: string) =>
      Promise.resolve(path === 'docs/notiz.md' ? ('folder' as const) : ('file' as const))
    )
    expect(await missingFiles({ kind }, environment, twoPanes)).toEqual(['docs/notiz.md'])
    expect(kind).toHaveBeenCalledWith(environment, 'docs/notiz.md')
  })

  it('missingPaths: dasselbe für beliebige Pfade, etwa bei Zurück und Vor (app-rahmen/44); eine abgewiesene Nachfrage zählt als fehlend', async () => {
    const kind = vi.fn((_environment: string, path: string) =>
      path === 'weg.md' ? Promise.reject(new Error('nein')) : Promise.resolve('file' as const)
    )
    expect(await missingPaths({ kind }, environment, ['da.md', 'weg.md'])).toEqual(['weg.md'])
  })
})
