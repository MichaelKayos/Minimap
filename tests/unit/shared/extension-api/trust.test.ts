/**
 * Die Vertrauensfrage je Ordner (erweiterungen/11, Q7): Vertrauen gilt je Umgebung und ist an den Inhalts-Hash jeder
 * Erweiterung unter `.minimap/extensions/` gebunden. Was gespeichert ist, wird mit Valibot gelesen; was nicht passt,
 * gilt als nicht vertraut. Neu oder geändert sagt die Frage je Erweiterung.
 */
import { describe, expect, it } from 'vitest'
import { contentText, trustedAfter, trustedIn, trustState } from '@src/shared/extension-api/trust'

const hashA = 'a'.repeat(64)
const hashB = 'b'.repeat(64)
const root = '/projekte/minimap'

describe('trustedIn: gespeichertes Vertrauen lesen', () => {
  it('liest die Hashes der Umgebung', () => {
    expect(trustedIn({ [root]: { team: hashA } }, root)).toEqual({ team: hashA })
  })

  it('ohne Eintrag der Umgebung kein Vertrauen; andere Umgebungen zählen nicht', () => {
    expect(trustedIn({ '/anderswo': { team: hashA } }, root)).toBeUndefined()
    expect(trustedIn(undefined, root)).toBeUndefined()
    expect(trustedIn([], root)).toBeUndefined()
  })

  it('Rückfall: was nicht passt, fällt weg; der Rest gilt', () => {
    expect(trustedIn({ [root]: { team: hashA, kaputt: 'kein-hash', Gross: hashB, zahl: 3 } }, root)).toEqual({
      team: hashA
    })
    expect(trustedIn({ [root]: 'kein Objekt' }, root)).toBeUndefined()
  })
})

describe('trustState: darf eine Erweiterung aus dem Ordner starten?', () => {
  it('bereit nur mit dem vertrauten Hash', () => {
    expect(trustState('team', hashA, { team: hashA })).toEqual({ kind: 'ready' })
  })

  it('ohne Vertrauen für den Ordner: nicht vertraut, ohne Marke (beim ersten Mal ist alles neu)', () => {
    expect(trustState('team', hashA, undefined)).toEqual({ kind: 'untrusted' })
  })

  it('nach dem Vertrauen hinzugekommen: neu; Inhalt geändert: geändert', () => {
    expect(trustState('neu-da', hashA, { team: hashA })).toEqual({ kind: 'untrusted', change: 'new' })
    expect(trustState('team', hashB, { team: hashA })).toEqual({ kind: 'untrusted', change: 'changed' })
  })
})

describe('trustedAfter: was „Vertrauen und starten“ speichert', () => {
  it('die bestätigten Hashes zu den bisherigen, nur für Erweiterungen, die es noch gibt', () => {
    expect(trustedAfter({ team: hashA, weg: hashA }, { neu: hashB }, ['team', 'neu'])).toEqual({
      team: hashA,
      neu: hashB
    })
  })

  it('ein bestätigter Hash ersetzt den alten', () => {
    expect(trustedAfter({ team: hashA }, { team: hashB }, ['team'])).toEqual({ team: hashB })
    expect(trustedAfter(undefined, { team: hashB }, ['team'])).toEqual({ team: hashB })
  })
})

describe('contentText: woraus der Hash einer Erweiterung entsteht', () => {
  it('Pfad und Hash jeder Datei, nach Pfad sortiert: gleiche Dateien, gleicher Text', () => {
    const one = contentText([
      { path: 'extension.json', digest: hashA },
      { path: 'dist/renderer.js', digest: hashB }
    ])
    const other = contentText([
      { path: 'dist/renderer.js', digest: hashB },
      { path: 'extension.json', digest: hashA }
    ])
    expect(one).toBe(other)
  })

  it('ein anderer Name oder Inhalt ergibt einen anderen Text', () => {
    const base = contentText([{ path: 'extension.json', digest: hashA }])
    expect(contentText([{ path: 'extension.json', digest: hashB }])).not.toBe(base)
    expect(contentText([{ path: 'manifest.json', digest: hashA }])).not.toBe(base)
    expect(contentText([])).not.toBe(base)
  })
})
