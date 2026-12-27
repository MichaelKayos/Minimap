// Welcher Einstieg zu `npm run clickdummy -- <bereich>/<thema>` gehört (Clickdummy-Werkbank, user-interface/14).
import { join } from 'node:path'

const usage =
  'Aufruf: npm run clickdummy -- <bereich>/<thema>\n' +
  'Lädt .scratch/<bereich>/prototype/<thema>/main.ts; „beispiel“ lädt scripts/clickdummy/beispiel/main.ts.'
/** Ein Ordnername ohne Schrägstrich, nicht „.“ oder „..“. */
const segment = /^(?!\.{1,2}$)[\w.-]+$/

/** Der Ordner des Clickdummys relativ zum Wurzelordner, oder `undefined` bei einem unpassenden Ziel. */
function folderOf(argv) {
  if (argv.length !== 1) return undefined
  if (argv[0] === 'beispiel') return join('scripts', 'clickdummy', 'beispiel')
  const parts = argv[0].split('/')
  if (parts.length !== 2 || !parts.every((part) => segment.test(part))) return undefined
  return join('.scratch', parts[0], 'prototype', parts[1])
}

/**
 * Der Ordner und Einstieg (`main.ts`) des Clickdummys zu den Argumenten `argv` (nach `--`) im Wurzelordner `root`.
 * `exists` fragt, ob es einen Pfad gibt. Ein fehlendes oder unpassendes Ziel, ein fehlender Ordner oder Einstieg ist
 * ein `failure` mit einer Meldung für die Konsole.
 */
export function clickdummyTarget(argv, root, exists) {
  const relative = folderOf(argv)
  if (relative === undefined) return { ok: false, failure: 'usage', message: usage }
  const folder = join(root, relative)
  if (!exists(folder)) {
    return { ok: false, failure: 'missing-folder', message: `Kein Clickdummy-Ordner ${relative}.\n${usage}` }
  }
  const entry = join(folder, 'main.ts')
  if (!exists(entry)) {
    return { ok: false, failure: 'missing-entry', message: `Kein Einstieg ${join(relative, 'main.ts')}.\n${usage}` }
  }
  return { ok: true, folder, entry }
}
