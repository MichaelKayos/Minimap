import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { ownEventPayloadOf, readManifest, settingSchemaOf } from '@src/shared/extension-api/manifest'
import gueltigNurDaten from '@fixtures/erweiterungen/manifeste/gueltig/nur-daten.json'
import gueltigNurEnglisch from '@fixtures/erweiterungen/manifeste/gueltig/nur-englisch.json'
import gueltigVollstaendig from '@fixtures/erweiterungen/manifeste/gueltig/vollstaendig.json'
import ungueltigAuswahlOhneVorgabe from '@fixtures/erweiterungen/manifeste/ungueltig/auswahl-ohne-vorgabe.json'
import ungueltigBefehlName from '@fixtures/erweiterungen/manifeste/ungueltig/befehl-name.json'
import ungueltigEreignisFreierText from '@fixtures/erweiterungen/manifeste/ungueltig/ereignis-freier-text.json'
import ungueltigEreignisName from '@fixtures/erweiterungen/manifeste/ungueltig/ereignis-name.json'
import ungueltigEreignisTitelFehlt from '@fixtures/erweiterungen/manifeste/ungueltig/ereignis-titel-fehlt.json'
import ungueltigEinstellungArt from '@fixtures/erweiterungen/manifeste/ungueltig/einstellung-art.json'
import ungueltigEinstiegAbsolut from '@fixtures/erweiterungen/manifeste/ungueltig/einstieg-absolut.json'
import ungueltigEinstiegNachDraussen from '@fixtures/erweiterungen/manifeste/ungueltig/einstieg-nach-draussen.json'
import ungueltigEinstiegTypescript from '@fixtures/erweiterungen/manifeste/ungueltig/einstieg-typescript.json'
import ungueltigIdGross from '@fixtures/erweiterungen/manifeste/ungueltig/id-gross.json'
import ungueltigKeinObjekt from '@fixtures/erweiterungen/manifeste/ungueltig/kein-objekt.json'
import ungueltigNutztSichSelbst from '@fixtures/erweiterungen/manifeste/ungueltig/nutzt-sich-selbst.json'
import ungueltigOhneEnglisch from '@fixtures/erweiterungen/manifeste/ungueltig/ohne-englisch.json'
import ungueltigOhneVersion from '@fixtures/erweiterungen/manifeste/ungueltig/ohne-version.json'
import ungueltigTitelFehltImKatalog from '@fixtures/erweiterungen/manifeste/ungueltig/titel-fehlt-im-katalog.json'
import ungueltigVersionKeinSemver from '@fixtures/erweiterungen/manifeste/ungueltig/version-kein-semver.json'
import ungueltigVorgabeAusserhalb from '@fixtures/erweiterungen/manifeste/ungueltig/vorgabe-ausserhalb.json'

const valid: Record<string, unknown> = {
  'nur-daten.json': gueltigNurDaten,
  'nur-englisch.json': gueltigNurEnglisch,
  'vollstaendig.json': gueltigVollstaendig
}
const invalid: Record<string, unknown> = {
  'auswahl-ohne-vorgabe.json': ungueltigAuswahlOhneVorgabe,
  'befehl-name.json': ungueltigBefehlName,
  'einstellung-art.json': ungueltigEinstellungArt,
  'ereignis-freier-text.json': ungueltigEreignisFreierText,
  'ereignis-name.json': ungueltigEreignisName,
  'ereignis-titel-fehlt.json': ungueltigEreignisTitelFehlt,
  'einstieg-absolut.json': ungueltigEinstiegAbsolut,
  'einstieg-nach-draussen.json': ungueltigEinstiegNachDraussen,
  'einstieg-typescript.json': ungueltigEinstiegTypescript,
  'id-gross.json': ungueltigIdGross,
  'kein-objekt.json': ungueltigKeinObjekt,
  'nutzt-sich-selbst.json': ungueltigNutztSichSelbst,
  'ohne-englisch.json': ungueltigOhneEnglisch,
  'ohne-version.json': ungueltigOhneVersion,
  'titel-fehlt-im-katalog.json': ungueltigTitelFehltImKatalog,
  'version-kein-semver.json': ungueltigVersionKeinSemver,
  'vorgabe-ausserhalb.json': ungueltigVorgabeAusserhalb
}
const json = (kind: 'gueltig' | 'ungueltig', file: string): unknown => (kind === 'gueltig' ? valid : invalid)[file]

/** Je ungültigem Manifest die Stelle, an der es scheitert (Anfang des Pfads). */
const failing: Record<string, string> = {
  'id-gross.json': 'id',
  'ohne-version.json': 'version',
  'version-kein-semver.json': 'version',
  'einstieg-nach-draussen.json': 'main',
  'einstieg-absolut.json': 'renderer',
  'einstieg-typescript.json': 'renderer',
  'ohne-englisch.json': 'messages.en',
  'titel-fehlt-im-katalog.json': 'contributes.commands.zaehlen.title',
  'befehl-name.json': 'contributes.commands',
  'vorgabe-ausserhalb.json': 'settings.grenze.default',
  'auswahl-ohne-vorgabe.json': 'settings.ansicht.default',
  'einstellung-art.json': 'settings.farbe',
  'nutzt-sich-selbst.json': 'uses',
  'ereignis-titel-fehlt.json': 'events.gezaehlt.title',
  'ereignis-freier-text.json': 'events.gezaehlt.payload.notiz',
  'ereignis-name.json': 'events',
  'kein-objekt.json': ''
}

