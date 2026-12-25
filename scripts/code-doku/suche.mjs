// `npm run code-doku:suche -- <begriff> …`: die Code-Dokumentation im Terminal, gelesen direkt aus dem Quelltext. Ohne
// Bau und nie veraltet; gedacht für Agenten, die einen Vertrag brauchen, nicht die ganze Datei.
// - ein Symbol (`composeCall`): Signatur, Kommentar und Fundstelle; ohne genauen Treffer ähnliche Namen,
// - eine Datei (`src/main/ports/git.ts`): Kopfkommentar und alle Exporte mit ihrem ersten Satz,
// - ein Ordner (`src/main/ports`): je Modul der erste Satz.
// `--json` gibt dieselben Daten als JSON aus. Ohne Treffer endet der Aufruf mit Exit 1.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { formatResult, searchDocs } from '../lib/code-doku-suche.mjs'

const args = process.argv.slice(2)
const terms = args.filter((arg) => arg !== '--json')
if (terms.length === 0) {
  console.error('Aufruf: npm run code-doku:suche -- <symbol | datei | ordner> [--json]')
  process.exit(2)
}

const root = resolve(import.meta.dirname, '..', '..')
/** Pfade aus Git, auch neue Dateien. `git grep` ohne Treffer endet mit 1, das ist kein Fehler. */
const git = (...parts) => {
  const { status, stdout, stderr } = spawnSync('git', parts, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
  if (status === null || status > 1) throw new Error(stderr || 'git ließ sich nicht starten')
  return stdout.split('\n').filter((file) => /\.(ts|vue)$/.test(file) && existsSync(resolve(root, file)))
}
const files = {
  all: () => git('ls-files', '--cached', '--others', '--exclude-standard', '--', 'src'),
  containing: (text) => git('grep', '--untracked', '-l', '-i', '-F', '-e', text, '--', 'src'),
  read: (file) => readFileSync(resolve(root, file), 'utf8'),
  kind: (path) => {
    if (!existsSync(resolve(root, path))) return undefined
    return statSync(resolve(root, path)).isDirectory() ? 'folder' : 'file'
  }
}
const results = terms.map((term) => searchDocs(files, term.replaceAll('\\', '/').replace(/^\.\/|\/$/g, '')))
console.log(args.includes('--json') ? JSON.stringify(results, null, 2) : results.map(formatResult).join('\n\n'))
if (results.some(({ kind }) => kind === 'none')) process.exit(1)
