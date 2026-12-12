// Die Liste der Unterdrückungen darf nur kürzer werden (codebase-quality/66, 74), und
// Tests liegen unter tests/unit, nicht neben dem Quelltext (technik/92).
import { readdirSync, readFileSync } from 'node:fs'
import { sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Die Deckel der Liste in eslint-suppressions.json, Stand technik/169: 6 Dateien mit zusammen
 * 7 Unterdrückungen (Gründe je Datei im Ticket technik/169). Die Liste ist erzeugt (`eslint --suppress-rule`), und der Befehl nimmt jeden
 * Verstoß auf: Ohne Deckel wüchse sie unbemerkt. Wer Verstöße behebt, senkt die Zahlen hier mit.
 * Eine neue Datei kommt nicht hinzu: Der Verstoß wird behoben, nicht aufgenommen. Gezählt wird, nicht
 * nach Namen gesucht, damit ein Umzug einer Datei den Test nicht bricht.
 */
const maxFiles = 6
const maxSuppressions = 7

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
