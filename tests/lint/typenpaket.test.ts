import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { extensionApiTypes } from '../../scripts/lib/extension-api-types.mjs'

// Das Typenpaket ohne Repository (erweiterungen/13): `packages/extension-api/types/` hält die Deklarationen, die die
// API aus `src/shared/` erreicht; das Gerüst einer Erweiterung kopiert sie mit dem Paket nach `vendor/extension-api/`.
// Ändert sich ein Typ der API, scheitert dieser Test, bis die Dateien neu geschrieben sind:
// `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`.

const root = resolve('.')
const folder = join(root, 'packages', 'extension-api', 'types')

function files(at: string): string[] {
  try {
    return readdirSync(at, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? files(join(at, entry.name)) : [join(at, entry.name)]
    )
  } catch {
    return []
  }
}

const written = () =>
  new Map(files(folder).map((file) => [relative(folder, file).split(sep).join('/'), readFileSync(file, 'utf8')]))

describe('Typenpaket ohne Repository', () => {
  const types = extensionApiTypes(root)

  if (process.env['MINIMAP_API_TYPES'] === 'write') {
    rmSync(folder, { recursive: true, force: true })
    for (const [path, text] of types) {
      mkdirSync(dirname(join(folder, path)), { recursive: true })
      writeFileSync(join(folder, path), text)
    }
  }

  it('die Deklarationen unter packages/extension-api/types/ sind auf dem Stand von src/shared/', () => {
    expect([...written().keys()].sort()).toEqual([...types.keys()].sort())
    for (const [path, text] of types) expect(written().get(path), path).toBe(text)
  })

  it('jeder Verweis von index.d.ts nach src/shared/ hat dort seine Deklaration', () => {
    const index = readFileSync(join(root, 'packages', 'extension-api', 'index.d.ts'), 'utf8')
    const targets = [...index.matchAll(/'\.\.\/\.\.\/src\/(shared\/[^']+)'/g)].map((match) => match[1] ?? '')
    expect(targets.length).toBeGreaterThan(0)
    for (const target of targets)
      expect(types.has(`${target}.d.ts`) || types.has(`${target}/index.d.ts`), target).toBe(true)
  })

  it('jeder relative Import einer Deklaration hat sein Ziel im Paket', () => {
    const missing = [...types].flatMap(([path, text]) =>
      [...text.matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)].flatMap((match) => {
        const target = join(dirname(path), match[1] ?? '')
          .split(sep)
          .join('/')
        return types.has(`${target}.d.ts`) || types.has(`${target}/index.d.ts`) ? [] : [`${path} → ${match[1]}`]
      })
    )
    expect(missing).toEqual([])
  })

  it('fremd ist nur valibot: npm installiert es als Peer-Abhängigkeit des Pakets mit', () => {
    const external = new Set(
      [...types.values()].flatMap((text) =>
        [...text.matchAll(/(?:from|import\()\s*['"]([^'".][^'"]*)['"]/g)].map((match) => match[1])
      )
    )
    expect([...external]).toEqual(['valibot'])
    const own = JSON.parse(readFileSync(join(root, 'packages', 'extension-api', 'package.json'), 'utf8')) as {
      peerDependencies?: Record<string, string>
    }
    expect(Object.keys(own.peerDependencies ?? {})).toEqual(['valibot'])
  })
})
