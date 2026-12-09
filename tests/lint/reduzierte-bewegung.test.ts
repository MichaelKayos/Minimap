// Jede Datei, die etwas animiert, kennt die Regel für reduzierte Bewegung (app-rahmen/35).
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const renderer = join(root, 'src/renderer/src')

function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return files(path)
    return /\.(vue|css)$/.test(entry.name) ? [path] : []
  })
}

/** Eine Eigenschaft für Übergang oder Animation, nicht nur das Wort in einem Kommentar. */
const MOVING = /(^|[\s;{])(transition|animation)(-[a-z-]+)?\s*:/m
const REDUCED = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/

/** Die Dateien mit Übergang oder Animation, aber ohne Regel für reduzierte Bewegung. */
export function withoutReducedMotion(entries: { file: string; text: string }[]): string[] {
  return entries
    .filter(({ text }) => MOVING.test(text.replace(/\/\*[\s\S]*?\*\//g, '')) && !REDUCED.test(text))
    .map(({ file }) => file)
}

describe('Reduzierte Bewegung', () => {
  it('jede Datei der Oberfläche mit transition oder animation hat die Regel', () => {
    const sources = files(renderer).map((path) => ({
      file: relative(root, path).split(sep).join('/'),
      text: readFileSync(path, 'utf8')
    }))
    expect(withoutReducedMotion(sources)).toEqual([])
  })

  it('meldet eine animierte Datei ohne Regel und lässt Dateien mit Regel oder ohne Bewegung durch', () => {
    const moving = '<style>\n.a { transition: transform 0.1s; }\n</style>\n'
    const guarded = `${moving}<style>\n@media (prefers-reduced-motion: reduce) {\n  .a { transition: none; }\n}\n</style>\n`
    const still = '<style>\n.a { color: red; }\n/* transition: none; */\n</style>\n'
    expect(
      withoutReducedMotion([
        { file: 'a.vue', text: moving },
        { file: 'b.vue', text: guarded },
        { file: 'c.vue', text: still },
        { file: 'd.vue', text: '.x { animation: spin 1s; }' }
      ])
    ).toEqual(['a.vue', 'd.vue'])
  })
})
