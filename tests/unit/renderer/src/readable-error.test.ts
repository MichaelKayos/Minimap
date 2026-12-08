import { afterEach, describe, expect, it } from 'vitest'
import { Failed, ipcError } from '../../../../src/shared/failure'
import { setLanguage } from '../../../../src/renderer/src/i18n'
import { readableError } from '../../../../src/renderer/src/readable-error'

/** So kommt eine abgelehnte Anfrage im Renderer an. */
const rejected = (channel: string, message: string): Error =>
  new Error(`Error invoking remote method '${channel}': Error: ${message}`)

describe('lesbarer Fehler (U3)', () => {
  afterEach(() => setLanguage('de'))

  it('nimmt den Vorsatz von Electron weg', () => {
    expect(readableError(rejected('environments:recent', 'Die Datei fehlt.'))).toEqual({
      text: 'Die Datei fehlt.',
      details: undefined
    })
  })

  it('nimmt auch einen anderen Fehlertyp im Vorsatz weg', () => {
    expect(readableError(new Error("Error invoking remote method 'a:b': TypeError: x ist kein Ordner.")).text)
      .toBe('x ist kein Ordner.')
  })

  it('zeigt bei einem Fehler mit Art den Text aus dem Katalog, ohne Details', () => {
    const marked = ipcError(new Failed('gone', 'Die Session gibt es nicht mehr.'))
    expect(readableError(rejected('sessions:resume', (marked as Error).message))).toEqual({
      text: 'Die Session gibt es nicht mehr.',
      details: undefined,
      kind: 'gone'
    })
  })

  it('kürzt langen Text auf die erste Zeile und legt den Rest unter Details', () => {
    const long = `Öffnen nicht möglich.\n    at Object.open (C:\\app\\main.js:10:5)\n    at run`
    const readable = readableError(rejected('terminal:open', long))
    expect(readable.text).toBe('Öffnen nicht möglich.')
    expect(readable.details).toBe(long)
  })

  it('nennt einen unbekannten Fehler ohne Text so, in der Sprache der App', () => {
    expect(readableError(undefined).text).toBe('Unbekannter Fehler.')
    expect(readableError(new Error('')).text).toBe('Unbekannter Fehler.')
    setLanguage('en')
    expect(readableError(rejected('x:y', '')).text).toBe('Unknown error.')
  })

  it('nimmt einen Text, der kein Error ist, wie er ist', () => {
    expect(readableError('Zeitlimit überschritten.').text).toBe('Zeitlimit überschritten.')
  })
})
