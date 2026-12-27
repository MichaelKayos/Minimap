import { describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { handoffLocked, handoffTarget, handoffWords, promptUnsafe } from '@src/renderer/src/preview/review-handoff'
import { MAX_PROMPT } from '@src/shared/contract/values'
import { messagesFor } from '@src/shared/i18n'

// Was die Weitergabe der Review-Fragen entscheidet (infrastructure/24, infrastructure/27).

const chat = { id: sid('chat') }
const free = { id: sid('ziel') }
const choose = (key: string) => handoffTarget(key, [chat], [free])

describe('Ziel der Weitergabe', () => {
  it('eine native Session nimmt einen Entwurf an, wenn es sie gibt oder sie neu ist', () => {
    expect(choose(`native:${chat.id}`)).toEqual({
      codex: true,
      available: true,
      kind: 'prepare',
      native: chat,
      session: undefined
    })
    expect(choose('native:new')).toMatchObject({ codex: true, available: true, native: undefined })
    expect(choose('native:weg')).toMatchObject({ codex: true, available: false })
  })

  it('eine neue Terminal-Session startet, eine laufende bekommt den Prompt eingefügt', () => {
    expect(choose('new')).toMatchObject({ codex: false, available: true, kind: 'start' })
    expect(choose(`session:${free.id}`)).toMatchObject({ available: true, kind: 'insert', session: free })
    expect(choose('session:weg')).toMatchObject({ available: false, kind: 'insert', session: undefined })
    expect(choose('')).toMatchObject({ available: false, kind: 'insert' })
  })

  it('Hinweis und Knopf passen zum Ziel', () => {
    const labels = messagesFor('de').reviewHandoff
    expect(handoffWords('prepare', labels)).toEqual({ hint: labels.nativeHint, action: labels.prepare })
    expect(handoffWords('start', labels)).toEqual({ hint: labels.startHint, action: labels.start })
    expect(handoffWords('insert', labels)).toEqual({ hint: labels.insertHint, action: labels.insert })
  })
})

describe('Sperren', () => {
  it('gesperrt, solange eine Antwort aussteht oder die Weitergabe getan ist', () => {
    expect(handoffLocked(true, undefined)).toBe(true)
    for (const done of ['saved', 'unsaved', 'inserted', 'outdated', 'pasted'] as const)
      expect(handoffLocked(false, done)).toBe(true)
    for (const open of [undefined, 'copied', 'failed', 'blocked', 'occupied'] as const)
      expect(handoffLocked(false, open)).toBe(false)
  })

  it('ein Prompt mit Steuerzeichen oder über der Grenze geht nicht weiter; Tab und Zeilenumbruch schon', () => {
    expect(promptUnsafe('Frage\n\tmit Einzug\r\n')).toBe(false)
    expect(promptUnsafe('a\u0007b')).toBe(true)
    expect(promptUnsafe('a'.repeat(MAX_PROMPT))).toBe(false)
    expect(promptUnsafe('a'.repeat(MAX_PROMPT + 1))).toBe(true)
  })
})
