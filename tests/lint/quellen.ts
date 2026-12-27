import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

// Die Wächter prüfen denselben Stand. Nur das Einlesen geschieht einmal
// pro Worker, die Auswahl der zu prüfenden Dateien bleibt bei jeder Regel.
const root = process.cwd()
export const sources = readdirSync(join(root, 'src'), { recursive: true, withFileTypes: true })
  .filter((entry) => !entry.isDirectory() && /\.(tsx?|mts|cts|vue|css)$/.test(entry.name))
  .map((entry) => {
    const path = join(entry.parentPath, entry.name)
    return { file: relative(root, path).split(sep).join('/'), text: readFileSync(path, 'utf8') }
  })
export const rendererSources = sources.filter(
  ({ file }) => file.startsWith('src/renderer/src/') && /\.(ts|vue|css)$/.test(file)
)
