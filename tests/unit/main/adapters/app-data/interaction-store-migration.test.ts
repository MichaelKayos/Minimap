/**
 * Migration des Interaktionsspeichers (agent-driven-interactions/17, Q91): Eine Datei des Formats 1, geschrieben
 * vom Speicher vor der Versionshistorie (`fixtures/agent-driven-interactions/speicher/format-1.json`), bleibt nach
 * dem Update ohne Verlust lesbar: Stände, Entwürfe, Aufträge und Quarantäne. Ihre Historie entsteht aus den
 * gemerkten Ständen; das nächste Schreiben legt Format 2 ab, ohne etwas zu verlieren.
 */
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { draftOfView } from '@src/shared/interactions/frame'
import { ENV, iid, opened, T0 } from '@tests/interaction-store/conformance'
import { EMPTY_VIEW } from '@src/shared/interactions/checkpoint'

const FIXTURE = join(process.cwd(), 'fixtures/agent-driven-interactions/speicher/format-1.json')

let folder = ''
const file = () => join(folder, 'interactions.json')
const raw = () => JSON.parse(readFileSync(file(), 'utf8'))
const storeOver = () =>
  createInteractionStore(
    createAppData((name) => join(folder, name), { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }),
    () => T0 + 60_000
  )

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-interactions-migration-'))
  copyFileSync(FIXTURE, file())
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

/** Das Wesentliche eines geladenen Stands: ID, Fassung, Revision, Zustand und Ansicht. */
const essence = (store: ReturnType<typeof storeOver>) => {
  const loaded = store.load(ENV)
  if ('reason' in loaded) throw new Error(loaded.reason)
  return {
    interactions: loaded.interactions.map(({ interaction, view }) => ({ interaction, view })),
    pending: loaded.pending,
    losses: loaded.losses
  }
}

describe('Eine Datei des Formats 1 nach dem Update', () => {
  it('liest alle Stände, Entwürfe und Aufträge ohne neuen Verlust', () => {
    expect(raw()['format']).toBe(1)
    const read = essence(storeOver())
    expect(
      read.interactions.map(({ interaction }) => [interaction.id, interaction.version, interaction.state])
    ).toEqual([
      ['i1', 2, 'answered'],
      ['i2', 1, 'pending'],
      ['i3', 1, 'pending']
    ])
    expect(read.pending).toMatchObject([{ job: { eventId: 'e1', state: 'stored' }, event: { kind: 'answer' } }])
    // Der Verlust stand schon in der alten Datei; die Migration fügt keinen hinzu.
    expect(read.losses).toEqual([{ kind: 'job', key: 'i9', at: T0 }])
    const compose = read.interactions.find(({ interaction }) => interaction.id === 'i2')
    expect(draftOfView(compose?.view, 'values')).toEqual({ version: 1, values: { track: 'stable' } })
    const grilling = read.interactions.find(({ interaction }) => interaction.id === 'i3')
    expect(draftOfView(grilling?.view, 'answers')).toMatchObject({ version: 1, round: { step: 'audience' } })
  })

  it('baut die Historie aus den gemerkten Ständen', () => {
    const versions = storeOver().versions(ENV, iid('i1'))
    if ('reason' in versions) throw new Error(versions.reason)
    expect(versions.map(({ version }) => version)).toEqual([1, 2])
    expect(versions[0]?.content).toMatchObject({ options: [{ id: 'pilot' }, { id: 'all', label: 'Alle' }] })
    expect(versions[1]?.content).toMatchObject({ recommendedId: 'pilot' })
  })

  it('schreibt beim nächsten Schreiben Format 2 und verliert dabei nichts', () => {
    const before = essence(storeOver())
    const historyBefore = storeOver().versions(ENV, iid('i1'))
    expect(storeOver().save(ENV, { interaction: opened('i4'), view: EMPTY_VIEW, base: 0 })).toMatchObject({})
    expect(raw()['format']).toBe(2)
    const after = essence(storeOver())
    expect(after.interactions.filter(({ interaction }) => interaction.id !== 'i4')).toEqual(before.interactions)
    expect(after.pending).toEqual(before.pending)
    expect(after.losses).toEqual(before.losses)
    expect(storeOver().versions(ENV, iid('i1'))).toEqual(historyBefore)
  })

  it('lässt eine Datei einer neueren Fassung unberührt', () => {
    const content = raw()
    content['format'] = 3
    const text = JSON.stringify(content)
    writeFileSync(file(), text)
    expect(storeOver().save(ENV, { interaction: opened('i4'), view: EMPTY_VIEW, base: 0 })).toEqual({
      reason: 'unsupported-version'
    })
    expect(readFileSync(file(), 'utf8')).toBe(text)
  })
})
