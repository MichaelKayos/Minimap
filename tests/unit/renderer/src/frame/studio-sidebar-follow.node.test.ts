import { describe, expect, it } from 'vitest'
import { studioSidebar } from '@src/renderer/src/frame/studio-sidebar-follow'
import type { StudioEntry } from '@src/shared/studio/model'
import { sid } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'

const facts = { inPane: () => false, isHere: () => true }

function prototype(id: string, sessionId?: string): StudioEntry {
  return {
    kind: 'editable',
    file: `.minimap/studio/prototypes/${id}.json`,
    version: 'v1',
    openNotes: 0,
    id,
    name: `Name ${id}`,
    createdAt: '2026-12-12T10:00:00.000Z',
    source: { kind: 'file', path: 'web/start.html' },
    ...(sessionId !== undefined && { session: sid(sessionId) })
  }
}

const following = (prototypeId?: string) => ({ following: true, prototypeId })

describe('studioSidebar (design-studio/16, Q9, N13)', () => {
  it('folgt nicht, solange die Leiste von Hand belegt ist', () => {
    expect(studioSidebar({ following: false, prototypeId: 'p1' }, [prototype('p1', 'a')], [], facts)).toEqual({
      kind: 'off'
    })
  })

  it('zeigt die Session des Prototyps im aktiven Tab', () => {
    const a = session({ id: 'a' })
    expect(studioSidebar(following('p1'), [prototype('p1', 'a')], [a], facts)).toEqual({ kind: 'show', session: a })
  })

  it('findet die Session auch unter ihrer neuen ID (nach /bg)', () => {
    const renamed = session({ id: 'b', replaces: ['a'] })
    expect(studioSidebar(following('p1'), [prototype('p1', 'a')], [renamed], facts)).toEqual({
      kind: 'show',
      session: renamed
    })
  })

  it('verschiebt eine Session nicht, die als Feld offen ist: Name und „Im Feld öffnen“', () => {
    const a = session({ id: 'a' })
    expect(studioSidebar(following('p1'), [prototype('p1', 'a')], [a], { ...facts, inPane: () => true })).toEqual({
      kind: 'in-pane',
      session: a
    })
  })

  it('holt keine Session herüber, die in einem anderen Fenster angehängt ist', () => {
    const a = session({ id: 'a' })
    expect(studioSidebar(following('p1'), [prototype('p1', 'a')], [a], { ...facts, isHere: () => false })).toEqual({
      kind: 'in-pane',
      session: a
    })
  })

  it('bietet ohne Session „Session zuordnen …“ und „Neue Session …“ an, auch wenn die zugeordnete fehlt oder archiviert ist', () => {
    const none = { kind: 'no-session', prototypeId: 'p1', name: 'Name p1' }
    expect(studioSidebar(following('p1'), [prototype('p1')], [], facts)).toEqual(none)
    expect(studioSidebar(following('p1'), [prototype('p1', 'gone')], [session({ id: 'a' })], facts)).toEqual(none)
    expect(
      studioSidebar(following('p1'), [prototype('p1', 'a')], [session({ id: 'a', archived: true })], facts)
    ).toEqual(none)
  })

  it('bleibt leer ohne Tab, ohne Prototyp am Tab, mit unbekanntem Prototyp und solange die Sessions nicht geladen sind', () => {
    const list = [session({ id: 'a' })]
    expect(studioSidebar(following(), [prototype('p1', 'a')], list, facts)).toEqual({ kind: 'empty' })
    expect(studioSidebar(following('p2'), [prototype('p1', 'a')], list, facts)).toEqual({ kind: 'empty' })
    expect(studioSidebar(following('p1'), [prototype('p1', 'a')], undefined, facts)).toEqual({ kind: 'empty' })
  })
})
