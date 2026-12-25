/**
 * Die Daten der Kern-Erweiterungen ziehen keinen Text herein (performance/10): Befehle und Kürzel lädt die Oberfläche
 * vor dem ersten Bild. Geht die statischen Importe ab `corePlugins` durch, ohne Build; den gebauten Einstieg prüft
 * `npm run budget`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { expect, it } from 'vitest'

const root = join(import.meta.dirname, '..', '..', '..', '..')

/** Relative Importe und Weitergaben einer Datei, ohne reine Typen. */
const importsOf = (text: string): string[] =>
  [...text.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'";]*?from\s+)?'(\.[^']+)'/gm)].map((found) => found[1]!)

const fileOf = (path: string): string | undefined =>
  [`${path}.ts`, join(path, 'index.ts')].find((candidate) => existsSync(candidate))

function reachable(entry: string): string[] {
  const seen = new Set([join(root, entry)])
  for (const file of seen)
    for (const specifier of importsOf(readFileSync(file, 'utf8'))) {
      const next = fileOf(join(dirname(file), specifier))
      if (next) seen.add(next)
    }
  return [...seen].map((file) => relative(root, file).replaceAll('\\', '/'))
}

const texts = (files: string[]) => files.filter((file) => /^src\/shared\/i18n\/(de|en)\//.test(file))

it('corePlugins erreicht seine Erweiterungen, aber keinen Text', () => {
  const files = reachable('src/shared/plugins/index.ts')
  expect(files).toContain('src/shared/plugins/inbox/index.ts')
  expect(texts(files)).toEqual([])
})

it('die Liste der Texte erreicht sie: Die Suche findet, was sie verbietet', () => {
  expect(texts(reachable('src/shared/plugins/messages.ts'))).toContain('src/shared/i18n/de/inbox.ts')
})
