/**
 * Misst `src/` für den Soll/Ist-Vergleich: Größe und Änderungen je Zone, Importe zwischen Zonen, Dateien nahe der
 * Zeilengrenze, meistgeänderte und meistimportierte Dateien. Liest nur, aus dem aktuellen Ordner.
 *
 * Aufruf: node measure.mjs [--days=14]
 */
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path/posix'
import { promisify } from 'node:util'

const days = Number(process.argv.find((arg) => arg.startsWith('--days='))?.slice(7) ?? 14)
if (!Number.isInteger(days) || days < 1) throw new Error('--days braucht eine positive ganze Zahl')
const LIMIT = 400
const NEAR = 380
const run = promisify(execFile)
const git = async (...args) => (await run('git', args, { encoding: 'utf8', maxBuffer: 5e8 })).stdout

function zoneOf(file) {
  const [, area, a, b] = file.split('/')
  const depth = file.split('/').length
  if (area === 'shared') return depth > 3 && ['contract', 'i18n', 'plugins'].includes(a) ? `shared/${a}` : 'shared/domäne'
  if (area === 'main') {
    if (depth === 3) return 'main/app'
    if (a === 'ipc') return b === 'plugins' ? 'main/erweiterungen' : 'main/ipc'
    return ['app', 'ports', 'adapters', 'page'].includes(a) ? `main/${a}` : 'main/funktionen'
  }
  if (area === 'renderer')
    return ['stores', 'composables', 'components', 'plugins', 'app'].includes(b) ? `renderer/${b}` : 'renderer/rein'
  return area
}

// Das Protokoll läuft neben dem Lesen der Dateien: Beides wartet vor allem auf die Platte.
const history = git('log', `--since=${days} days ago`, '--no-merges', '--name-only', '--format=@%h', '--', 'src')
const head = git('rev-parse', '--short=9', 'HEAD')
const files = (await git('ls-files', 'src')).split('\n').filter((file) => /\.(ts|mts|vue)$/.test(file))
const known = new Set(files)
const texts = new Map()
const queue = [...files]
await Promise.all(
  Array.from({ length: 32 }, async () => {
    for (let file = queue.pop(); file; file = queue.pop()) texts.set(file, await readFile(file, 'utf8'))
  })
)
const commits = []
for (const line of (await history).split('\n')) {
  if (line.startsWith('@')) commits.push(new Set())
  else if (line) commits.at(-1).add(line)
}
const changes = new Map()
for (const commit of commits) for (const file of commit) changes.set(file, (changes.get(file) ?? 0) + 1)

const lines = new Map()
const imports = new Map(files.map((file) => [file, new Set()]))
const importers = new Map(files.map((file) => [file, new Set()]))
let unresolved = 0
const IMPORT = /\bfrom\s+['"](\.[^'"]+)['"]|\bimport\s*\(?\s*['"](\.[^'"]+)['"]/g
for (const file of files) {
  const text = texts.get(file)
  const code = text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').split('\n')
  lines.set(file, code.filter((line) => line.trim() && !line.trim().startsWith('//')).length)
  for (const match of text.matchAll(IMPORT)) {
    const base = path.join(path.dirname(file), (match[1] ?? match[2]).replace(/\?.*$/, ''))
    const target = [base, `${base}.ts`, `${base}.vue`, `${base}.mts`, `${base}/index.ts`].find((name) => known.has(name))
    if (!target) unresolved++
    else if (target !== file) {
      imports.get(file).add(target)
      importers.get(target).add(file)
    }
  }
}

const table = (title, rows) => console.log([`\n## ${title}`, ...rows.map((row) => row.join('\t'))].join('\n'))
const zones = new Map()
const matrix = new Map()
for (const file of files) {
  const zone = zoneOf(file)
  const sum = zones.get(zone) ?? { files: 0, lines: 0, near: 0 }
  sum.files++
  sum.lines += lines.get(file)
  if (lines.get(file) >= NEAR && !file.includes('/i18n/')) sum.near++
  zones.set(zone, sum)
  for (const target of imports.get(file)) {
    const other = zoneOf(target)
    if (other !== zone) matrix.set(`${zone} > ${other}`, (matrix.get(`${zone} > ${other}`) ?? 0) + 1)
  }
}
const touched = new Map()
for (const commit of commits)
  for (const zone of new Set([...commit].map(zoneOf))) touched.set(zone, (touched.get(zone) ?? 0) + 1)

const share = (count) => `${commits.length ? Math.round((count / commits.length) * 100) : 0} %`
const own = files.filter((file) => !file.includes('/i18n/'))
const top = (value, count) => [...own].sort((a, b) => value(b) - value(a)).slice(0, count)
const changed = (file) => changes.get(file) ?? 0
const row = (file) => [changed(file), lines.get(file), imports.get(file).size, importers.get(file).size, file]
const HEAD = ['Commits', 'Codezeilen', 'importiert', 'importiert von', 'Datei']

console.log(`Stand ${(await head).trim()}, ${commits.length} Commits auf src in ${days} Tagen, ohne Merges`)
console.log(`Codezeilen ohne Leer- und Kommentarzeilen, eigene Zählung; ${unresolved} relative Importe nicht aufgelöst`)
table('Zonen', [
  ['Zone', 'Dateien', 'Codezeilen', 'Commits', 'Anteil', `ab ${NEAR} Zeilen`],
  ...[...zones].sort((a, b) => b[1].lines - a[1].lines).map(([zone, sum]) => [zone, sum.files, sum.lines, touched.get(zone) ?? 0, share(touched.get(zone) ?? 0), sum.near])
])
table('Importe zwischen Zonen (Gewicht, keine Verstöße)', [...matrix].sort((a, b) => b[1] - a[1]).map(([pair, count]) => [count, pair]))
const busiest = top(changed, 20)
table('Meistgeändert, ohne Übersetzungen', [HEAD, ...busiest.map(row)])
table('Meistimportiert', [HEAD, ...top((file) => importers.get(file).size, 15).map(row)])
table(`Ab ${NEAR} von ${LIMIT} Codezeilen`, [HEAD, ...top((file) => lines.get(file), 60).filter((file) => lines.get(file) >= NEAR).map(row)])
const hubs = busiest.slice(0, 4)
table('Vier meistgeänderte Dateien zusammen', [
  [commits.filter((commit) => hubs.some((file) => commit.has(file))).length, 'Commits ändern mindestens eine'],
  ...hubs.flatMap((a, i) => hubs.slice(i + 1).map((b) => [commits.filter((commit) => commit.has(a) && commit.has(b)).length, `${a} + ${b}`]))
])
