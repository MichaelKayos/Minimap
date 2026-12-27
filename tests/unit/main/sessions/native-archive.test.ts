import { describe, expect, it, vi } from 'vitest'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { nativeArchive, type ArchiveItem } from '@src/main/sessions/native-archive'
import type { NativeReply } from '@src/main/ports/native-agent-provider'

const root = absolutePath('/repo')
const id = sid('b26ed63f-8ae6-4daa-9320-9e234eacb754')

function item(phase: 'ended' | 'free' | 'active', extra: Partial<ArchiveItem['entry']> = {}): ArchiveItem {
  return {
    entry: { environment: root, ...extra },
    snapshot: { phase },
    running: () => phase === 'active',
    canDelete: () => phase === 'ended',
    dispose: vi.fn()
  }
}

function setup(start: ArchiveItem, saves: NativeReply<true>[] = []) {
  const all = new Map<SessionId, ArchiveItem>([[id, start]])
  const save = vi.fn(() => saves.shift() ?? { value: true as const })
  const changed = vi.fn()
  return { all, save, changed, shelf: nativeArchive(() => ({ value: all }), save, changed) }
}

describe('Archiv der Agenten-Sessions', () => {
  it('archiviert eine beendete Session und stellt sie wieder her', () => {
    const ended = item('ended')
    const { shelf, save, changed } = setup(ended)
    expect(shelf.archive(root, id)).toEqual({ value: true })
    expect(ended.entry.archived).toBe(true)
    expect(shelf.unarchive(root, id)).toEqual({ value: true })
    expect(ended.entry).not.toHaveProperty('archived')
    expect(save).toHaveBeenCalledTimes(2)
    expect(changed).toHaveBeenCalledTimes(2)
    expect(changed).toHaveBeenCalledWith(root)
  })
  it.each(['free', 'active'] as const)('verweigert das Archivieren einer Session in Phase %s', (phase) => {
    const open = item(phase)
    const { shelf, save } = setup(open)
    expect(shelf.archive(root, id)).toEqual({ reason: 'busy' })
    expect(open.entry).not.toHaveProperty('archived')
    expect(save).not.toHaveBeenCalled()
  })
  it('meldet eine fehlende oder fremde Session als weg und ein unlesbares Register als Speicherfehler', () => {
    const { shelf } = setup(item('ended', { environment: absolutePath('/anders') }))
    expect(shelf.archive(root, id)).toEqual({ reason: 'gone' })
    expect(shelf.unarchive(root, sid('c26ed63f-8ae6-4daa-9320-9e234eacb754'))).toEqual({ reason: 'gone' })
    const broken = nativeArchive(() => ({ reason: 'corrupt' }), vi.fn(), vi.fn())
    expect(broken.archive(root, id)).toEqual({ reason: 'storage' })
  })
  it('nimmt beide Änderungen zurück, wenn das Speichern scheitert', () => {
    const ended = item('ended')
    const { shelf, changed } = setup(ended, [{ reason: 'storage' }, { value: true }, { reason: 'unsupported-version' }])
    expect(shelf.archive(root, id)).toEqual({ reason: 'storage' })
    expect(ended.entry).not.toHaveProperty('archived')
    expect(shelf.archive(root, id)).toEqual({ value: true })
    expect(shelf.unarchive(root, id)).toEqual({ reason: 'storage' })
    expect(ended.entry.archived).toBe(true)
    expect(changed).toHaveBeenCalledOnce()
  })
  it('lässt einen unveränderten Stand ohne Speichern stehen', () => {
    const { shelf, save } = setup(item('ended'))
    expect(shelf.unarchive(root, id)).toEqual({ value: true })
    expect(save).not.toHaveBeenCalled()
  })
  it('holt eine fortgesetzte Session aus dem Archiv', () => {
    const resumed = item('active', { archived: true })
    const { shelf, changed } = setup(resumed)
    shelf.revive(resumed)
    expect(resumed.entry).not.toHaveProperty('archived')
    expect(changed).toHaveBeenCalledWith(root)
  })
  it('holt eine fortgesetzte Session auch bei einem Speicherfehler aus dem Archiv', () => {
    const resumed = item('active', { archived: true })
    const { shelf, changed } = setup(resumed, [{ reason: 'storage' }])
    shelf.revive(resumed)
    expect(resumed.entry).not.toHaveProperty('archived')
    expect(changed).toHaveBeenCalledWith(root)
  })
  it('löscht den Verlauf nur einer freien beendeten Session und behält ihn bei einem Speicherfehler', () => {
    const ended = item('ended', { archived: true })
    const { shelf, all } = setup(ended, [{ reason: 'storage' }])
    expect(shelf.deleteHistory(root, id)).toEqual({ reason: 'storage' })
    expect(all.get(id)).toBe(ended)
    expect(shelf.deleteHistory(root, id)).toEqual({ value: true })
    expect(all.has(id)).toBe(false)
    expect(ended.dispose).toHaveBeenCalledOnce()
    expect(setup(item('free')).shelf.deleteHistory(root, id)).toEqual({ reason: 'busy' })
  })
})
