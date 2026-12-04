// Text der Oberfläche kommt aus dem Katalog in src/shared/i18n (docs/adr/0005).
// Dieser Wächter findet festen Text, der daran vorbeigeht:
//
// - in Vorlagen von .vue: Text zwischen Tags und die Attribute title,
//   aria-label, placeholder, label, alt, ohne `:` davor;
// - in Code von Hauptprozess, Preload und Oberfläche: Zeichenketten mit
//   Umlaut oder ß.
//
// Ausnahmen stehen in `allowed` mit Begründung: Logs und Diagnose bleiben
// deutsch, Text für oder von `claude` wird nie übersetzt (.scratch/i18n/spec.md,
// Abschnitt 3).
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

/** Datei (mit /) und ein Stück der Zeile, das die Ausnahme trifft. */
const allowed: { file: string; text: string; why: string }[] = [
  { file: 'src/main/ipc/routes/new-session.ts', text: 'Wahl für den Schnellstart merken', why: 'Log' },
  { file: 'src/main/ipc/routes/terminal.ts', text: 'Session anhängen', why: 'Log' },
  { file: 'src/main/ipc/routes/terminal.ts', text: 'Keine kurze ID', why: 'Log' },
  { file: 'src/main/start-terminal.ts', text: 'Größe des Start-Terminals ändern', why: 'Log' },
  { file: 'src/main/terminals.ts', text: 'Größe des Terminals ändern', why: 'Log' },
  { file: 'src/main/windows-pty.ts', text: 'Terminal öffnen', why: 'Log' },
  { file: 'src/main/windows-pty.ts', text: 'ConPTY-Helfer hängt', why: 'Log' },
  { file: 'src/main/adapters/platform/darwin.ts', text: 'Variablen der Login-Shell', why: 'Log: Der Fehler geht nur ins Protokoll' },
  { file: 'src/main/adapters/platform/index.ts', text: 'Minimap läuft nur unter macOS und Windows', why: 'Beim Laden des Moduls, bevor es eine Sprache gibt' },
  { file: 'src/main/explorer/preview-watch.ts', text: 'nach außen', why: 'Wert zum Vergleichen, wird nicht gezeigt' },
  { file: 'src/renderer/src/components/EnvironmentView.vue', text: ': Minimap', why: 'Name der App' }
]

function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return entry.name === 'i18n' && directory.endsWith(`shared`) ? [] : files(path)
    return /\.(ts|vue)$/.test(entry.name) && !/\.test\.ts$/.test(entry.name) ? [path] : []
  })
}

const sources = ['src/main', 'src/preload', 'src/renderer/src', 'src/shared']
  .flatMap((directory) => files(join(root, directory)))
  .map((path) => ({ file: relative(root, path).split(sep).join('/'), text: readFileSync(path, 'utf8') }))

