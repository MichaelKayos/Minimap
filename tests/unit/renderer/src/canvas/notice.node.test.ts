import { describe, expect, it } from 'vitest'
import type { CanvasDoc } from '@src/shared/canvas/model'
import { noticeActions, noticeView, openBanner, type NoticeTexts } from '@src/renderer/src/canvas/notice'

const texts: NoticeTexts = {
  overwritten: (what, more) => `überschrieben: ${what} +${more}`,
  saveFailed: (message) => `Fehler: ${message}`,
  invalid: 'ungültig',
  deleted: 'gelöscht',
  newerFormat: 'neuer'
}
const mine: CanvasDoc = {
  nodes: [{ id: 'n1', type: 'text', x: 0, y: 0, width: 1, height: 1, text: 'Erste Zeile' }],
  edges: []
}

describe('noticeView', () => {
  it('ist ohne Hinweis leer', () => {
    expect(noticeView(undefined, texts)).toBeUndefined()
  })
  it('nennt beim Überschreiben den ersten Konflikt und die Zahl der übrigen', () => {
    const conflicts = [
      { kind: 'node' as const, id: 'n1', fields: ['text'] },
      { kind: 'node' as const, id: 'n2', fields: ['x'] }
    ]
    expect(noticeView({ kind: 'overwritten', conflicts, mine }, texts)).toEqual({
      kind: 'overwritten',
      text: 'überschrieben: Erste Zeile +1'
    })
  })
  it('kommt auch ohne Konflikte aus', () => {
    expect(noticeView({ kind: 'overwritten', conflicts: [], mine }, texts)).toEqual({
      kind: 'overwritten',
      text: 'überschrieben:  +-1'
    })
  })
  it('gibt Speicherfehler, Ungültiges und Gelöschtes ihren Text', () => {
    expect(noticeView({ kind: 'saveFailed', message: 'gesperrt' }, texts)).toEqual({
      kind: 'saveFailed',
      text: 'Fehler: gesperrt'
    })
    expect(noticeView({ kind: 'invalid' }, texts)).toEqual({ kind: 'invalid', text: 'ungültig' })
    expect(noticeView({ kind: 'deleted' }, texts)).toEqual({ kind: 'deleted', text: 'gelöscht' })
    expect(noticeView({ kind: 'newerFormat' }, texts)).toEqual({ kind: 'newerFormat', text: 'neuer' })
    expect(noticeActions('newerFormat')).toEqual([])
  })
})

describe('noticeActions', () => {
  it('bietet je Art die passenden Knöpfe', () => {
    expect(noticeActions(undefined)).toEqual([])
    expect(noticeActions('overwritten')).toEqual(['undoOverwritten', 'dismiss'])
    expect(noticeActions('deleted')).toEqual(['restore', 'close'])
    expect(noticeActions('saveFailed')).toEqual(['retry'])
    expect(noticeActions('invalid')).toEqual([])
  })
})

describe('openBanner: Hinweis beim Öffnen im Standardprogramm (infrastructure/24)', () => {
  const open = { opening: 'öffnet', openFailed: (reason: string) => `nicht geöffnet: ${reason}` }

  it('meldet das Öffnen als Status und ein Scheitern als Alarm, sonst nichts', () => {
    expect(openBanner(true, 'alt', open)).toEqual({ role: 'status', busy: true, text: 'öffnet' })
    expect(openBanner(false, 'fehlt', open)).toEqual({ role: 'alert', busy: undefined, text: 'nicht geöffnet: fehlt' })
    expect(openBanner(false, '', open)).toBeUndefined()
  })
})
