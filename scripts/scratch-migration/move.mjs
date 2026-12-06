// Schritt 1 der Umstellung von .scratch auf Bereiche: verschiebt nur, mit `git mv`, ohne Inhalte zu ändern.
// Aufruf: node scripts/scratch-migration/move.mjs  (aus der Wurzel des Repositorys)
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'

const OUT = 'docs/agents/scratch-migration'

function rows(file) {
  const [head, ...lines] = readFileSync(join(OUT, file), 'utf8').trimEnd().split('\n')
  const cols = head.split('\t')
  return lines.map((line) => Object.fromEntries(line.split('\t').map((value, i) => [cols[i], value])))
}

const moves = [...rows('tickets.tsv'), ...rows('files.tsv')]
for (const { oldPath, newPath } of moves) {
  if (!existsSync(oldPath)) throw new Error(`Fehlt: ${oldPath}`)
  if (existsSync(newPath)) throw new Error(`Ziel existiert schon: ${newPath}`)
}
for (const { oldPath, newPath } of moves) {
  mkdirSync(dirname(newPath), { recursive: true })
  execFileSync('git', ['mv', oldPath, newPath])
}

// Leere alte Ordner entfernen.
function prune(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) prune(path)
  }
  if (!readdirSync(dir).length) rmdirSync(dir)
}
prune('.scratch')
console.log(`${moves.length} Dateien verschoben`)
