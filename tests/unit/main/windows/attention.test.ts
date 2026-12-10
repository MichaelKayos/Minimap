import { describe, expect, it } from 'vitest'
import type { Session } from '@src/shared/session'
import { attentionOf, signalsFor, windowTitle } from '@src/main/windows/attention'
import { session as buildSession } from '@tests/unit/builders'

const session = (id: string, status?: Session['status'], archived = false): Session =>
  buildSession({ id, archived, ...(status ? { status } : {}) })

describe('Aufmerksamkeit, wenn eine Session dich braucht', () => {
  it('löst beim Wechsel auf braucht dich einmal aus', () => {
    const before = attentionOf(undefined, [session('a', 'running')], false)
    expect(before.alert).toBe(false)
    const changed = attentionOf(before.waiting, [session('a', 'needs-you')], false)
    expect(changed).toEqual({ waiting: new Set(['a']), alert: true })
    // Gleichbleibender Status bei der nächsten Abfrage: nichts Neues.
    expect(attentionOf(changed.waiting, [session('a', 'needs-you')], false).alert).toBe(false)
  })

  it('löst nicht aus, wenn das Fenster den Fokus hat, zählt aber weiter', () => {
    expect(attentionOf(new Set(), [session('a', 'needs-you')], true)).toEqual({ waiting: new Set(['a']), alert: false })
  })

  it('nimmt den ersten Stand eines Fensters als Ausgang, ohne auszulösen', () => {
    expect(attentionOf(undefined, [session('a', 'needs-you')], false)).toEqual({
      waiting: new Set(['a']),
      alert: false
    })
  })

  it('löst für eine weitere Session erneut aus, für eine wegfallende nicht', () => {
    const one = new Set(['a'])
    expect(attentionOf(one, [session('a', 'needs-you'), session('b', 'needs-you')], false).alert).toBe(true)
    expect(attentionOf(new Set(['a', 'b']), [session('a', 'needs-you')], false)).toEqual({
      waiting: new Set(['a']),
      alert: false
    })
  })

  it('zählt archivierte Sessions nicht', () => {
    expect(attentionOf(new Set(), [session('a', 'needs-you', true)], false)).toEqual({
      waiting: new Set(),
      alert: false
    })
  })
})

describe('Fenstertitel', () => {
  it('zeigt die Zahl der wartenden Sessions vor dem Namen', () => {
    expect(windowTitle('test', 0)).toBe('test – Minimap')
    expect(windowTitle('test', 2)).toBe('(2) test – Minimap')
  })
})

describe('Zeichen je System', () => {
  it('blinkt unter Windows in der Taskleiste und legt den Punkt aufs Symbol', () => {
    expect(signalsFor('win32')).toEqual({ flashFrame: true, overlayIcon: true, dock: false })
  })

  it('lässt unter macOS das Dock-Symbol springen und zeigt die Zahl als Plakette', () => {
    expect(signalsFor('darwin')).toEqual({ flashFrame: false, overlayIcon: false, dock: true })
  })
})
