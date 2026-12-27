// Wohin erzeugte Dateien gehören und was davon weg kann (infrastructure/40). Die Übersicht für Menschen steht in
// ENVIRONMENT.md; tests/unit/scripts/generated-files.test.ts hält sie, .gitignore und die Ausschlusslisten der Prüfwerkzeuge gleich.
import { lstat, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'

/** Ordner in der Wurzel, in die nur Werkzeuge schreiben. Git, oxlint, ESLint, oxfmt und Stryker lassen sie aus. */
export const GENERATED_ROOTS = [
  'out',
  'out-e2e',
  'out-e2e-real',
  'out-e2e-impact',
  'dist',
  'artifacts',
  'coverage',
  'reports',
  '.vitest',
  '.stryker-tmp',
  '.tsbuildinfo',
  '.fallow'
]

/** So viele E2E-Läufe bleiben liegen. */
export const KEPT_RUNS = 10
const DAY = 24 * 60 * 60 * 1000

/**
 * Orte, in denen sich Ausgaben sammeln. `keep` lässt die jüngsten Einträge stehen, `days` alles, was jünger ist.
 * Nicht dabei: artifacts/inbox und artifacts/cli (die Entwicklungs-App startet das Programm von dort) und dist/ (Pakete).
 */
export const COLLECTING = [
  { path: 'artifacts/e2e', keep: KEPT_RUNS, days: 1 },
  { path: 'artifacts/logs', keep: 0, days: 14 },
  { path: 'artifacts/tmp', keep: 0, days: 14 },
  { path: 'artifacts/ci', keep: 0, days: 14 }
]

/**
 * Welche Einträge eines Orts weg können, ältester zuerst. Ein Eintrag unter `days` Tagen bleibt immer: Er kann zu einem
 * Lauf gehören, der noch schreibt.
 * @template {{ name: string, modified: number }} T
 * @param {readonly T[]} entries
 * @param {{ keep: number, days: number }} rule
 * @param {number} now
 * @returns {T[]}
 */
export function expired(entries, { keep, days }, now) {
  return [...entries]
    .sort((a, b) => b.modified - a.modified)
    .slice(keep)
    .filter(({ modified }) => now - modified > days * DAY)
    .reverse()
}

/**
 * Einträge eines Ordners mit ihrer letzten Änderung; ohne Ordner keine.
 * @param {string} folder
 */
export async function entriesOf(folder) {
  const names = await readdir(folder).catch((error) => {
    if (error?.code === 'ENOENT') return []
    throw error
  })
  return Promise.all(names.map(async (name) => ({ name, modified: (await lstat(join(folder, name))).mtimeMs })))
}

/**
 * Größe in Bytes, Ordner samt Inhalt; 0, wenn es den Pfad nicht gibt. Verknüpfungen zählen nicht mit, ihr Ziel liegt
 * woanders.
 * @param {string} path
 * @returns {Promise<number>}
 */
export async function sizeOf(path) {
  const stat = await lstat(path).catch(() => undefined)
  if (!stat?.isDirectory()) return stat?.isFile() ? stat.size : 0
  let sum = 0
  for (const name of await readdir(path)) sum += await sizeOf(join(path, name))
  return sum
}

/**
 * Legt den Ordner für einen E2E-Lauf an und löscht vorher ältere Läufe über `KEPT_RUNS` hinaus. Was sich nicht löschen
 * lässt (etwa in einem Betrachter offen), bleibt liegen und hält den Lauf nicht auf.
 * @param {string} artifacts der Ordner artifacts/e2e
 * @param {string} [prefix]
 */
export async function newRunFolder(artifacts, prefix = 'run-') {
  await mkdir(artifacts, { recursive: true })
  const runs = (await entriesOf(artifacts)).filter(({ name }) => name.startsWith(prefix))
  const old = expired(runs, { keep: KEPT_RUNS - 1, days: 1 }, Date.now())
  await Promise.allSettled(old.map(({ name }) => rm(join(artifacts, name), { recursive: true, force: true })))
  return mkdtemp(join(artifacts, prefix))
}
