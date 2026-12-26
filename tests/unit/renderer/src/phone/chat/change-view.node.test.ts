import { expect, it } from 'vitest'
import { changeSides, changeView } from '@src/renderer/src/phone/chat/change-view'

it('zeigt eine neue Datei mit Nummern, jede Zeile hinzugefügt', () => {
  const change = { operation: 'write', preview: '- a\nb' } as const
  expect(changeView(change).hunks[0]?.lines).toEqual([
    { kind: 'added', old: null, new: 1, text: '- a' },
    { kind: 'added', old: null, new: 2, text: 'b' }
  ])
  expect(changeSides(change)).toEqual(['new'])
})

it('zeigt eine Ersetzung als alt und neu, ohne Nummern', () => {
  const change = { operation: 'edit', preview: '- alt\n+ neu\n  + eingerückt' } as const
  expect(changeView(change).hunks[0]?.lines).toEqual([
    { kind: 'removed', old: null, new: null, text: 'alt' },
    { kind: 'added', old: null, new: null, text: 'neu' },
    { kind: 'context', old: null, new: null, text: '  + eingerückt' }
  ])
  expect(changeSides(change)).toEqual([])
})
