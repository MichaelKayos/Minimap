import { describe, expect, it } from 'vitest'
import {
  isDesignFilePath,
  linkText,
  readLinkText,
  readSettingsText,
  settingsWithDefault
} from '@src/shared/studio/design-system-files'

const id = 'ds-01m9ka00000000000a'
const other = 'ds-01m9ka00000000000b'

describe('Verweis link.json (D13)', () => {
  it('liest einen Pfad im Projekt, der auf eine DESIGN.md zeigt', () => {
    expect(readLinkText(linkText('docs/DESIGN.md')!)).toEqual({ kind: 'ok', value: { path: 'docs/DESIGN.md' } })
    expect(readLinkText('{"path":"DESIGN.md"}')).toEqual({ kind: 'ok', value: { path: 'DESIGN.md' } })
  })

  it.each(['../DESIGN.md', '/etc/DESIGN.md', 'C:/x/DESIGN.md', 'docs\\DESIGN.md', 'docs//DESIGN.md', 'docs/README.md'])(
    'weist den Pfad %s ab',
    (path) => {
      expect(isDesignFilePath(path)).toBe(false)
      expect(linkText(path)).toBeUndefined()
      expect(readLinkText(JSON.stringify({ schema_version: 1, path }))).toEqual({ reason: 'invalid-fields' })
    }
  )

  it('liefert Gründe für kaputte Dateien und liest eine neuere Fassung nur zur Anzeige', () => {
    expect(readLinkText('<<<<<<< a\n{}\n>>>>>>> b\n')).toEqual({ reason: 'conflicted' })
    expect(readLinkText('kein json')).toEqual({ reason: 'invalid-format' })
    expect(readLinkText('{"schema_version":2,"path":"a/DESIGN.md","mode":"x"}')).toEqual({
      kind: 'newer',
      schemaVersion: 2,
      value: { path: 'a/DESIGN.md' }
    })
    expect(readLinkText('{"schema_version":2,"path":"../x"}')).toEqual({ kind: 'newer', schemaVersion: 2, value: {} })
  })
})

describe('Standard in design-systems.json (D3)', () => {
  it('liest den Standard; ohne Schlüssel ist keiner gesetzt', () => {
    expect(readSettingsText(`{"schema_version":1,"default":"${id}"}`)).toEqual({ kind: 'ok', value: { default: id } })
    expect(readSettingsText('{}')).toEqual({ kind: 'ok', value: { default: null } })
    expect(readSettingsText('{"default":"pr-01m9ka00000000000a"}')).toEqual({ reason: 'invalid-fields' })
  })

  it('setzt den Standard und behält fremde Schlüssel', () => {
    const created = settingsWithDefault(undefined, id)
    expect(created).toEqual({ text: `{\n  "schema_version": 1,\n  "default": "${id}"\n}\n` })
    const changed = settingsWithDefault(`{"team":"x","default":"${id}","schema_version":1}`, other)
    expect('text' in changed && JSON.parse(changed.text)).toEqual({ team: 'x', default: other, schema_version: 1 })
  })

  it('schreibt nie in eine neuere Fassung, eine kaputte Datei oder mit falscher ID', () => {
    expect(settingsWithDefault('{"schema_version":2}', id)).toEqual({ reason: 'newer-version' })
    expect(settingsWithDefault('{"default":', id)).toEqual({ reason: 'invalid-format' })
    expect(settingsWithDefault('{}', 'ds-x')).toEqual({ reason: 'invalid-fields' })
  })
})
