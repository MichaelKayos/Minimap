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
import { legacyMirror, rememberedTabs, type StoredTabs } from '@src/shared/contract/stored-tabs'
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

/** Ein unbenannter Workspace-Tab mit `layout`, vorn. */
const asTabs = (layout: StoredLayout): StoredTabs => ({
  version: 2,
  tabs: [{ kind: 'workspace', layout, number: 1 }],
  front: 0,
  workspace: 0
})
const tabs = asTabs(twoPanes)
/** So steht ein Eintrag in der Datei: die Tabs und daneben die Anordnung für ältere Fassungen. */
const written = (stored: StoredTabs) => ({ ...legacyMirror(stored), ...stored })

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
    const old = writer.set(environment, asTabs({ ...twoPanes, active: 0 }))
    const last = writer.set(environment, tabs)
    vi.advanceTimersByTime(LAYOUT_WRITE_DELAY_MS - 1)
    expect(readdirSync(folder)).toEqual([])
    vi.advanceTimersByTime(1)
    await expect(old).resolves.toBe('superseded')
    await expect(last).resolves.toBe('stored')
    expect(stored()).toEqual({ version: 1, [environment]: written(tabs) })
    // Atomar: Neben der Datei bleibt nichts liegen.
    expect(readdirSync(folder)).toEqual(['layouts.json'])
  })

  it('schreibt, was noch wartet, beim Schließen des Fensters (dispose)', async () => {
    const writer = createLayoutStore(jsonWindowProfile(data, log).layouts, log).writer()
    const result = writer.set(environment, tabs)
    writer.dispose()
    await expect(result).resolves.toBe('stored')
    expect(stored()).toEqual({ version: 1, [environment]: written(tabs) })
  })

  it('überschreibt beim späten Dispose einer älteren Seite keinen neueren Stand', async () => {
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const old = store.writer()
    const current = store.writer()
    const obsolete = old.set(environment, null)
    const latest = current.set(environment, tabs)
    current.dispose()
    old.dispose()

    await expect(latest).resolves.toBe('stored')
    await expect(obsolete).resolves.toBe('superseded')
    expect(stored()).toEqual({ version: 1, [environment]: written(tabs) })
  })

  it('bestätigt eine fehlgeschlagene Revision nicht und hält die letzte Datei lesbar', async () => {
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: twoPanes }))
    const setKey = vi.fn(() => ({ ok: false, reason: 'io' }) as const)
    const writer = createLayoutStore(jsonWindowProfile({ ...data, setKey }, log).layouts, log).writer()
    const result = writer.set(environment, null)
    writer.dispose()

    expect(await result).toBe('failed')
    expect(stored()).toEqual({ version: 1, [environment]: twoPanes })
  })

  it('übernimmt aus einem geladenen Stand keine Korrektur mehr, wenn ein anderer Schreiber ihn geändert hat', async () => {
    writeFileSync(file, JSON.stringify({ version: 1, [environment]: twoPanes }))
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const user = store.writer()
    const newer = asTabs({ ...twoPanes, active: 0 })
    const loaded = rememberedTabs(twoPanes)!.tabs
    const correction = store.writer()
    const result = user.set(environment, newer)
    expect(await correction.set(environment, null, loaded)).toBe('superseded')
    user.dispose()
    await expect(result).resolves.toBe('stored')

    const late = correction.set(environment, null, loaded)
    correction.dispose()
    expect(await late).toBe('superseded')
    expect(store.remembered(environment)).toEqual({ tabs: newer })
  })

  it('liest die gemerkte Anordnung wieder; andere Umgebungen bleiben beim Schreiben, null entfernt nur die eigene', async () => {
    writeFileSync(file, JSON.stringify({ version: 1, '/anderes': twoPanes }))
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const writer = store.writer()
    const written = writer.set(environment, tabs)
    writer.dispose()
    await expect(written).resolves.toBe('stored')
    expect(store.remembered(environment)).toEqual({ tabs })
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
    expect(store.remembered(environment)).toEqual({ tabs: rememberedTabs(twoPanes)!.tabs, legacy: true })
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
    const result = writer.set(environment, tabs)
    writer.dispose()
    expect(await result).toBe('failed')
    expect(readFileSync(file, 'utf8')).toBe(newer)
  })
})

