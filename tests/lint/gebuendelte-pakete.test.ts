// Was Vite in die Oberfläche bündelt und nicht in `dependencies` steht, muss in
// BUNDLED_IN_RENDERER stehen, sonst fehlt seine Lizenz in der Lizenzdatei
// (scripts/package/licenses.mjs; codebase-quality/08). Dieser Wächter vergleicht die Liste mit
// den Paketen, die Code unter src/renderer und src/shared zur Laufzeit importiert.
// Typ-Importe und Tests zählen nicht.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLED_IN_RENDERER } from '../../scripts/quality/bundled-in-renderer.mjs'

const root = process.cwd()

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    if (!/\.(ts|vue|mjs|js)$/.test(entry.name)) return []
    if (/\.test\.ts$|\.d\.ts$/.test(entry.name)) return []
    return [path]
  })
}

/** Paketname eines nackten Bezeichners: `@a/b/c` → `@a/b`, `a/b` → `a`. */
function packageOf(specifier: string): string | undefined {
  if (specifier.startsWith('.') || specifier.startsWith('/') || specifier.startsWith('node:')) return undefined
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

/** Bezeichner, die der Text zur Laufzeit importiert (ohne `import type` und reine Typ-Listen). */
function runtimeImports(text: string): string[] {
  const found: string[] = []
  // import … from 'x' / export … from 'x' (über mehrere Zeilen)
  for (const match of text.matchAll(/\b(import|export)\s+([^'";]*?)\s+from\s+['"]([^'"]+)['"]/g)) {
    const clause = (match[2] ?? '').trim()
    if (/^type\b/.test(clause)) continue
    const named = /^\{([^}]*)\}$/.exec(clause)?.[1]
    if (
      named !== undefined &&
      named
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .every((part) => /^type\s/.test(part))
    )
      continue
    if (match[3]) found.push(match[3])
  }
  // import 'x' (Nebenwirkung, etwa CSS) und import('x')
  for (const match of text.matchAll(/\bimport\s+['"]([^'"]+)['"]/g)) if (match[1]) found.push(match[1])
  for (const match of text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) if (match[1]) found.push(match[1])
  return found
}

function bundledPackages(): string[] {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>
  }
  const packages = new Set<string>()
  for (const file of [...sourceFiles(join(root, 'src', 'renderer')), ...sourceFiles(join(root, 'src', 'shared'))]) {
    for (const specifier of runtimeImports(readFileSync(file, 'utf8'))) {
      const name = packageOf(specifier)
      if (name && !(name in manifest.dependencies)) packages.add(name)
    }
  }
  return [...packages].sort()
}

// Liest den ganzen Quellbaum: Unter voller Last von `npm run check` reichen 5 s nicht.
describe('BUNDLED_IN_RENDERER', { timeout: 30_000 }, () => {
  it('nennt genau die Pakete, die die Oberfläche zur Laufzeit importiert und die nicht in dependencies stehen', () => {
    const bundled = bundledPackages()
    const missing = bundled.filter((name) => !BUNDLED_IN_RENDERER.includes(name))
    const extra = BUNDLED_IN_RENDERER.filter((name) => !bundled.includes(name))
    expect(missing, `fehlt in scripts/quality/bundled-in-renderer.mjs: ${missing.join(', ')}`).toEqual([])
    expect(
      extra,
      `steht in scripts/quality/bundled-in-renderer.mjs, wird aber nicht gebündelt: ${extra.join(', ')}`
    ).toEqual([])
  })

  it('steht in .fallowrc.jsonc unter toolingDependencies, damit fallow sie nicht als "devDependency in Produktion" meldet', () => {
    // Nur ganze Kommentarzeilen entfernen; die Datei enthält sonst kein "//" außerhalb von Kommentaren.
    const text = readFileSync(join(root, '.fallowrc.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '')
    const config = JSON.parse(text) as { framework: { toolingDependencies?: string[] }[] }
    const listed = config.framework.flatMap((plugin) => plugin.toolingDependencies ?? [])
    expect([...listed].sort()).toEqual([...BUNDLED_IN_RENDERER].sort())
  })

  it('liest Typ-Importe nicht als Laufzeit-Importe', () => {
    expect(
      runtimeImports(
        "import type { A } from 'a'\nimport { type B, type C } from 'b'\nimport { type D, e } from 'c'\nimport 'd/x.css'\nconst f = import('@e/f/g')"
      )
    ).toEqual(['c', 'd/x.css', '@e/f/g'])
    expect(packageOf('@xyflow/vue/dist/base.css')).toBe('@xyflow/vue')
    expect(packageOf('shiki/langs')).toBe('shiki')
    expect(packageOf('./local')).toBeUndefined()
  })
})
