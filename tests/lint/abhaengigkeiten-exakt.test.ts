// Kein Eintrag in `package.json` ist ein Bereich (technik/104): Die Lockdatei ist
// die Quelle, ein Upgrade geschieht nur absichtlich (docs/abhaengigkeiten-aktualisieren.md).
// `overrides` sind ausgenommen: Sie dürfen Bereiche sein, wo sie Lücken schließen.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const sections = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'] as const

/** Einträge, deren Fassung kein genauer Stand ist (Bereich, Tag, `*`, leer). */
function rangeEntries(manifest: Partial<Record<(typeof sections)[number], Record<string, string>>>): string[] {
  return sections.flatMap((section) =>
    Object.entries(manifest[section] ?? {})
      .filter(([, version]) => !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version))
      .map(([name, version]) => `${section}: ${name}@${version}`)
  )
}

it('package.json enthält nur exakte Versionen', () => {
  const manifest = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'))
  expect(rangeEntries(manifest)).toEqual([])
})

it('erkennt Bereiche, Tags und Vorsilben', () => {
  const found = rangeEntries({
    dependencies: {
      a: '^1.0.0',
      b: '~1.0.0',
      c: '1.0.0',
      d: '1.0.0-beta.2',
      e: '*',
      f: 'latest',
      g: '>=1.0.0',
      h: '1.x'
    }
  })
  expect(found).toEqual([
    'dependencies: a@^1.0.0',
    'dependencies: b@~1.0.0',
    'dependencies: e@*',
    'dependencies: f@latest',
    'dependencies: g@>=1.0.0',
    'dependencies: h@1.x'
  ])
})
