import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Sprachneutrale Fixtures (technik/105): alles, was eine zweite Implementierung
// lesen soll, liegt unter `fixtures/<Bereich>/` im Wurzelordner, nach einem Muster.

/** Alle Ordner unter `dir`, deren Name `fixtures` ist, als Pfade ab der Wurzel. */
function fixtureFolders(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return []
    const path = join(dir, entry.name)
    return entry.name === 'fixtures' ? [relative('.', path)] : fixtureFolders(path)
  })
}

describe('Fixtures', () => {
  it('liegen nicht mehr unter src', () => {
    expect(fixtureFolders('src')).toEqual([])
  })

  it('liegen unter fixtures/<Bereich>/, jeder Bereich ein Ordner mit Dateien', () => {
    const areas = readdirSync('fixtures', { withFileTypes: true })
    expect(areas.length).toBeGreaterThan(0)
    for (const area of areas) {
      expect(area.isDirectory(), `fixtures/${area.name} ist kein Ordner`).toBe(true)
      expect(readdirSync(join('fixtures', area.name)).length, `fixtures/${area.name} ist leer`).toBeGreaterThan(0)
    }
  })
})
