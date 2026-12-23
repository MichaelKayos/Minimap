// Ticket agent-driven-interactions/41, Q73: SDK, Katalog und Vertrag sind so geschnitten, dass sie ohne Electron,
// ohne Hauptprozess und ohne Oberfläche laufen; ihre Beispiele prüfen die Tests unter tests/unit/shared/interactions/
// (guest-bridge, templates, docs) im Projekt `node`. Hier, als Regel für den Quelltext: Der statische Importgraph ihrer Einstiege bleibt unter
// src/shared und braucht außer Valibot kein Paket.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const SHARED = resolve('src/shared')
const ENTRIES = {
  sdk: ['guest-bridge.ts', 'guest-checkpoint.ts'],
  catalog: ['templates/index.ts', 'templates/instantiate.ts', 'templates/search.ts'],
  contract: ['mcp.ts', 'interaction.ts', 'events.ts', 'docs/index.ts']
} as const

/** Die Importe je Datei, einmal gelesen für alle drei Einstiege. */
const imports = new Map<string, string[]>()
const importsOf = (file: string): string[] => {
  const known = imports.get(file)
  if (known) return known
  const read = ts.preProcessFile(readFileSync(file, 'utf8'), true, true).importedFiles.map((each) => each.fileName)
  imports.set(file, read)
  return read
}

function resolved(from: string, specifier: string): string | undefined {
  const base = resolve(dirname(from), specifier)
  return [base, `${base}.ts`, join(base, 'index.ts')].find((path) => existsSync(path) && statSync(path).isFile())
}

/** Alle Dateien und Pakete, die die Einstiege statisch erreichen. */
function graph(entries: readonly string[]) {
  const files = new Set<string>()
  const packages = new Set<string>()
  const unresolved: string[] = []
  const visit = (file: string) => {
    if (files.has(file)) return
    files.add(file)
    for (const fileName of importsOf(file)) {
      if (!fileName.startsWith('.')) packages.add(fileName)
      else {
        const next = resolved(file, fileName)
        if (next) visit(next)
        else unresolved.push(`${file} → ${fileName}`)
      }
    }
  }
  for (const entry of entries) visit(resolve(SHARED, 'interactions', entry))
  return { files: [...files], packages: [...packages].sort(), unresolved }
}

// Der Graph reicht über die Texte der App in einige hundert Dateien; gelesen wird jede einmal.
describe.each(Object.entries(ENTRIES))('%s ohne Electron', { timeout: 30_000 }, (_name, entries) => {
  it('bleibt unter src/shared und braucht außer Valibot kein Paket', () => {
    const { files, packages, unresolved } = graph(entries)
    expect(unresolved).toEqual([])
    expect(files.filter((file) => !file.startsWith(SHARED + sep))).toEqual([])
    expect(packages.filter((name) => name !== 'valibot' && name !== '@valibot/to-json-schema')).toEqual([])
  })
})
