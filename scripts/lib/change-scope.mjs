// Umfang der lokalen Prüfungen (infrastructure/38): Betrifft eine Änderung nachweislich weder Code noch Konfiguration,
// lassen `check:fast` die Typprüfung und `quality:change` fallow aus. Grundlage ist die Einordnung der CI (ci-umfang.mjs).
// Lokal zählt zusätzlich die Endung, denn unter .claude/, docs/ und .scratch/ liegen auch Skripte und JSON. Im Zweifel
// gilt alles als Code.
import { ciScope } from './ci-umfang.mjs'

const TEXT_OR_IMAGE = /\.(md|png|jpe?g)$/

/** Kann die Änderung an diesen Dateien Typprüfung oder fallow betreffen? Eine leere Liste: ja. */
export function touchesCode(files) {
  return files.length === 0 || files.some((file) => !TEXT_OR_IMAGE.test(file) || ciScope([file]).code)
}

const lines = (out) => out.split(/\r?\n/).filter(Boolean)

/**
 * Merge-Basis der Änderung zu main: die jüngere von `main` und `origin/main`. Ein lokales `main`, das seit Tagen nicht
 * nachgezogen ist, hätte sonst die Änderungen anderer mitgeprüft und deren Befunde dieser Änderung zugeschrieben.
 * `git(args)` liefert `{ status, stdout }`. Ohne Basis null.
 */
export function mainMergeBase(git) {
  const bases = ['main', 'origin/main']
    .map((ref) => git(['merge-base', 'HEAD', ref]))
    .filter(({ status, stdout }) => status === 0 && stdout.trim())
    .map(({ stdout }) => stdout.trim())
  if (bases.length === 0) return null
  const isAncestor = (older, newer) => git(['merge-base', '--is-ancestor', older, newer]).status === 0
  return bases.reduce((newest, base) => (isAncestor(newest, base) ? base : newest))
}

/**
 * Alle Dateien, die sich seit der Merge-Basis mit `ref` (ohne Ref: mit main) geändert haben: committet, nicht committet
 * und unversioniert. Eine umbenannte Datei zählt mit altem und neuem Namen. null, wenn git eine Frage nicht
 * beantwortet; dann ist der Umfang unbekannt.
 */
export function changedFiles(git, ref) {
  const shared = ref ? git(['merge-base', 'HEAD', ref]) : null
  const base = shared ? shared.status === 0 && shared.stdout.trim() : mainMergeBase(git)
  if (!base) return null
  const quiet = ['-c', 'core.quotePath=false']
  const answers = [
    git([...quiet, 'diff', '--name-only', '--no-renames', base, 'HEAD']),
    git([...quiet, 'diff', '--name-only', '--no-renames', 'HEAD']),
    git([...quiet, 'ls-files', '--others', '--exclude-standard'])
  ]
  if (answers.some(({ status }) => status !== 0)) return null
  return [...new Set(answers.flatMap(({ stdout }) => lines(stdout)))].sort()
}

/**
 * Kann `quality:change` mit den Argumenten `args` fallow auslassen? Nur ohne Argumente oder mit `--base <Ref>`: Andere
 * Angaben ändern, was fallow prüft.
 */
export function skipsFallow(git, args) {
  const own = /^--base(?:=| )(\S+)$/.exec(args.join(' '))
  if (args.length > 0 && !own) return false
  const files = changedFiles(git, own?.[1])
  return files !== null && !touchesCode(files)
}
