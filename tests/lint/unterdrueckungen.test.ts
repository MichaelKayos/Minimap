// Die Liste der Unterdrückungen darf nur kürzer werden (quality/29, quality/33), und
// Tests liegen unter tests/unit, nicht neben dem Quelltext (testing/18).
import { readdirSync, readFileSync } from 'node:fs'
import { sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Die Deckel der Liste in eslint-suppressions.json, Stand agenten-zugriff/37: 4 Dateien mit zusammen
 * 5 Unterdrückungen (Gründe je Datei im Ticket architecture/93). Die Liste ist erzeugt (`eslint --suppress-rule`), und der Befehl nimmt jeden
 * Verstoß auf: Ohne Deckel wüchse sie unbemerkt. Wer Verstöße behebt, senkt die Zahlen hier mit.
 * Eine neue Datei kommt nicht hinzu: Der Verstoß wird behoben, nicht aufgenommen. Gezählt wird, nicht
 * nach Namen gesucht, damit ein Umzug einer Datei den Test nicht bricht.
 */
const maxFiles = 4
const maxSuppressions = 5

describe('Liste der Unterdrückungen', () => {
  const list = JSON.parse(readFileSync('eslint-suppressions.json', 'utf8')) as Record<
    string,
    Record<string, { count: number }>
  >

  it('betrifft höchstens so viele Dateien wie heute', () => {
    expect(Object.keys(list).length).toBeLessThanOrEqual(maxFiles)
  })

  it('hat höchstens so viele Unterdrückungen wie heute', () => {
    const sum = Object.values(list)
      .flatMap((rules) => Object.values(rules))
      .reduce((total, { count }) => total + count, 0)

    expect(sum).toBeLessThanOrEqual(maxSuppressions)
  })
})

describe('Testdateien', () => {
  it('liegen nicht unter src/ oder scripts/, wo kein Lauf sie findet', () => {
    const stray = ['src', 'scripts']
      .flatMap((folder) =>
        readdirSync(folder, { recursive: true, encoding: 'utf8' }).map(
          (file) => `${folder}/${file.split(sep).join('/')}`
        )
      )
      .filter((file) => /\.(test|testutil)\.[cm]?[jt]s$/.test(file))

    expect(stray).toEqual([])
  })
})
