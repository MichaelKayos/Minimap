import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { nativeEnd, nativeEndFailure, nativeEndLabel, nativeEndQuestion } from '@src/renderer/src/sessions/native-end'

const words = messagesFor('de').nativeChat.nativeManagement

describe('Beenden einer Agenten-Session (native-agent-sessions/80)', () => {
  it('geht nur, wenn sie frei ist, und nennt sonst den Grund', () => {
    expect(nativeEnd('free')).toEqual({ action: 'close', blocked: false })
    expect(nativeEnd('running')).toEqual({ action: 'close', blocked: true })
    expect(nativeEnd(undefined)).toEqual({ action: 'close', blocked: true })
    expect(nativeEndLabel('free')).toBe(words.close)
    expect(nativeEndLabel('needs-you')).toBe(words.interruptFirst)
  })

  it('bietet bei einer beendeten Session „Verlauf lokal löschen“, nie gesperrt', () => {
    expect(nativeEnd('ended')).toEqual({ action: 'deleteHistory', blocked: false })
  })

  it('fragt mit dem Titel und dem Hinweis der Aktion zurück', () => {
    expect(nativeEndQuestion('close', 'Chat')).toEqual({
      title: words.close,
      body: 'Chat\n' + words.closeHint,
      action: words.close,
      destructive: true
    })
    expect(nativeEndQuestion('deleteHistory', undefined).body).toBe(words.deleteHistoryHint)
  })

  it('meldet eine laufende Abmeldung anders als einen Fehler', () => {
    expect(nativeEndFailure('busy')).toBe(words.busy)
    expect(nativeEndFailure('missing')).toBe(words.failed)
    expect(nativeEndFailure(undefined)).toBe(words.failed)
  })
})
