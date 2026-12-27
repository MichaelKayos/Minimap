// Der Preload läuft in der Sandbox: Dort gibt es kein `require` für Pakete außer `electron`. Darum bündelt
// electron.vite.config.ts Valibot mit hinein (`externalizeDeps.exclude`); jedes andere Paket, das der Preload über
// einen Wert-Import erreicht, fehlt zur Laufzeit („module not found“), und das Fenster bleibt leer. So geschah es mit
// `@valibot/to-json-schema` über Vertrag → Katalog der CLI-Aufrufe → `agent-api/mcp-face.ts` (cli-aufrufe, PR #315).
// Dieser Wächter folgt den Wert-Importen ab `src/preload/index.ts` und nennt jedes Paket außer den erlaubten.
import { posix } from 'node:path'
import { describe, expect, it } from 'vitest'
import { sources } from './quellen'

/** `electron` stellt die Sandbox, `valibot` bündelt electron.vite.config.ts in den Preload. */
const ALLOWED = new Set(['electron', 'valibot'])

const texts = new Map(sources.map(({ file, text }) => [file, text]))

/** Wert-Importe und Wert-Exporte mit `from`; `import type` und `export type` fallen weg, sie verschwinden im Bündel. */
function valueImports(text: string): string[] {
  return [...text.matchAll(/^\s*(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)]
    .filter((match) => !match[1])
    .map((match) => match[2]!)
}

function resolveRelative(from: string, specifier: string): string | undefined {
  const base = posix.normalize(posix.join(posix.dirname(from), specifier))
  return [base, `${base}.ts`, `${base}/index.ts`].find((candidate) => texts.has(candidate))
}

/** Der Name des Pakets: `@scope/name` oder `name`, ohne Pfad dahinter. */
const packageName = (specifier: string): string =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/')

/** Die Pakete, die `entry` über Wert-Importe erreicht, je mit der Datei, die sie importiert. */
function packagesFrom(entry: string): string[] {
  const seen = new Set([entry])
  const found: string[] = []
  for (const file of seen) {
    for (const specifier of valueImports(texts.get(file) ?? '')) {
      const next = specifier.startsWith('.') ? resolveRelative(file, specifier) : undefined
      if (next) seen.add(next)
      else if (!specifier.startsWith('.') && !ALLOWED.has(packageName(specifier))) found.push(`${file}: ${specifier}`)
    }
  }
  return found
}

describe('Pakete im Preload', () => {
  it('erreicht über Wert-Importe nur electron und valibot', () => {
    expect(texts.has('src/preload/index.ts')).toBe(true)
    expect(packagesFrom('src/preload/index.ts')).toEqual([])
  })

  it('übersieht Typ-Importe, nicht aber Wert-Importe', () => {
    const probe = [
      "import type { A } from 'a'",
      "import { b, type C } from '@scope/b/deep'",
      "export { d } from './d'",
      "export type { E } from 'e'",
      "import 'f'"
    ].join('\n')
    expect(valueImports(probe)).toEqual(['@scope/b/deep', './d', 'f'])
  })
})
