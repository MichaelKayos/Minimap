import { afterEach, describe, expect, it } from 'vitest'
import { Failed, failureFrom, ipcError } from '../../../../../src/shared/failure'
import { setLanguage } from '../../../../../src/renderer/src/composables/use-i18n'
import { readableError, readableFailure } from '../../../../../src/renderer/src/errors/readable-error'

/** So kommt eine abgelehnte Anfrage vom Transport an: markiert, ohne Vorsatz. */
const rejected = (message: string): Error => ipcError(new Error(message))

describe('lesbarer Fehler (U3)', () => {
  afterEach(() => setLanguage('de'))

  it('zeigt bei einer abgelehnten Anfrage ohne Art einen allgemeinen Satz, den rohen Text unter Details (technik/164)', () => {
    expect(readableError(rejected('Die Datei fehlt.'))).toEqual({
      text: 'Das hat nicht geklappt. Genaueres steht im Protokoll.',
      details: 'Die Datei fehlt.',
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

  it('zeigt für den rohen Fehler eines Handlers keinen absoluten Pfad, nur unter Details (technik/164)', () => {
    // So kommt ein Fehler ohne Art vom Router an (`tests/unit/main/ipc/router.test.ts`).
    const raw = "ENOENT: no such file or directory, open '/home/nutzer/projekt/.scratch/a.md'"
    const shown = readableError(rejected(raw))
    expect(shown.text).toBe('Das hat nicht geklappt. Genaueres steht im Protokoll.')
    expect(shown.text).not.toMatch(/\/home\//)
    expect(shown.details).toBe(raw)
  })

  it('kürzt langen Text auf die erste Zeile und legt den Rest unter Details', () => {
    const long = `Öffnen nicht möglich.\n    at Object.open (C:\\app\\main.js:10:5)\n    at run`
    const readable = readableError(new Error(long))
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

describe('Art eines Fehlers (failureFrom, technik/164)', () => {
  it('behält die Art einer markierten Ablehnung', () => {
    expect(failureFrom(ipcError(new Failed('busy', 'Gerade nicht.')))).toEqual({
      kind: 'busy',
      message: 'Gerade nicht.'
    })
    expect(readableFailure(ipcError(new Failed('elsewhere', 'Läuft woanders.')))).toEqual({
      kind: 'elsewhere',
      message: 'Läuft woanders.'
    })
  })

  it('ersetzt bei einer Ablehnung ohne Art den rohen Text durch den allgemeinen Satz', () => {
    const raw = ipcError(new Error("ENOENT: no such file or directory, open '/home/nutzer/geheim/a.md'"))
    expect(failureFrom(raw, 'allgemein')).toEqual({ kind: 'unexpected', message: 'allgemein' })
    expect(readableFailure(raw)).toEqual({
      kind: 'unexpected',
      message: 'Das hat nicht geklappt. Genaueres steht im Protokoll.'
    })
  })

  it('nimmt einen Fehler der Oberfläche selbst als unerwartet mit seinem Text', () => {
    expect(failureFrom(new Error('Brücke kaputt'), 'allgemein')).toEqual({
      kind: 'unexpected',
      message: 'Brücke kaputt'
    })
    expect(failureFrom(new Failed('gone', 'Fort.'))).toEqual({ kind: 'gone', message: 'Fort.' })
  })
})