/** Ohne Kommentare, Zeile für Zeile mit Nummer. Grob, aber für diesen Zweck genug. */
function codeLines(text: string): { line: number; code: string }[] {
  let inBlock = false
  return text.split('\n').flatMap((raw, index) => {
    let code = raw
    if (inBlock) {
      const end = code.indexOf('*/')
      if (end < 0) return []
      code = code.slice(end + 2)
      inBlock = false
    }
    code = code.replace(/\/\*.*?\*\//g, '')
    const start = code.indexOf('/*')
    if (start >= 0) {
      inBlock = true
      code = code.slice(0, start)
    }
    code = code.replace(/(^|[^:'"`])\/\/.*$/, '$1').replace(/<!--.*?-->/g, '')
    return code.trim() ? [{ line: index + 1, code }] : []
  })
}

const LETTERS = /\p{L}{2,}/u
const GERMAN = /[äöüÄÖÜß]/

/** Die Vorlage einer .vue-Datei und die Zeile, in der sie beginnt. */
function template(text: string): { start: number; body: string } | undefined {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => line.startsWith('<template'))
  const end = lines.findLastIndex((line) => line.startsWith('</template>'))
  if (start < 0 || end < 0) return undefined
  return { start: start + 2, body: lines.slice(start + 1, end).join('\n') }
}

/**
 * Text zwischen Tags, ohne Kommentare, `{{ … }}` und den Inhalt von <kbd> und
 * <code> (Tasten und Befehle bleiben, wie sie sind). Dazu feste Attribute, die
 * man liest.
 */
function templateFindings(file: string, text: string): string[] {
  const found = template(text)
  if (!found) return []
  const lineAt = (offset: number): number => found.start + found.body.slice(0, offset).split('\n').length - 1
  // Gleich lang ersetzen, damit die Zeilen stimmen.
  const blank = (match: string): string => match.replace(/[^\n]/g, ' ')
  const body = found.body
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\{\{[\s\S]*?\}\}/g, blank)
    .replace(/<(kbd|code)\b[^>]*>[\s\S]*?<\/\1>/g, blank)
  const findings: string[] = []
  // Tags samt Attributen überspringen; dazwischen steht Text.
  for (const match of body.matchAll(/>([^<>]+)</g)) {
    let offset = match.index! + 1
    for (const piece of match[1]!.split('\n')) {
      if (LETTERS.test(piece)) findings.push(`${file}:${lineAt(offset)}: ${piece.trim()}`)
      offset += piece.length + 1
    }
  }
  for (const match of body.matchAll(/(?<![:\w-])(title|aria-label|placeholder|label|alt)="([^"]*)"/g)) {
    if (LETTERS.test(match[2]!)) findings.push(`${file}:${lineAt(match.index!)}: ${match[1]}="${match[2]}"`)
  }
  return findings.sort((a, b) => Number(a.split(':')[1]) - Number(b.split(':')[1]))
}

function scriptFindings(file: string, text: string): string[] {
  const script = file.endsWith('.vue')
    ? text.replace(/<template[\s\S]*<\/template>/, (block) => block.replace(/[^\n]/g, ''))
    : text
  return codeLines(script).flatMap(({ line, code }) =>
    [...code.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)]
      .map((match) => match[1] ?? match[2] ?? match[3] ?? '')
      .filter((literal) => GERMAN.test(literal))
      .map((literal) => `${file}:${line}: ${literal}`))
}

function isAllowed(finding: string): boolean {
  return allowed.some(({ file, text }) => finding.startsWith(`${file}:`) && finding.includes(text))
}

describe('Fester Text an der Oberfläche', () => {
  it('kommt nur aus dem Katalog', () => {
    const findings = sources.flatMap(({ file, text }) => [
      ...(file.endsWith('.vue') ? templateFindings(file, text) : []),
      ...scriptFindings(file, text)
    ])
    expect(findings.filter((finding) => !isAllowed(finding))).toEqual([])
  })

  it('jede Ausnahme wird noch gebraucht', () => {
    const findings = sources.flatMap(({ file, text }) => [
      ...(file.endsWith('.vue') ? templateFindings(file, text) : []),
      ...scriptFindings(file, text)
    ])
    const unused = allowed.filter(({ file, text }) =>
      !findings.some((finding) => finding.startsWith(`${file}:`) && finding.includes(text)))
    expect(unused).toEqual([])
  })

  it('findet einen neuen deutschen Text in einer Komponente', () => {
    const probe = '<template>\n  <button title="Schließen">Öffnen</button>\n</template>\n'
    expect(templateFindings('src/renderer/src/components/Probe.vue', probe)).toEqual([
      'src/renderer/src/components/Probe.vue:2: Öffnen',
      'src/renderer/src/components/Probe.vue:2: title="Schließen"'
    ])
    expect(scriptFindings('src/main/probe.ts', "const label = 'Datei öffnen'\n")).toEqual([
      'src/main/probe.ts:1: Datei öffnen'
    ])
  })
})
