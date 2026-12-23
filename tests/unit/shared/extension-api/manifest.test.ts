import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { ownEventPayloadOf, readManifest, settingSchemaOf } from '@src/shared/extension-api/manifest'
import gueltigMitAktivierung from '@fixtures/erweiterungen/manifeste/gueltig/mit-aktivierung.json'
import gueltigMitFaehigkeit from '@fixtures/erweiterungen/manifeste/gueltig/mit-faehigkeit.json'
import gueltigMitMenue from '@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json'
import gueltigMitRibbon from '@fixtures/erweiterungen/manifeste/gueltig/mit-ribbon.json'
import gueltigMitStudioReiter from '@fixtures/erweiterungen/manifeste/gueltig/mit-studio-reiter.json'
import ungueltigRibbonSeiteFremd from '@fixtures/erweiterungen/manifeste/ungueltig/ribbon-seite-fremd.json'
import ungueltigRibbonBeforeUnbekannt from '@fixtures/erweiterungen/manifeste/ungueltig/ribbon-before-unbekannt.json'
import ungueltigRibbonSymbol from '@fixtures/erweiterungen/manifeste/ungueltig/ribbon-symbol.json'
import ungueltigRibbonGoBefehl from '@fixtures/erweiterungen/manifeste/ungueltig/ribbon-go-befehl.json'
import ungueltigRibbonUebersichtOhneSeite from '@fixtures/erweiterungen/manifeste/ungueltig/ribbon-uebersicht-ohne-seite.json'
import ungueltigBefehlMenueUnbekannt from '@fixtures/erweiterungen/manifeste/ungueltig/befehl-menue-unbekannt.json'
import ungueltigBefehlVorUnbekannt from '@fixtures/erweiterungen/manifeste/ungueltig/befehl-vor-unbekannt.json'
import ungueltigBefehlVorOhneMenue from '@fixtures/erweiterungen/manifeste/ungueltig/befehl-vor-ohne-menue.json'
import ungueltigBefehlKuerzelOhneUebersicht from '@fixtures/erweiterungen/manifeste/ungueltig/befehl-kuerzel-ohne-uebersicht.json'
import ungueltigBefehlKuerzelOhneZusatztaste from '@fixtures/erweiterungen/manifeste/ungueltig/befehl-kuerzel-ohne-zusatztaste.json'
import ungueltigBefehlUebersichtVorUnbekannt from '@fixtures/erweiterungen/manifeste/ungueltig/befehl-uebersicht-vor-unbekannt.json'
import ungueltigStatusWortFehltImKatalog from '@fixtures/erweiterungen/manifeste/ungueltig/status-wort-fehlt-im-katalog.json'
import ungueltigFaehigkeitOhneRenderer from '@fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-ohne-renderer.json'
import gueltigMitHauptFaehigkeit from '@fixtures/erweiterungen/manifeste/gueltig/mit-haupt-faehigkeit.json'
import ungueltigHauptFaehigkeitOhneMain from '@fixtures/erweiterungen/manifeste/ungueltig/haupt-faehigkeit-ohne-main.json'
import ungueltigFaehigkeitNurKern from '@fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-nur-kern.json'
import ungueltigVertrauenAufheben from '@fixtures/erweiterungen/manifeste/ungueltig/vertrauen-aufheben.json'
import ungueltigWerkzeugsatzFuerSessions from '@fixtures/erweiterungen/manifeste/ungueltig/werkzeugsatz-fuer-sessions.json'
import ungueltigFaehigkeitUnbekannt from '@fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-unbekannt.json'
import ungueltigAktivierungUnbekannt from '@fixtures/erweiterungen/manifeste/ungueltig/aktivierung-unbekannt.json'
import gueltigNurDaten from '@fixtures/erweiterungen/manifeste/gueltig/nur-daten.json'
import gueltigNurEnglisch from '@fixtures/erweiterungen/manifeste/gueltig/nur-englisch.json'
import gueltigVollstaendig from '@fixtures/erweiterungen/manifeste/gueltig/vollstaendig.json'
import ungueltigAuswahlOhneVorgabe from '@fixtures/erweiterungen/manifeste/ungueltig/auswahl-ohne-vorgabe.json'
import ungueltigBietetDienst from '@fixtures/erweiterungen/manifeste/ungueltig/bietet-dienst.json'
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
  'mit-aktivierung.json': gueltigMitAktivierung,
  'mit-faehigkeit.json': gueltigMitFaehigkeit,
  'mit-haupt-faehigkeit.json': gueltigMitHauptFaehigkeit,
  'mit-menue.json': gueltigMitMenue,
  'mit-ribbon.json': gueltigMitRibbon,
  'mit-studio-reiter.json': gueltigMitStudioReiter,
  'nur-daten.json': gueltigNurDaten,
  'nur-englisch.json': gueltigNurEnglisch,
  'vollstaendig.json': gueltigVollstaendig
}
const invalid: Record<string, unknown> = {
  'aktivierung-unbekannt.json': ungueltigAktivierungUnbekannt,
  'auswahl-ohne-vorgabe.json': ungueltigAuswahlOhneVorgabe,
  'befehl-name.json': ungueltigBefehlName,
  'befehl-menue-unbekannt.json': ungueltigBefehlMenueUnbekannt,
  'befehl-vor-unbekannt.json': ungueltigBefehlVorUnbekannt,
  'befehl-vor-ohne-menue.json': ungueltigBefehlVorOhneMenue,
  'befehl-kuerzel-ohne-uebersicht.json': ungueltigBefehlKuerzelOhneUebersicht,
  'befehl-kuerzel-ohne-zusatztaste.json': ungueltigBefehlKuerzelOhneZusatztaste,
  'befehl-uebersicht-vor-unbekannt.json': ungueltigBefehlUebersichtVorUnbekannt,
  'status-wort-fehlt-im-katalog.json': ungueltigStatusWortFehltImKatalog,
  'ribbon-seite-fremd.json': ungueltigRibbonSeiteFremd,
  'ribbon-before-unbekannt.json': ungueltigRibbonBeforeUnbekannt,
  'ribbon-symbol.json': ungueltigRibbonSymbol,
  'ribbon-go-befehl.json': ungueltigRibbonGoBefehl,
  'ribbon-uebersicht-ohne-seite.json': ungueltigRibbonUebersichtOhneSeite,
  'bietet-dienst.json': ungueltigBietetDienst,
  'einstellung-art.json': ungueltigEinstellungArt,
  'ereignis-freier-text.json': ungueltigEreignisFreierText,
  'ereignis-name.json': ungueltigEreignisName,
  'ereignis-titel-fehlt.json': ungueltigEreignisTitelFehlt,
  'einstieg-absolut.json': ungueltigEinstiegAbsolut,
  'einstieg-nach-draussen.json': ungueltigEinstiegNachDraussen,
  'einstieg-typescript.json': ungueltigEinstiegTypescript,
  'faehigkeit-nur-kern.json': ungueltigFaehigkeitNurKern,
  // Die Ausnahme von der Vertrauensfrage bietet nur der Kern an (erweiterungen/32, Entscheidung 4).
  'vertrauen-aufheben.json': ungueltigVertrauenAufheben,
  // Werkzeugsätze für Sessions bieten vorerst nur Kern-Erweiterungen an (erweiterungen/32, Entscheidung 7).
  'werkzeugsatz-fuer-sessions.json': ungueltigWerkzeugsatzFuerSessions,
  'faehigkeit-ohne-renderer.json': ungueltigFaehigkeitOhneRenderer,
  'faehigkeit-unbekannt.json': ungueltigFaehigkeitUnbekannt,
  'haupt-faehigkeit-ohne-main.json': ungueltigHauptFaehigkeitOhneMain,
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
  'befehl-menue-unbekannt.json': 'contributes.commands.zaehlen.menu',
  'befehl-vor-unbekannt.json': 'contributes.commands.zaehlen.before',
  'befehl-vor-ohne-menue.json': 'contributes.commands.zaehlen.before',
  'befehl-kuerzel-ohne-uebersicht.json': 'contributes.commands.zaehlen.overview',
  'befehl-kuerzel-ohne-zusatztaste.json': 'contributes.commands.zaehlen.keys',
  'befehl-uebersicht-vor-unbekannt.json': 'contributes.commands.zaehlen.overview.before',
  'status-wort-fehlt-im-katalog.json': 'contributes.status.words.0',
  'ribbon-seite-fremd.json': 'contributes.ribbonAreas.liste.page',
  'ribbon-before-unbekannt.json': 'contributes.ribbonAreas.liste.before',
  'ribbon-symbol.json': 'contributes.ribbonAreas.liste.icon',
  'ribbon-go-befehl.json': 'contributes.commands.go-liste',
  'ribbon-uebersicht-ohne-seite.json': 'contributes.ribbonAreas.liste.page',
  'vorgabe-ausserhalb.json': 'settings.grenze.default',
  'auswahl-ohne-vorgabe.json': 'settings.ansicht.default',
  'einstellung-art.json': 'settings.farbe',
  'nutzt-sich-selbst.json': 'uses',
  'bietet-dienst.json': 'provides',
  'ereignis-titel-fehlt.json': 'events.gezaehlt.title',
  'ereignis-freier-text.json': 'events.gezaehlt.payload.notiz',
  'ereignis-name.json': 'events',
  'aktivierung-unbekannt.json': 'activation.events.0',
  'faehigkeit-unbekannt.json': 'capabilities',
  'faehigkeit-nur-kern.json': 'capabilities',
  'vertrauen-aufheben.json': 'capabilities',
  'werkzeugsatz-fuer-sessions.json': 'capabilities',
  'haupt-faehigkeit-ohne-main.json': 'capabilities',
  'faehigkeit-ohne-renderer.json': 'capabilities',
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

  it('Fähigkeiten (erweiterungen/26): Renderer-Fähigkeiten gelten; unbekannte mit Pfad capabilities', () => {
    const read = readManifest(json('gueltig', 'mit-faehigkeit.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    expect(read.manifest.capabilities).toEqual(['agent-directory'])
    expect(readManifest(json('ungueltig', 'faehigkeit-unbekannt.json'))).toEqual({
      reason: 'invalid-manifest',
      issues: ['capabilities']
    })
    // Ein Reiter des Studios: eine Fähigkeit im Namensraum einer Kern-Erweiterung anbieten geht (erweiterungen/36).
    const tab = readManifest(json('gueltig', 'mit-studio-reiter.json'))
    if ('reason' in tab) throw new Error(tab.issues.join(', '))
    expect(tab.manifest.capabilities).toEqual(['design-studio.tabs'])
    // Ohne Renderer-Bündel gibt es keine Umsetzung.
    expect(readManifest(json('ungueltig', 'faehigkeit-ohne-renderer.json'))).toEqual({
      reason: 'invalid-manifest',
      issues: ['capabilities']
    })
  })

  it('Haupt-Fähigkeiten (erweiterungen/35): message-delivery mit main gilt; ohne main oder nur für den Kern mit Pfad capabilities', () => {
    const read = readManifest(json('gueltig', 'mit-haupt-faehigkeit.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    expect(read.manifest.capabilities).toEqual(['message-delivery'])
    // Ohne Haupt-Bündel antwortet niemand im Erweiterungs-Host.
    expect(readManifest(json('ungueltig', 'haupt-faehigkeit-ohne-main.json'))).toEqual({
      reason: 'invalid-manifest',
      issues: ['capabilities']
    })
    // review-threads bleibt dem Kern vorbehalten (Entscheidung 3), auch mit beiden Bündeln.
    expect(readManifest(json('ungueltig', 'faehigkeit-nur-kern.json'))).toEqual({
      reason: 'invalid-manifest',
      issues: ['capabilities']
    })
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
      contributes: { commands: {}, pages: {}, paneKinds: {}, ribbonAreas: {} },
      settings: {},
      uses: []
    })
    expect(read.manifest).not.toHaveProperty('main')
    expect(read.manifest).not.toHaveProperty('provides')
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

  it('Menü, Kürzel und Statuswörter (erweiterungen/28): genau der Pfad des Feldes, sonst nichts', () => {
    const read = readManifest(json('gueltig', 'mit-menue.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    expect(read.manifest.contributes.commands['zaehlen']).toMatchObject({ menu: 'view', keys: 'Mod+Alt+K' })
    expect(read.manifest.contributes.status?.words).toEqual(['counted', 'cleared'])
    for (const [file, path] of [
      ['befehl-menue-unbekannt.json', 'contributes.commands.zaehlen.menu'],
      ['befehl-vor-unbekannt.json', 'contributes.commands.zaehlen.before'],
      ['befehl-vor-ohne-menue.json', 'contributes.commands.zaehlen.before'],
      ['befehl-kuerzel-ohne-uebersicht.json', 'contributes.commands.zaehlen.overview'],
      ['befehl-kuerzel-ohne-zusatztaste.json', 'contributes.commands.zaehlen.keys'],
      ['befehl-uebersicht-vor-unbekannt.json', 'contributes.commands.zaehlen.overview.before'],
      ['status-wort-fehlt-im-katalog.json', 'contributes.status.words.0']
    ] as const)
      expect(readManifest(json('ungueltig', file)), file).toEqual({ reason: 'invalid-manifest', issues: [path] })
  })

  it('Ribbon-Bereiche und eigener Abschnitt (erweiterungen/29): genau der Pfad des Feldes, sonst nichts', () => {
    const read = readManifest(json('gueltig', 'mit-ribbon.json'))
    if ('reason' in read) throw new Error(read.issues.join(', '))
    expect(read.manifest.contributes.ribbonAreas['liste']).toMatchObject({ overview: true, page: 'uebersicht' })
    expect(read.manifest.contributes.settingsSection).toBe(true)
    for (const [file, path] of [
      ['ribbon-seite-fremd.json', 'contributes.ribbonAreas.liste.page'],
      ['ribbon-before-unbekannt.json', 'contributes.ribbonAreas.liste.before'],
      ['ribbon-symbol.json', 'contributes.ribbonAreas.liste.icon'],
      ['ribbon-go-befehl.json', 'contributes.commands.go-liste'],
      ['ribbon-uebersicht-ohne-seite.json', 'contributes.ribbonAreas.liste.page']
    ] as const)
      expect(readManifest(json('ungueltig', file)), file).toEqual({ reason: 'invalid-manifest', issues: [path] })
    const flag = { ...gueltigMitRibbon, contributes: { ...gueltigMitRibbon.contributes, settingsSection: false } }
    expect(readManifest(flag)).toEqual({ reason: 'invalid-manifest', issues: ['contributes.settingsSection'] })
  })
})
