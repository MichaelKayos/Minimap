// Der Konfigurationsordner eines Kontos gehört der CLI (mehrere-konten/02, ADR 0037): Minimap schreibt nichts hinein und
// liest dort keine Anmeldedaten. Geprüft wird jede Datei des Hauptprozesses, die einen solchen Ordner kennt: Sie holt
// aus `node:fs` nur lesende Funktionen und öffnet Dateien nur mit `'r'`. Was sonst sein muss, steht mit Grund in der
// Liste; eine neue Datei fällt auf, eine überholte Ausnahme auch.
import { describe, expect, it } from 'vitest'
import { sources } from './quellen'

const reading = new Set(
  'access constants createReadStream existsSync lstat open readdir readdirSync readFile readFileSync realpath stat statSync'.split(
    ' '
  )
)

/** Datei → andere Funktionen und warum sie keinen Konfigurationsordner treffen oder treffen dürfen. */
const EXCEPTIONS: Record<string, { names: string[]; reason: string }> = {
  'src/main/adapters/node-files/account-folders.ts': {
    names: ['mkdir'],
    reason: '„Konto hinzufügen“ legt nach der Bestätigung den leeren Ordner selbst an, nie etwas darin (Q9).'
  },
  'src/main/adapters/claude-native/sealed-review.ts': {
    names: ['mkdtemp', 'rm'],
    reason: 'Ein eigener leerer Arbeitsordner im temporären Ordner des Systems, danach weggeräumt.'
  },
  'src/main/adapters/claude-data/session-store.ts': {
    names: ['archiveSession', 'renameSession'],
    reason: 'Umbenennen und Archivieren auf Klick: Das Agent SDK des Anbieters schreibt sein eigenes Transkript.'
  }
}

/** Kennt die Datei einen Konfigurationsordner? Über seinen Namen, die Variable, den Port oder als Adapter von Claude. */
const knowsFolder = ({ file, text }: { file: string; text: string }) =>
  file.startsWith('src/main/') &&
  (/^src\/main\/adapters\/(claude-|quota\/)/.test(file) ||
    /claudeDir|CLAUDE_CONFIG_DIR|AccountFolders|accessOf/.test(text))

const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')

const IMPORT = /import\s+(?!type\b)([^'";]*?)\s+from\s+['"]([^'"]+)['"]/g
const isFs = (source: string) => /^(node:)?fs(\/promises)?$/.test(source)
/** Ob ein eingeführter Name mehr kann als lesen; andere Pakete als `node:fs` und das Agent SDK zählen nicht. */
function writesFrom(source: string, name: string): boolean {
  if (isFs(source)) return !reading.has(name)
  return source === '@anthropic-ai/claude-agent-sdk' && /^(rename|archive|unarchive|delete|tag|fork)/.test(name)
}
/** Die Namen eines Imports; das ganze Modul (`* as fs`) lässt sich nicht prüfen und steht als ein Name da. */
const namesOf = (names: string) =>
  names
    .replace(/^\{|\}$/g, '')
    .split(',')
    .map((part) => (part.trim().startsWith('*') ? part.trim() : (part.trim().split(/\s+as\s+/)[0] ?? '')))
    .filter((name) => name && !name.startsWith('type '))
/** Jedes `open(…)` aus `node:fs` mit einem anderen Modus als `'r'`. */
const otherOpens = (text: string) =>
  [...text.matchAll(/\bopen\([^()]*(?:\([^()]*\)[^()]*)*,\s*([^,()]+)\)/g)]
    .filter(([, mode = '']) => !/^['"]r['"]$/.test(mode.trim()))
    .map(([call]) => call)

/** Was die Datei über das Lesen hinaus kann, je Name. */
function writes(text: string): string[] {
  const plain = code(text)
  const imports = [...plain.matchAll(IMPORT)].map(([, names = '', source = '']) => ({ names, source }))
  const found = imports.flatMap(({ names, source }) => namesOf(names).filter((name) => writesFrom(source, name)))
  if (/(?:import|require)\(\s*['"](?:node:)?fs/.test(plain)) found.push('import(fs)')
  if (imports.some(({ source }) => isFs(source))) found.push(...otherOpens(plain))
  return [...new Set(found)].sort()
}

const CREDENTIALS = /\.credentials\.json|Claude Code-credentials|find-generic-password|['"`/]auth\.json/

describe('Minimap schreibt nichts in einen Konfigurationsordner', () => {
  it('jede Datei, die einen kennt, liest nur; Ausnahmen stehen mit Grund in der Liste', () => {
    const found = sources.filter(knowsFolder).flatMap(({ file, text }) => {
      const names = writes(text)
      return names.length ? [[file, names] as const] : []
    })
    expect(Object.fromEntries(found)).toEqual(
      Object.fromEntries(Object.entries(EXCEPTIONS).map(([file, { names }]) => [file, names]))
    )
  })

  it('Probe: ein Schreibzugriff fällt auf, ein Lesezugriff nicht', () => {
    expect(writes("import { readFile, writeFile as save } from 'node:fs/promises'")).toEqual(['writeFile'])
    expect(writes("import {\n  cp,\n  type Stats\n} from 'node:fs'")).toEqual(['cp'])
    expect(writes("import * as fs from 'node:fs'")).toEqual(['* as fs'])
    expect(writes("const { rm } = await import('node:fs/promises')")).toEqual(['import(fs)'])
    expect(writes("import { open } from 'node:fs/promises'\nawait open(join(dir, 'a'), 'w')")).toHaveLength(1)
    expect(writes("import { open } from 'node:fs/promises'\nawait open(join(dir, 'a'), 'r')")).toEqual([])
    expect(writes("import type { Stats } from 'node:fs'")).toEqual([])
    expect(knowsFolder({ file: 'src/main/x.ts', text: 'join(host.claudeDir(), name)' })).toBe(true)
    expect(knowsFolder({ file: 'src/main/x.ts', text: 'accounts.accessOf(id)' })).toBe(true)
  })
})

describe('Minimap liest keine Anmeldedaten der CLI', () => {
  it('keine Datei nennt ihre Ablage', () => {
    expect(sources.filter(({ text }) => CREDENTIALS.test(code(text))).map(({ file }) => file)).toEqual([])
  })

  it('Probe: Datei und Schlüsselbund fallen auf', () => {
    expect(CREDENTIALS.test("join(dir, '.credentials.json')")).toBe(true)
    expect(CREDENTIALS.test("join(home, 'auth.json')")).toBe(true)
    expect(CREDENTIALS.test("'Claude Code-credentials'")).toBe(true)
  })
})