describe('Manifest extension.json (erweiterungen/09, Q15)', () => {
  it.each(Object.keys(valid))('liest das gültige Manifest %s', (file) => {
    const read = readManifest(json('gueltig', file))
    expect(read).not.toHaveProperty('reason')
  })

  it('jedes geladene ungültige Fixture hat eine erwartete Stelle, und jede erwartete Stelle ein Fixture', () => {
    expect(Object.keys(invalid).toSorted()).toEqual(Object.keys(failing).toSorted())
  })

  it.each(Object.entries(failing))('weist %s ab, mit Grund und Stelle %s', (file, path) => {
    const read = readManifest(json('ungueltig', file))
    if (!('reason' in read)) throw new Error(`${file} wurde angenommen`)
    expect(read.reason).toBe('invalid-manifest')
    expect(
      read.issues.some((issue) => issue.startsWith(path)),
      read.issues.join(', ')
    ).toBe(true)
  })

  it('liest die Daten des vollständigen Manifests mit Vorgaben', () => {
    const read = readManifest(json('gueltig', 'vollstaendig.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    const { manifest } = read
    expect(manifest.id).toBe('ticket-zaehler')
    expect(manifest.contributes.commands['zaehlen']).toEqual({ title: 'count' })
    expect(manifest.uses).toEqual(['andere'])
    expect(manifest.settings['nurOffen']?.scope).toBe('folder')
    expect(manifest.settings['grenze']?.scope).toBe('app')
    expect(manifest.messages.de?.['count']).toBe('Tickets zählen')
  })

  it('ohne Beiträge, Einstellungen und Abhängigkeiten gelten leere', () => {
    const read = readManifest(json('gueltig', 'nur-daten.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    expect(read.manifest).toMatchObject({
      contributes: { commands: {}, pages: {}, paneKinds: {} },
      settings: {},
      provides: [],
      uses: []
    })
    expect(read.manifest).not.toHaveProperty('main')
  })

  it('macht aus jeder Einstellung ein Schema mit Vorgabe: Ein falscher Wert fällt auf sie zurück', () => {
    const read = readManifest(json('gueltig', 'vollstaendig.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    const { grenze, nurOffen, ansicht, praefix } = read.manifest.settings
    if (!grenze || !nurOffen || !ansicht || !praefix) throw new Error('Einstellung fehlt')
    expect(v.parse(settingSchemaOf(grenze), 7)).toBe(7)
    expect(v.parse(settingSchemaOf(grenze), 99)).toBe(5)
    expect(v.parse(settingSchemaOf(grenze), 'sieben')).toBe(5)
    expect(v.parse(settingSchemaOf(grenze), undefined)).toBe(5)
    expect(v.parse(settingSchemaOf(nurOffen), false)).toBe(false)
    expect(v.parse(settingSchemaOf(ansicht), 'raster')).toBe('raster')
    expect(v.parse(settingSchemaOf(ansicht), 'karte')).toBe('liste')
    expect(v.parse(settingSchemaOf(praefix), 'x'.repeat(21))).toBe('')
  })
})

describe('Eigene Ereignisse ext.<id>.* im Manifest (erweiterungen/16, Q32)', () => {
  it('liest je Ereignis Titel und Nutzlast; ohne Nutzlast ist sie leer, ohne events gibt es keine', () => {
    const read = readManifest(json('gueltig', 'vollstaendig.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    expect(read.manifest.events['gezaehlt']).toEqual({
      title: 'counted',
      payload: { environment: { type: 'id' }, art: { type: 'choice', options: ['offen', 'alle'] } }
    })
    expect(read.manifest.events['geleert']).toEqual({ title: 'cleared', payload: {} })
    const ohne = readManifest(json('gueltig', 'nur-daten.json'))
    if ('reason' in ohne) throw new Error(ohne.issues.join(', '))
    expect(ohne.manifest.events).toEqual({})
  })

  it('macht aus der Nutzlast ein Schema: nur Kennungen und Wörter der Auswahl, alle Felder, nichts dazu (Q31)', () => {
    const read = readManifest(json('gueltig', 'vollstaendig.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    const spec = read.manifest.events['gezaehlt']
    if (!spec) throw new Error('Ereignis fehlt')
    const schema = ownEventPayloadOf(spec)
    expect(v.is(schema, { environment: '/repo', art: 'offen' })).toBe(true)
    expect(v.is(schema, { environment: '/repo', art: 'manche' })).toBe(false)
    expect(v.is(schema, { environment: '/repo' })).toBe(false)
    expect(v.is(schema, { environment: '/repo', art: 'alle', text: 'Inhalt' })).toBe(false)
    expect(v.is(schema, { environment: 'zwei\nzeilen', art: 'alle' })).toBe(false)
    expect(v.is(schema, { environment: 'x'.repeat(4097), art: 'alle' })).toBe(false)
    expect(v.is(schema, { environment: 7, art: 'alle' })).toBe(false)
  })
})
