/**
 * Die Einträge der Nutzer-Erweiterungen in der Liste der Erweiterungen (erweiterungen/10, Q16, Q18, Q19): Ort,
 * Zustand als Wort, Einstellungen aus dem Manifest, Name in der Sprache des Fensters mit Rückfall auf Englisch.
 */
import { describe, expect, it } from 'vitest'
import { readUserExtensions, userEntries, type LoadedExtension } from '@src/renderer/src/extensions/user-entries'

/**
 * Welche laufen, wie die Liste sie zeigt (`on`). Seit erweiterungen/25 rechnet das Register des Fensters die
 * laufenden für Kern und Nutzer (Store `plugin-register`); `userEntries` rechnet mit denselben Funktionen.
 */
const userRunning = (
  list: readonly LoadedExtension[],
  switches: { disabled: readonly string[]; core: readonly string[] }
): ReadonlySet<string> =>
  new Set(
    userEntries(list, { ...switches, values: {}, language: 'en' }).flatMap(({ id, state }) =>
      state.kind === 'on' ? [id] : []
    )
  )

const zaehler = {
  id: 'zaehler',
  name: 'Zähler',
  version: '1.2.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  contributes: { commands: { zaehlen: { title: 'count' } }, pages: { uebersicht: { title: 'overview' } } },
  settings: {
    nurOffen: { type: 'boolean', default: true, title: 'openOnly' },
    art: { type: 'choice', default: 'kurz', options: ['kurz', 'lang'], title: 'kind' },
    grenze: { type: 'number', default: 3, min: 1, max: 9, title: 'limit' },
    name: { type: 'string', default: '', title: 'label' }
  },
  messages: {
    en: {
      name: 'Counter',
      count: 'Count',
      overview: 'Overview',
      openOnly: 'Open only',
      kind: 'Kind',
      limit: 'Limit',
      label: 'Label'
    },
    de: { name: 'Zähler', openOnly: 'Nur offene' }
  }
}

const listed = readUserExtensions([
  { id: 'zaehler', place: 'user', state: { kind: 'ready' }, manifest: zaehler },
  {
    id: 'braucht',
    place: 'user',
    state: { kind: 'ready' },
    manifest: { ...zaehler, id: 'braucht', name: 'Braucht', uses: ['fehlt'] }
  },
  { id: 'kaputt', place: 'user', state: { kind: 'failed', reason: 'invalid-manifest' } },
  { id: 'team', place: 'folder', state: { kind: 'untrusted' }, manifest: { ...zaehler, id: 'team', main: 'main.js' } }
])

