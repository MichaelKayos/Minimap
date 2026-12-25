/**
 * Wiederherstellung des Interaktionsspeichers mit echten Dateien
 * (agent-driven-interactions/06): unlesbare Teile werden je Eintrag geprüft und
 * isoliert, der letzte gültige Stand bleibt lesbar, und ein unterbrochenes
 * Schreiben (liegengebliebener Entwurf, Abbruch, gescheitertes Ersetzen) lässt
 * ihn heil. Gelesen wird nur über die App-Daten, ohne Agent oder Session.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import type { AppData } from '@src/main/ports/app-data'
import { EMPTY_VIEW } from '@src/shared/interactions/checkpoint'
import { answered, commitAnswer, ENV, iid, opened, T0 } from '@tests/interaction-store/conformance'

const rename = vi.hoisted(() => ({ fail: false }))
vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs')>()
  return {
    ...real,
    renameSync: (from: string, to: string) => {
      if (rename.fail && from.endsWith('.tmp')) throw Object.assign(new Error('EIO'), { code: 'EIO' })
      real.renameSync(from, to)
    }
  }
})

let folder = ''
const file = () => join(folder, 'interactions.json')
const appData = (): AppData =>
  createAppData((name) => join(folder, name), { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() })
const storeOver = (data: AppData = appData()) => createInteractionStore(data, () => T0)
/** Der Inhalt der Datei, wie ein Werkzeug ihn verändern würde (ungeprüft). */
const raw = () => JSON.parse(readFileSync(file(), 'utf8'))
type Raw = ReturnType<typeof raw>
const rewrite = (change: (content: Raw) => void) => {
  const content = raw()
  change(content)
  writeFileSync(file(), JSON.stringify(content))
}
const record = (content: Raw, id = 'i1') => content['environments'][ENV]['interactions'][id]

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-interactions-io-'))
})
afterEach(() => {
  rename.fail = false
  rmSync(folder, { recursive: true, force: true })
})

describe('Unlesbare Daten werden geprüft und isoliert', () => {
  it('liest nach einem unlesbaren neuesten Stand den letzten gültigen und benennt den Verlust', () => {
    commitAnswer(storeOver())
    rewrite((content) => {
      record(content)['revisions'].at(-1)['interaction']['state'] = 'unbekannt'
    })
    const before = readFileSync(file(), 'utf8')
    const latest = storeOver().latest(ENV, iid('i1'))
    expect(latest).toMatchObject({ interaction: { revision: 1, state: 'pending' } })
    expect('reason' in latest ? [] : latest.losses.map(({ kind }) => kind)).toEqual(['revision', 'job'])
    expect(readFileSync(file(), 'utf8')).toBe(before)
  })

  it('verschiebt Unlesbares beim nächsten Schreiben in die Quarantäne und behält die Daten', () => {
    commitAnswer(storeOver())
    rewrite((content) => {
      record(content)['outbox'][0]['attempts'] = -1
    })
    const store = storeOver()
    expect(store.pending(ENV)).toEqual([])
    expect(store.save(ENV, { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })).toEqual({ savedAt: T0 })
    const environment = raw()['environments'][ENV]
    expect(record(raw())['outbox']).toEqual([])
    expect(environment['quarantine']).toMatchObject([{ kind: 'job', key: 'i1', at: T0, data: { attempts: -1 } }])
    expect(storeOver().load(ENV)).toMatchObject({ losses: [{ kind: 'job', key: 'i1' }] })
  })

  it('isoliert einen kaputten Eintrag und lässt die anderen Interaktionen lesbar', () => {
    const store = storeOver()
    commitAnswer(store)
    store.save(ENV, { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })
    rewrite((content) => {
      content['environments'][ENV]['interactions']['i2'] = { revisions: 'kaputt' }
    })
    const loaded = storeOver().load(ENV)
    expect(loaded).toMatchObject({ losses: [{ kind: 'interaction', key: 'i2' }] })
    expect('reason' in loaded ? [] : loaded.interactions.map(({ interaction }) => interaction.id)).toEqual(['i1'])
    expect('reason' in loaded ? [] : loaded.pending.map(({ job }) => job.eventId)).toEqual(['e1'])
  })

  it('isoliert eine Umgebung oder Umgebungsliste, die kein Objekt ist, statt sie still zu ersetzen', () => {
    commitAnswer(storeOver())
    rewrite((content) => {
      content['environments'][ENV] = ['kaputt']
      content['environments']['/projekte/beta'] = 7
    })
    const store = storeOver()
    expect(store.load(ENV)).toMatchObject({ interactions: [], losses: [{ kind: 'interaction', key: '' }] })
    store.save(ENV, { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })
    expect(raw()['environments'][ENV]['quarantine']).toMatchObject([{ kind: 'interaction', data: ['kaputt'] }])
    expect(raw()['environments']['/projekte/beta']).toBe(7)
    rewrite((content) => {
      content['environments'] = 'kaputt'
    })
    expect(storeOver().load(ENV)).toMatchObject({ losses: [{ kind: 'file', key: '' }] })
    storeOver().save(ENV, { interaction: opened('i3'), view: EMPTY_VIEW, base: 0 })
    expect(raw()['environments'][ENV]['quarantine']).toMatchObject([{ kind: 'file', data: 'kaputt' }])
  })

  it('meldet eine ganz unlesbare Datei als corrupt und sichert sie vor dem nächsten Schreiben', () => {
    commitAnswer(storeOver())
    writeFileSync(file(), '{"format":1,"environments":{"/proj')
    const store = storeOver()
    expect(store.load(ENV)).toEqual({ reason: 'corrupt' })
    expect(store.save(ENV, { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })).toEqual({ savedAt: T0 })
    expect(readdirSync(folder).filter((name) => name.startsWith('interactions.json.corrupt-'))).toHaveLength(1)
    expect(storeOver().load(ENV)).toMatchObject({ losses: [{ kind: 'file', key: '', at: T0 }] })
  })

  it('lässt eine Datei einer neueren Fassung unberührt', () => {
    commitAnswer(storeOver())
    rewrite((content) => {
      content['format'] = 3
    })
    const before = readFileSync(file(), 'utf8')
    const store = storeOver()
    expect(store.load(ENV)).toEqual({ reason: 'unsupported-version' })
    expect(store.save(ENV, { interaction: opened('i2'), view: EMPTY_VIEW, base: 0 })).toEqual({
      reason: 'unsupported-version'
    })
    expect(store.acknowledge(ENV, iid('i1'), 1)).toEqual({ reason: 'unsupported-version' })
    expect(readFileSync(file(), 'utf8')).toBe(before)
  })
})

