import { jsonEditor } from '@src/main/adapters/app-data/editor-profile'
import { mkdtempSync, rmSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createAppData } from '@src/main/adapters/app-data'
import { createMarkdownHistory } from '@src/main/explorer/markdown-history'
import { readMarkdownDraft, writeMarkdownDraft } from '@src/main/adapters/app-data/markdown-drafts'

const root = absolutePath('/work')
const path = 'Plan.md'
const day = 86400000
let home: string
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'minimap-history-'))
})
afterEach(() => rmSync(home, { recursive: true, force: true }))
function setup() {
  let time = 0
  const data = createAppData((file) => join(home, file))
  const limits = { enabled: true, days: 30, perFile: 2, bytes: 12 }
  const create = () =>
    createMarkdownHistory(
      jsonEditor(data).history,
      () => limits,
      () => time++
    )
  const archive = create()
  function list(file = path) {
    const result = archive.run(root, { action: 'list', path: file })
    if ('reason' in result) throw new Error('Historie nicht verfügbar')
    return result.entries
  }
  return {
    archive,
    create,
    list,
    limits,
    data,
    advance: (ms: number) => {
      time += ms
    }
  }
}

describe('Lokale Markdown-Historie', () => {
  it('bewahrt die Versionen der bestätigten Rückmeldungen am richtigen Übergabestand', () => {
    const { archive, create, list } = setup()
    const notes = [{ id: '91dcaaad-82ac-45e8-b56b-f049aa624aa4', version: 'v2' }]
    const action = { action: 'checkpoint', kind: 'handoff', path, text: 'Plan', expected: null, notes } as const
    archive.run(root, action)
    expect(create().run(root, { action: 'list', path })).toMatchObject({ entries: [{ kind: 'handoff', notes }] })
    expect(archive.run(root, { ...action, notes: [] })).toEqual({ reason: 'missing' })
    expect(list()[0]?.notes).toEqual(notes)
    const previous = list()[0]!
    archive.run(root, { ...action, expected: previous.id, notes: [] })
    expect(list()).toEqual([previous])
    archive.run(root, { action: 'checkpoint', kind: 'handoff', path, text: 'Neue Frage' })
    expect(list()).toEqual([previous])
  })
  it('räumt bei Anzahl und Alter die ältesten automatischen Stände zuerst auf', () => {
    const { archive, list, advance } = setup()
    archive.automatic(root, path, 'A')
    archive.automatic(root, path, 'B')
    const recent = list()[0]!
    archive.automatic(root, path, 'C')
    expect(list()).toHaveLength(2)
    expect(list()[1]).toEqual(recent)
    advance(31 * day)
    expect(list()).toEqual([])
    expect(
      readdirSync(join(home, 'markdown-history'), { recursive: true }).filter((name) => String(name).endsWith('.json'))
    ).toHaveLength(1)
  })
  it('reserviert auch neben großen geschützten Ständen einen eigenen automatischen Platz', () => {
    const { archive, list, limits } = setup()
    limits.perFile = 1
    limits.bytes = 3
    archive.run(root, { action: 'name', path, name: 'Wichtig', text: 'Mehr als drei Byte' })
    const { id } = list()[0]!
    archive.run(root, { action: 'restore', path, id, current: 'Noch länger' })
    expect(archive.automatic(root, path, 'Alt')).toBe(true)
    expect(archive.automatic(root, path, 'Neu')).toBe(true)
    const entries = list()
    expect(entries.map((entry) => entry.kind)).toEqual(['automatic', 'before', 'named'])
    expect(archive.run(root, { action: 'open', path, id: entries[0]!.id })).toMatchObject({ text: 'Neu' })
  })

  it('rechnet UTF-8 je Umgebung und lässt benannte Stände und Entwürfe bestehen', () => {
    const { archive, list, data, advance, limits } = setup()
    limits.bytes = 7
    const draft = { text: 'Ungespeichert', baseHash: 'h1' }
    writeMarkdownDraft(data, root, { path, draft, expected: null })
    archive.run(root, { action: 'name', path, name: 'Behalten', text: 'Titel' })
    archive.automatic(root, 'B.md', 'übc')
    archive.automatic(root, 'C.md', 'öde')
    expect(list('B.md')).toEqual([])
    expect(list('C.md')[0]?.bytes).toBe(4)
    advance(90 * day)
    expect(list()[0]?.name).toBe('Behalten')
    expect(readMarkdownDraft(data, root, path)).toMatchObject({ draft })
    expect(archive.run(absolutePath('/other'), { action: 'list', path })).toEqual({ entries: [] })
  })
  it('sichert den offenen Text vor dem Wiederherstellen und löscht nur auf Wunsch', () => {
    const { archive, list, create, limits } = setup()
    limits.enabled = false
    archive.automatic(root, path, 'A')
    expect(list()).toEqual([])
    archive.run(root, { action: 'name', path, name: 'Start', text: 'Vorher' })
    const { id } = list()[0]!
    const restarted = create()
    expect(restarted.run(root, { action: 'open', path: 'B.md', id })).toEqual({ reason: 'missing' })
    expect(restarted.run(root, { action: 'restore', path, id, current: 'Meine Fassung' })).toMatchObject({
      text: 'Vorher'
    })
    const safety = list()[0]!
    expect(safety.kind).toBe('before')
    expect(archive.run(root, { action: 'open', path, id: safety.id })).toMatchObject({ text: 'Meine Fassung' })
    archive.run(root, { action: 'remove', path, id })
    expect(list()).toEqual([safety])
    expect(archive.run(root, { action: 'open', path, id })).toEqual({ reason: 'missing' })
  })
  it('trennt Prüfstand und Übergabe je Ordner und ersetzt gezielt nur den letzten Prüfstand', () => {
    const { archive, list } = setup()
    const checkpoint = (kind: 'review' | 'handoff', text: string) =>
      archive.run(root, { action: 'checkpoint', path, kind, text })
    checkpoint('review', 'Erste Prüfung')
    const old = list()[0]!
    checkpoint('handoff', 'Übergeben')
    checkpoint('review', 'Zweite Prüfung')
    expect(list().map((row) => row.kind)).toEqual(['review', 'handoff'])
    expect(archive.run(root, { action: 'open', path, id: old.id })).toEqual({ reason: 'missing' })
    expect(archive.run(absolutePath('/anderes'), { action: 'open', path, id: list()[0]!.id })).toEqual({
      reason: 'missing'
    })
    expect(archive.run(root, { action: 'open', path, id: list()[0]!.id })).toMatchObject({ text: 'Zweite Prüfung' })
  })

  it('überschreibt keinen neueren Prüfstand aus einer anderen Ansicht', () => {
    const { archive, list } = setup()
    const input = { action: 'checkpoint', kind: 'review', path, text: 'A', expected: null } as const
    archive.run(root, input)
    const previous = list()
    expect(archive.run(root, { ...input, text: 'B' })).toEqual({ reason: 'missing' })
    expect(list()).toEqual(previous)
  })
  it('bricht die Wiederherstellung ab, wenn die lokale Sicherung scheitert', () => {
    const { archive, list, data } = setup()
    archive.run(root, { action: 'name', path, name: 'A', text: 'Alt' })
    const { id } = list()[0]!
    vi.spyOn(data, 'setKey').mockImplementationOnce(() => {
      throw new Error('voll')
    })
    expect(archive.run(root, { action: 'restore', path, id, current: 'Neu' })).toEqual({ reason: 'unavailable' })
    expect(list()).toHaveLength(1)
  })
})

it('behält eine fehlgeschlagene Löschung bis zum nächsten Zugriff im Index', () => {
  const { archive, list, data } = setup()
  archive.automatic(root, path, 'A')
  const id = list()[0]!.id
  const remove = vi.spyOn(data, 'removeHistoryVersion').mockReturnValueOnce({ reason: 'unavailable' })
  expect(archive.run(root, { action: 'remove', path, id })).toEqual({ reason: 'unavailable' })
  expect(list()).toEqual([])
  expect(remove).toHaveBeenCalledTimes(2)
  expect(remove.mock.calls[0]).toEqual(remove.mock.calls[1])
})
