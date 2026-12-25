/**
 * Sagt, was sich seit dem geprüften Stand der Zielarchitektur geändert hat: Entscheidungen, Importregeln, Ordner und
 * Pläne. Meldet außerdem tote Links im Abschnitt. Liest nur.
 *
 * Aufruf aus der Projektwurzel: node drift.mjs [<dokument>]. Exit 1 bei toten Links oder unbekanntem Stand.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] })
const list = (text) => text.split('\n').filter(Boolean)

/** Sucht ohne Rücksicht auf Groß- und Kleinschreibung und nennt die wirkliche Schreibweise. */
function findDocument() {
  for (const [folder, name] of [['docs', 'architecture.md'], ['.', 'architecture.md']]) {
    const hit = existsSync(folder) && readdirSync(folder).find((entry) => entry.toLowerCase() === name)
    if (hit) return path.posix.join(folder, hit)
  }
  return undefined
}

const file = process.argv[2] ?? findDocument()
if (!file || !existsSync(file)) {
  console.log(`Kein Architekturdokument${file ? `: ${file}` : ''}. Modus: Establish oder Consolidate.`)
  process.exit(0)
}
console.log(`Dokument: ${file}`)
const text = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
const start = text.search(/^## Zielarchitektur\s*$/m)
if (start < 0) {
  console.log('Kein Abschnitt „Zielarchitektur“. Modus: Establish oder Consolidate.')
  process.exit(0)
}
const rest = text.slice(start + 3)
const end = rest.search(/^## /m)
const section = end < 0 ? rest : rest.slice(0, end)

const dead = [...section.matchAll(/\]\(([^)\s]+)\)/g)]
  .map((match) => match[1])
  .filter((link) => !/^([a-z]+:|#)/i.test(link))
  .filter((link) => !existsSync(path.join(path.dirname(file), decodeURIComponent(link.split('#')[0]))))
if (dead.length) {
  process.exitCode = 1
  console.log(`\nTote Links im Abschnitt:\n${dead.map((link) => `  ${link}`).join('\n')}`)
} else console.log('Links im Abschnitt: ok')

const stand = section.match(/<!-- zielarchitektur: stand=([0-9a-f]{7,40})\b/)?.[1]
let base
try {
  base = stand && git('rev-parse', '--verify', '--quiet', `${stand}^{commit}`).trim()
} catch {
  // Unbekannt in diesem Klon: gleich gemeldet.
}
if (!base) {
  console.log(`\nStand ${stand ? `${stand} ist hier unbekannt` : 'fehlt'}. Den Abschnitt ganz prüfen und den Stand setzen.`)
  process.exit(1)
}
console.log(`Geprüfter Stand: ${stand}, seither ${git('rev-list', '--count', `${base}..HEAD`).trim()} Commits`)

const show = (title, lines) => console.log(`\n${title}: ${lines.length || 'nichts'}${lines.map((line) => `\n  ${line}`).join('')}`)
const changed = (...paths) => list(git('diff', '--name-status', base, '--', ...paths)).map((line) => line.replaceAll('\t', ' '))
show('Entscheidungen', changed(':(glob)**/adr/*.md'))
show('Importregeln', changed(':(glob).fallowrc*', ':(glob)eslint-suppressions.json', ':(glob).dependency-cruiser*', ':(glob).importlinter'))
show('Architekturpläne', changed(':(glob).scratch/architecture/specs/*.md', ':(glob)docs/specs/*.md'))

/** Ordner bis zur dritten Ebene unter `src`, dazu die Dateien der Ports: neue Bausteine zeigen sich zuerst dort. */
function parts(ref) {
  const found = new Set()
  for (const name of list(git('ls-tree', '-r', '--name-only', ref, '--', 'src'))) {
    const steps = name.split('/')
    for (let depth = 2; depth < Math.min(steps.length, 5); depth++) found.add(`${steps.slice(0, depth).join('/')}/`)
    if (/\/ports\/[^/]+$/.test(name)) found.add(name)
  }
  return found
}
const [before, now] = [parts(base), parts('HEAD')]
show('Neue Ordner und Ports', [...now].filter((name) => !before.has(name)).sort())
show('Entfernte Ordner und Ports', [...before].filter((name) => !now.has(name)).sort())