describe('Tabs je Ordner (app-rahmen/95)', () => {
  const second: StoredTabs = {
    version: 2,
    tabs: [
      { kind: 'kept', view: { kind: 'page', page: { kind: 'archive' } } },
      { kind: 'saved', workspace: '8f0d2c64-3b7e-4c1a-9a55-2f6c1e0b7d11' }
    ],
    front: 1
  }

  it('zwei Fenster eines Ordners: Es gilt der Stand des zuletzt geschlossenen', async () => {
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const first = store.writer()
    const other = store.writer()
    const one = first.set(environment, tabs)
    const two = other.set(environment, second)
    first.dispose()
    other.dispose()
    // Beim Schließen schreibt jedes Fenster seinen eigenen Stand; ein späteres Ändern des ersten gewönne ebenso.
    await expect(one).resolves.toBe('superseded')
    await expect(two).resolves.toBe('stored')
    expect(store.remembered(environment)).toEqual({ tabs: second })

    const again = store.writer()
    const last = again.set(environment, tabs)
    again.dispose()
    await expect(last).resolves.toBe('stored')
    expect(store.remembered(environment)).toEqual({ tabs })
  })

  it('ein Schreibfehler behält die zuletzt geschriebenen Tabs (wie app-rahmen/55)', async () => {
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const writer = store.writer()
    const first = writer.set(environment, tabs)
    writer.dispose()
    await expect(first).resolves.toBe('stored')
    const setKey = vi.fn(() => ({ ok: false, reason: 'io' }) as const)
    const failing = createLayoutStore(jsonWindowProfile({ ...data, setKey }, log).layouts, log).writer()
    const result = failing.set(environment, second)
    failing.dispose()

    expect(await result).toBe('failed')
    expect(log.error).toHaveBeenCalledWith('layouts.write', 'io')
    expect(stored()).toEqual({ version: 1, [environment]: written(tabs) })
    expect(store.remembered(environment)).toEqual({ tabs })
  })

  it('ohne unbenannten Workspace-Tab steht keine alte Anordnung daneben; ein kaputter Tab fällt beim Lesen weg', async () => {
    const store = createLayoutStore(jsonWindowProfile(data, log).layouts, log)
    const writer = store.writer()
    const result = writer.set(environment, second)
    writer.dispose()
    await expect(result).resolves.toBe('stored')
    expect(stored()[environment]).toEqual(second)

    writeFileSync(
      file,
      JSON.stringify({ version: 1, [environment]: { ...second, tabs: [{ kind: 'kaputt' }, ...second.tabs], front: 2 } })
    )
    expect(store.remembered(environment)).toEqual({ tabs: second })
  })
})

describe('missingFiles', () => {
  it('nennt die Dateien der Anordnung, die es nicht mehr als Datei gibt', async () => {
    const kind = vi.fn((_environment: string, path: string) =>
      Promise.resolve(path === 'docs/notiz.md' ? ('folder' as const) : ('file' as const))
    )
    expect(await missingFiles({ kind }, environment, tabs)).toEqual({ missing: ['docs/notiz.md'] })
    expect(kind).toHaveBeenCalledWith(environment, 'docs/notiz.md')
  })

  it('prüft die Dateien aller Tabs mit Anordnung, jede einmal', async () => {
    const kind = vi.fn(async () => 'missing' as const)
    const more: StoredTabs = {
      ...tabs,
      tabs: [
        ...tabs.tabs,
        {
          kind: 'loose',
          view: {
            kind: 'layout',
            layout: { root: { kind: 'pane', content: { kind: 'file', path: 'docs/notiz.md' } }, active: 0 }
          }
        },
        {
          kind: 'kept',
          view: {
            kind: 'layout',
            layout: { root: { kind: 'pane', content: { kind: 'file', path: 'b.md' } }, active: 0 }
          }
        }
      ]
    }
    expect(await missingFiles({ kind: kind as never }, environment, more)).toEqual({
      missing: ['docs/notiz.md', 'b.md']
    })
  })

  it('eine verweigerte Prüfung ergibt einen unvollständigen Stand', async () => {
    const kind = vi.fn(async () => ({ reason: 'denied' as const }))
    expect(await missingFiles({ kind }, environment, tabs)).toEqual({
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