describe('userEntries (erweiterungen/10)', () => {
  it('Ort, Version, Teile und Zustand als Wort; aus dem Ordner nicht vertraut', () => {
    const entries = userEntries(listed, { disabled: [], core: [], values: {}, language: 'de' })
    expect(entries.map(({ id, origin, state, parts, version }) => ({ id, origin, state, parts, version }))).toEqual([
      { id: 'zaehler', origin: 'user', state: { kind: 'on' }, parts: 'renderer', version: '1.2.0' },
      {
        id: 'braucht',
        origin: 'user',
        state: { kind: 'needs', dependency: 'fehlt' },
        parts: 'renderer',
        version: '1.2.0'
      },
      { id: 'kaputt', origin: 'user', state: { kind: 'failed', reason: 'invalid-manifest' }, parts: 'files' },
      { id: 'team', origin: 'folder', state: { kind: 'untrusted' }, parts: 'main', version: '1.2.0' }
    ])
  })

  it('abgeschaltet über den Schalter (pluginSwitches): aus; wer sie nutzt, braucht sie', () => {
    const withUses = readUserExtensions([
      { id: 'zaehler', place: 'user', state: { kind: 'ready' }, manifest: zaehler },
      {
        id: 'nutzer',
        place: 'user',
        state: { kind: 'ready' },
        manifest: { ...zaehler, id: 'nutzer', uses: ['zaehler'] }
      }
    ])
    const entries = userEntries(withUses, { disabled: ['zaehler'], core: [], values: {}, language: 'en' })
    expect(entries.map(({ state }) => state)).toEqual([{ kind: 'off' }, { kind: 'needs', dependency: 'Counter' }])
    expect([...userRunning(withUses, { disabled: ['zaehler'], core: [] })]).toEqual([])
    expect([...userRunning(withUses, { disabled: [], core: [] })]).toEqual(['zaehler', 'nutzer'])
  })

  it('schlug eine Voraussetzung im Host fehl: fehlgeschlagen mit Grund; wer sie nutzt, braucht sie (Q22)', () => {
    const withUses = readUserExtensions([
      { id: 'zaehler', place: 'user', state: { kind: 'failed', reason: 'load-failed' }, manifest: zaehler },
      {
        id: 'nutzer',
        place: 'user',
        state: { kind: 'ready' },
        manifest: { ...zaehler, id: 'nutzer', uses: ['zaehler'] }
      }
    ])
    const entries = userEntries(withUses, { disabled: [], core: [], values: {}, language: 'en' })
    expect(entries.map(({ state }) => state)).toEqual([
      { kind: 'failed', reason: 'load-failed' },
      { kind: 'needs', dependency: 'Counter' }
    ])
  })

  it('eine Kern-Erweiterung, die läuft, erfüllt uses', () => {
    const usesCore = readUserExtensions([
      { id: 'x', place: 'user', state: { kind: 'ready' }, manifest: { ...zaehler, id: 'x', uses: ['inbox'] } }
    ])
    expect(userEntries(usesCore, { disabled: [], core: ['inbox'], values: {}, language: 'de' })[0]?.state).toEqual({
      kind: 'on'
    })
  })

  it('Name und Einstellungen in der Sprache des Fensters, sonst Englisch (Q19); Werte gespeichert oder Vorgabe', () => {
    const [entry] = userEntries(listed, {
      disabled: [],
      core: [],
      values: { zaehler: { grenze: 7 } },
      language: 'de'
    })
    expect(entry?.name).toEqual({ en: 'Counter', de: 'Zähler' })
    expect(entry?.settings).toEqual([
      { key: 'nurOffen', label: { en: 'Open only', de: 'Nur offene' }, kind: 'boolean', value: true },
      {
        key: 'art',
        label: { en: 'Kind' },
        kind: 'choice',
        value: 'kurz',
        options: [
          { value: 'kurz', label: { en: 'kurz' } },
          { value: 'lang', label: { en: 'lang' } }
        ]
      },
      { key: 'grenze', label: { en: 'Limit' }, kind: 'number', value: 7, min: 1, max: 9 },
      { key: 'name', label: { en: 'Label' }, kind: 'text', value: '' }
    ])
  })

  it('ein gespeicherter Wert außerhalb der Grenzen oder der falschen Art gilt als Vorgabe, wie im Client (Q18)', () => {
    const values = (stored: Record<string, boolean | number | string>) =>
      userEntries(listed, { disabled: [], core: [], values: { zaehler: stored }, language: 'en' })[0]?.settings?.map(
        (field) => [field.key, field.value]
      )
    expect(values({ grenze: 12, art: 'mittel', nurOffen: 'ja', name: 4 })).toEqual([
      ['nurOffen', true],
      ['art', 'kurz'],
      ['grenze', 3],
      ['name', '']
    ])
    expect(values({ grenze: 0 })?.find(([key]) => key === 'grenze')).toEqual(['grenze', 3])
  })

  it('nach einer Änderung im Ordner: nicht vertraut, mit „neu“ oder „geändert“ für die Frage (erweiterungen/11)', () => {
    const hash = 'a'.repeat(64)
    const changed = readUserExtensions([
      {
        id: 'team',
        place: 'folder',
        state: { kind: 'untrusted', change: 'changed' },
        manifest: { ...zaehler, id: 'team' },
        hash
      },
      { id: 'neu', place: 'folder', state: { kind: 'ready' }, manifest: { ...zaehler, id: 'neu' }, hash, scope: 'f1' }
    ])
    expect(changed.map(({ hash: one, scope }) => ({ one, scope }))).toEqual([
      { one: hash, scope: undefined },
      { one: hash, scope: 'f1' }
    ])
    const entries = userEntries(changed, { disabled: [], core: [], values: {}, language: 'de' })
    expect(entries.map(({ state, change }) => ({ state, change }))).toEqual([
      { state: { kind: 'untrusted' }, change: 'changed' },
      { state: { kind: 'on' }, change: undefined }
    ])
  })

  it('wer unter intercepts eine Ebene erklärt, ist als Eingreifer markiert (architecture/136)', () => {
    const read = readUserExtensions([
      {
        id: 'wache',
        place: 'user',
        state: { kind: 'ready' },
        manifest: { ...zaehler, id: 'wache', main: 'main.js', intercepts: { task: { reasons: ['gesperrt'] } } }
      },
      { id: 'zaehler', place: 'user', state: { kind: 'ready' }, manifest: zaehler }
    ])
    const entries = userEntries(read, { disabled: [], core: [], values: {}, language: 'de' })
    expect(entries.map(({ id, intercepts }) => ({ id, intercepts }))).toEqual([
      { id: 'wache', intercepts: true },
      { id: 'zaehler', intercepts: undefined }
    ])
  })

  it('ein Manifest, das die Oberfläche nicht lesen kann, zählt als ungültig', () => {
    const [broken] = readUserExtensions([{ id: 'x', place: 'user', state: { kind: 'ready' }, manifest: { id: 'x' } }])
    expect(broken).toEqual({ id: 'x', place: 'user', state: { kind: 'failed', reason: 'invalid-manifest' } })
  })
})
