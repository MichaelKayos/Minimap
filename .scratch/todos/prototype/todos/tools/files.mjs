// Aktualisiert die Pfade für die Offline-Suche. Keine Inhalte oder lokalen, nicht versionierten Dateien.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../../../../', import.meta.url))
const target = new URL('../clickdummy.html', import.meta.url)
const paths = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
const folders = Map.groupBy(paths, path => path.slice(0, path.lastIndexOf('/') + 1))
const entries = Array.from(folders, ([folder, files]) =>
  JSON.stringify([folder, files.map(file => file.slice(folder.length))]).replaceAll('<', '\\u003c')
)
const html = readFileSync(target, 'utf8')
const marker = /\/\* Projektpfade \*\/[\s\S]*?\/\* Ende Projektpfade \*\//
if (!marker.test(html)) throw new Error('Marker für die Dateiliste fehlt')
writeFileSync(target, html.replace(marker, () => `/* Projektpfade */\n${entries.join(',\n')}\n/* Ende Projektpfade */`))
console.log(`${paths.length} Projektdateien`)
