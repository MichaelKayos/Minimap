import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOTICE_TTL, useNoticesStore } from '@src/renderer/src/stores/notices'
import { sid } from '@tests/fakes/session-id'

let notices: ReturnType<typeof useNoticesStore>
beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  notices = useNoticesStore()
})
afterEach(() => vi.useRealTimers())

const texts = (): string[] => notices.items.map((item) => item.text)

describe('Hinweise: Ablauf', () => {
  it('geht nach seiner Zeit, ein Hinweis mit Zeit 0 bleibt', () => {
    notices.show({ kind: 'ticket', tone: 'success', text: 'kurz', ttl: 1_000 })
    notices.show({ kind: 'board', tone: 'error', text: 'bleibt', ttl: NOTICE_TTL.stays })
    vi.advanceTimersByTime(999)
    expect(texts()).toEqual(['kurz', 'bleibt'])
    vi.advanceTimersByTime(2)
    expect(texts()).toEqual(['bleibt'])
    vi.advanceTimersByTime(60_000)
    expect(texts()).toEqual(['bleibt'])
  })

  it('ein neuer Hinweis derselben Art löst den alten ab und beginnt von vorn', () => {
    notices.show({ kind: 'ticket', tone: 'success', text: 'eins', ttl: 1_000 })
    vi.advanceTimersByTime(800)
    notices.show({ kind: 'ticket', tone: 'success', text: 'zwei', ttl: 1_000 })
    vi.advanceTimersByTime(800)
    expect(texts()).toEqual(['zwei'])
    vi.advanceTimersByTime(300)
    expect(texts()).toEqual([])
  })
})

describe('Hinweise: Halten', () => {
  it('lässt den nächsten Fensterhinweis ablaufen, wenn der letzte unter der Maus geschlossen wurde (Nachlauf 02)', () => {
    notices.showNotice('erster')
    notices.hold('pointer', true)
    // Nach dem Klick verschwindet die Leiste ohne `mouseleave`.
    notices.closeKind('window')
    notices.showNotice('zweiter')
    vi.advanceTimersByTime(10_000)
    expect(notices.notice).toBeUndefined()
  })

  it('steht still, solange die Maus darauf liegt, und läuft danach von vorn', () => {
    notices.show({ kind: 'window', tone: 'success', text: 'a', ttl: 1_000 })
    notices.hold('pointer', true)
    vi.advanceTimersByTime(10_000)
    expect(texts()).toEqual(['a'])
    notices.hold('pointer', false)
    vi.advanceTimersByTime(900)
    expect(texts()).toEqual(['a'])
    vi.advanceTimersByTime(200)
    expect(texts()).toEqual([])
  })

  it('hält mit Fokus genauso und läuft erst ab, wenn Maus und Fokus weg sind', () => {
    notices.show({ kind: 'board', tone: 'success', text: 'a', ttl: 1_000 })
    notices.hold('pointer', true)
    notices.hold('focus', true)
    notices.hold('pointer', false)
    vi.advanceTimersByTime(5_000)
    expect(texts()).toEqual(['a'])
    notices.hold('focus', false)
    vi.advanceTimersByTime(1_100)
    expect(texts()).toEqual([])
  })

  it('ein Hinweis, der unter der Maus neu kommt, läuft auch erst nach ihr ab', () => {
    notices.hold('pointer', true)
    notices.show({ kind: 'ticket', tone: 'success', text: 'neu', ttl: 1_000 })
    vi.advanceTimersByTime(5_000)
    expect(texts()).toEqual(['neu'])
  })

  it('verschwindet der letzte Hinweis unter der Maus, läuft der nächste wieder ab', () => {
    notices.show({ kind: 'window', tone: 'success', text: 'erster', ttl: 1_000 })
    notices.hold('pointer', true)
    notices.closeKind('window')
    notices.show({ kind: 'window', tone: 'success', text: 'zweiter', ttl: 1_000 })
    vi.advanceTimersByTime(1_100)
    expect(texts()).toEqual([])
  })
})

describe('Hinweise: Schließen', () => {
  it('nach ID schließt genau diesen Hinweis', () => {
    const first = notices.show({ kind: 'ticket', tone: 'success', text: 'a', ttl: 0 })
    notices.show({ kind: 'board', tone: 'success', text: 'b', ttl: 0 })
    expect(notices.close(first)).toBe(true)
    expect(notices.close(first)).toBe(false)
    expect(texts()).toEqual(['b'])
  })

  it('nach Art schließt den der Art und lässt die anderen stehen', () => {
    notices.show({ kind: 'ticket', tone: 'success', text: 'a', ttl: 0 })
    notices.show({ kind: 'link-failed', tone: 'error', text: 'b', ttl: 0 })
    notices.closeKind('link-failed')
    notices.closeKind('stop')
    expect(texts()).toEqual(['a'])
  })

  it('„Fortsetzen“ nimmt den Hinweis nach dem Beenden und gibt die Session zurück', () => {
    notices.showStopped(sid('s1'), 'Titel', true)
    expect(notices.takeUndo()).toBe('s1')
    expect(notices.stopNotice).toBeUndefined()
    notices.showStopped(sid('s2'), 'Titel', false)
    expect(notices.takeUndo()).toBeUndefined()
    expect(notices.stopNotice).toMatchObject({ sessionId: 's2', success: false })
  })
})
