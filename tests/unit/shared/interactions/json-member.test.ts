// Ticket 38: Eine Übernahme in eine JSON-Konfiguration setzt genau ein Mitglied. Dieselbe Übernahme ein zweites Mal
// ändert nichts; was kein JSON-Objekt ist, wird nicht überschrieben.
import { describe, expect, it } from 'vitest'
import { memberOf, withMember } from '@src/shared/interactions/json-member'

describe('Mitglied einer JSON-Konfiguration', () => {
  it('legt eine fehlende Datei mit dem Mitglied und den Objekten auf dem Weg an', () => {
    expect(withMember(undefined, '/release/pilot', { audience: 'pilot' })).toBe(
      '{\n  "release": {\n    "pilot": {\n      "audience": "pilot"\n    }\n  }\n}\n'
    )
  })

  it('ändert nur die Stelle und behält Reihenfolge, Einrückung und Zeilenende', () => {
    const text = '{\r\n\t"name": "Release",\r\n\t"release": {\r\n\t\t"channel": "beta"\r\n\t}\r\n}\r\n'
    const after = withMember(text, '/release/pilot', 'on')
    expect(after).toBe(
      '{\r\n\t"name": "Release",\r\n\t"release": {\r\n\t\t"channel": "beta",\r\n\t\t"pilot": "on"\r\n\t}\r\n}\r\n'
    )
    expect(memberOf(after as string, '/release/pilot')).toBe('on')
  })

  it('gibt den Text unverändert zurück, wenn dort schon derselbe Wert steht', () => {
    const text = '{ "release": { "pilot": { "b": 2, "a": 1 } } }'
    expect(withMember(text, '/release/pilot', { a: 1, b: 2 })).toBe(text)
  })

  it('ersetzt einen anderen Wert an der Stelle', () => {
    expect(JSON.parse(withMember('{"a":{"b":1}}', '/a/b', 2) as string)).toEqual({ a: { b: 2 } })
  })

  it('überschreibt weder ungültiges JSON noch eine Liste noch einen Wert auf dem Weg', () => {
    expect(withMember('{ "a": ', '/a', 1)).toEqual({ problem: 'not-json' })
    expect(withMember('[1]', '/a', 1)).toEqual({ problem: 'not-object' })
    expect(withMember('{ "a": 3 }', '/a/b', 1)).toEqual({ problem: 'not-object' })
    expect(withMember('{ "a": [] }', '/a/b', 1)).toEqual({ problem: 'not-object' })
  })

  it('nimmt eine leere Datei als leeres Objekt', () => {
    expect(withMember('', '/a', true)).toBe('{\n  "a": true\n}\n')
  })
})