describe('Ein unterbrochenes Schreiben lässt den letzten gültigen Stand heil', () => {
  /** Legt i1 an; der nächste Schritt wäre die Antwort e1. */
  function prepared() {
    const interaction = opened()
    storeOver().save(ENV, { interaction, view: EMPTY_VIEW, base: 0 })
    const { interaction: next, event } = answered(interaction)
    return { write: { interaction: next, event, view: EMPTY_VIEW, base: 1, recipient: 'claude:run-1' } }
  }

  it('übergeht einen halb geschriebenen Entwurf neben der Datei', () => {
    const { write } = prepared()
    writeFileSync(`${file()}.4242.1.tmp`, JSON.stringify(raw()).slice(0, 40))
    const store = storeOver()
    expect(store.latest(ENV, iid('i1'))).toMatchObject({ interaction: { revision: 1 }, losses: [] })
    expect(store.commit(ENV, write)).toMatchObject({ repeated: false })
    expect(storeOver().pending(ENV)).toHaveLength(1)
  })

  it('lässt nach einem Abbruch mitten im Schreiben Datei und Stand unverändert', () => {
    const { write } = prepared()
    const before = readFileSync(file(), 'utf8')
    const real = appData()
    const crashing: AppData = {
      ...real,
      update: (name, change) =>
        real.update(name, (current) => {
          change(current)
          throw new Error('Beendet vor dem Ersetzen')
        })
    }
    // Kein Grund des Speichers: Was in der Änderung selbst wirft, bleibt eine Ausnahme.
    expect(() => storeOver(crashing).commit(ENV, write)).toThrow('Beendet vor dem Ersetzen')
    expect(readFileSync(file(), 'utf8')).toBe(before)
    expect(storeOver().pending(ENV)).toEqual([])
  })

  it('lässt nach einem gescheiterten Ersetzen den alten Stand und keinen Entwurf zurück', () => {
    const { write } = prepared()
    const before = readFileSync(file(), 'utf8')
    rename.fail = true
    expect(storeOver().commit(ENV, write)).toEqual({ reason: 'unavailable' })
    rename.fail = false
    expect(readFileSync(file(), 'utf8')).toBe(before)
    expect(readdirSync(folder)).toEqual(['interactions.json'])
    expect(storeOver().latest(ENV, iid('i1'))).toMatchObject({ interaction: { revision: 1, events: [] } })
    expect(storeOver().commit(ENV, write)).toMatchObject({ repeated: false, job: { eventId: 'e1' } })
  })
})
