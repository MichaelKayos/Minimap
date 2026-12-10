// Farben, Schriften und Größen der Oberfläche stehen als Variablen in styles/tokens.css
// (Feinschliff 17, U22 und U25). Dieser Wächter findet, was daran vorbeigeht.
import { readdirSync, readFileSync } from 'node:fs'
import { join, matchesGlob, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const renderer = join(root, 'src/renderer/src')

/** Hier dürfen feste Werte stehen, mit Grund. Der Schlüssel ist ein Muster (nur der Dateiname), kein fester Pfad. */
const owners: Record<string, string> = {
  '**/tokens.css': 'Das Design-System: Hier stehen die Variablen.',
  '**/colors.ts': 'Die sechs Presets der Canvas sind Daten der Datei, nicht der Gestaltung der App.',
  '**/terminal-look.ts': 'Farben und Schrift von xterm.js, das keine CSS-Variablen liest.',
  '**/diagram.ts': 'Läuft im Arbeits-Thread ohne DOM und misst mit derselben Schrift wie --sans und --mono.'
}

function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return files(path)
    return /\.(ts|vue|css)$/.test(entry.name) && !/\.test\.ts$/.test(entry.name) ? [path] : []
  })
}

const sources = files(renderer).map((path) => ({
  file: relative(root, path).split(sep).join('/'),
  text: readFileSync(path, 'utf8')
}))

const FIXED_COLOR = /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/
const FIXED_FONT =
  /\b(Menlo|Consolas|Cascadia|Segoe|Helvetica|Arial)\b|(?<![-\w])(monospace|sans-serif|serif|system-ui)\b/

/** Zeilen mit Nummer, ohne Kommentare in CSS, HTML und TS. Grob, aber genug. */
function lines(text: string): { line: number; code: string }[] {
  const blanked = text
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ' '))
  return blanked.split('\n').map((raw, index) => ({ line: index + 1, code: raw.replace(/(^|[^:'"`])\/\/.*$/, '$1') }))
}

export function fixedValues(file: string, text: string): string[] {
  if (Object.keys(owners).some((glob) => matchesGlob(file, glob))) return []
  return lines(text)
    .filter(({ code }) => FIXED_COLOR.test(code) || FIXED_FONT.test(code))
    .map(({ line, code }) => `${file}:${line}: ${code.trim()}`)
}

/** Jede Schriftgröße in px unter 12, auch in styles/tokens.css. */
export function smallFonts(file: string, text: string): string[] {
  return lines(text).flatMap(({ line, code }) =>
    [...code.matchAll(/(?:font-size:\s*|--text-[\w-]+:\s*|font:\s*(?:\d{3}\s+)?)([\d.]+)px/g)]
      .filter((match) => Number(match[1]) < 12)
      .map(() => `${file}:${line}: ${code.trim()}`)
  )
}

describe('Gestaltungs-Werte der Oberfläche', () => {
  it('keine feste Farbe und keine feste Schrift außerhalb von styles/tokens.css', () => {
    expect(sources.flatMap(({ file, text }) => fixedValues(file, text))).toEqual([])
  })

  it('keine Schrift unter 12 px', () => {
    expect(sources.flatMap(({ file, text }) => smallFonts(file, text))).toEqual([])
  })

  it('erkennt feste Werte und kleine Schrift', () => {
    const probe =
      '<style>\n.a { color: #4daafc; }\n.b { font-family: Menlo, monospace; }\n.c { color: var(--accent); }\n</style>\n'
    expect(fixedValues('src/renderer/src/components/Probe.vue', probe)).toEqual([
      'src/renderer/src/components/Probe.vue:2: .a { color: #4daafc; }',
      'src/renderer/src/components/Probe.vue:3: .b { font-family: Menlo, monospace; }'
    ])
    expect(
      smallFonts('x.vue', '.a { font-size: 11px; }\n.b { font: 400 11.5px var(--mono); }\n.c { font-size: 12px; }\n')
    ).toEqual(['x.vue:1: .a { font-size: 11px; }', 'x.vue:2: .b { font: 400 11.5px var(--mono); }'])
  })
})
