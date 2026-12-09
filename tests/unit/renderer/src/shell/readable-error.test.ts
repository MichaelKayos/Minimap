import { afterEach, describe, expect, it } from 'vitest'
import { Failed, ipcError } from '../../../../../src/shared/failure'
import { setLanguage } from '../../../../../src/renderer/src/composables/use-i18n'
import { readableError } from '../../../../../src/renderer/src/shell/readable-error'

/** So kommt eine abgelehnte Anfrage vom Transport an: markiert, ohne Vorsatz. */
const rejected = (message: string): Error => ipcError(new Error(message))

describe('lesbarer Fehler (U3)', () => {
  afterEach(() => setLanguage('de'))

  it('zeigt die Meldung einer abgelehnten Anfrage ohne Art als unerwartet', () => {
    expect(readableError(rejected('Die Datei fehlt.'))).toEqual({
      text: 'Die Datei fehlt.',
      details: undefined,
      kind: 'unexpected'
    })
  })

  it('zeigt einen Fehler der Oberfläche selbst mit seiner Meldung', () => {
    expect(readableError(new TypeError('x ist kein Ordner.'))).toEqual({
      text: 'x ist kein Ordner.',
      details: undefined
    })
  })

  it('zeigt bei einem Fehler mit Art den Text aus dem Katalog, ohne Details', () => {
    expect(readableError(ipcError(new Failed('gone', 'Die Session gibt es nicht mehr.')))).toEqual({
      text: 'Die Session gibt es nicht mehr.',
      details: undefined,
      kind: 'gone'
    })
  })

  it('kürzt langen Text auf die erste Zeile und legt den Rest unter Details', () => {
    const long = `Öffnen nicht möglich.\n    at Object.open (C:\\app\\main.js:10:5)\n    at run`
    const readable = readableError(rejected(long))
    expect(readable.text).toBe('Öffnen nicht möglich.')
    expect(readable.details).toBe(long)
  })

  it('nennt einen unbekannten Fehler ohne Text so, in der Sprache der App', () => {
    expect(readableError(undefined).text).toBe('Unbekannter Fehler.')
    expect(readableError(new Error('')).text).toBe('Unbekannter Fehler.')
    setLanguage('en')
    expect(readableError(rejected('')).text).toBe('Unknown error.')
  })

  it('nimmt einen Text, der kein Error ist, wie er ist', () => {
    expect(readableError('Zeitlimit überschritten.').text).toBe('Zeitlimit überschritten.')
  })
})
