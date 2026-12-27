// Ausgangslage für Job 13 „Änderungen nachvollziehen“ (job.md): Nordlicht als Repo auf `main` mit zwei
// Commits und einer geänderten Datei. git antwortet aus Aufzeichnungen (`git-antworten.json` im Testprofil,
// tests/fakes/platform.ts); den Branch liest der Hauptprozess aus `.git/HEAD`. `afterEach` löscht beides,
// vergisst, was die Git-Leiste je Ordner in den Einstellungen gemerkt hat, und stellt die Inbox im Profil auf den
// Stand vor dem Fall zurück.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, page, test } from '../../support/harness.mjs'
import { project } from '../../support/shared.mjs'
import { keepInboxState, setSettings } from '../../support/start-state.mjs'

const answersFile = join(e2eRoot, 'git-antworten.json')
const gitDir = join(project, '.git')

const TOP = 'c'.repeat(40)
const ROOT = 'b'.repeat(40)
const READ = ['--no-optional-locks', '--no-replace-objects']
const DIFF = ['--no-color', '--no-ext-diff', '--no-textconv']
const MERGES = ['-c', 'log.diffMerges=separate']
const SHOW = ['show', ...DIFF, '--no-show-signature', '--root', '-m', '--first-parent']
/** Der Kopf von `git status`: `main`, gleichauf mit `origin/main`, `notiz.md` im Arbeitsordner geändert. */
const status =
  `# branch.oid ${TOP}\0# branch.head main\0# branch.upstream origin/main\0# branch.ab +0 -0\0` +
  `1 .M N... 100644 100644 100644 ${'a'.repeat(40)} ${'a'.repeat(40)} notiz.md\0`

/** Kurz wie in der Leiste: die ersten sieben Zeichen. */
export const topShort = TOP.slice(0, 7)

/**
 * Ein Repo mit zwei Commits von Ada Lovelace auf `main`: „Erste Fassung“ und darauf „Karte zeichnen“
 * (Nachricht „Mit Legende.“), der `karte.md` ändert: `alt` raus, `neu` und `Legende` rein. Im Arbeitsordner
 * ist `notiz.md` geändert.
 */
const answers = () => [
  { args: ['--version'], stdout: 'git version 2.48.1\n' },
  { args: [...READ, 'status', '--porcelain=v2', '--branch', '-z'], stdout: status },
  { args: [...READ, 'status', '--porcelain=v2', '--branch', '-z', '--untracked-files=all'], stdout: status },
  { args: [...READ, 'diff', '--cached', ...DIFF, '-z', '--raw', '--numstat', '-M', '--'], stdout: '' },
  {
    args: [...READ, 'diff', ...DIFF, '-z', '--raw', '--numstat', '-M', '--'],
    stdout: ':100644 100644 aaaaaaa 0000000 M\0notiz.md\x001\t0\tnotiz.md\0'
  },
  {
    args: [
      ...READ,
      'log',
      '--no-color',
      '--no-show-signature',
      '-z',
      '--first-parent',
      '--max-count=101',
      '*',
      'HEAD',
      '--'
    ],
    stdout:
      `${TOP}\0${ROOT}\0Ada Lovelace\x001796904000\0Karte zeichnen\0main, origin/main\0` +
      `${ROOT}\0\0Ada Lovelace\x001796900400\0Erste Fassung\0\0`
  },
  {
    args: [...READ, 'show', '-s', '--no-color', '--no-show-signature', '-z', '*', TOP, '--'],
    stdout: `${TOP}\0${ROOT}\0Ada Lovelace\x001796904000\0Karte zeichnen\n\nMit Legende.\n\0`
  },
  {
    args: [...READ, ...MERGES, ...SHOW, '-z', '--raw', '--numstat', '-M', '--format=', TOP, '--'],
    stdout: ':100644 100644 aaaaaaa bbbbbbb M\0karte.md\x002\t1\tkarte.md\0'
  },
  {
    args: [...READ, ...MERGES, '--literal-pathspecs', ...SHOW, '-M', '--format=', TOP, '--', 'karte.md'],
    stdout:
      'diff --git a/karte.md b/karte.md\n--- a/karte.md\n+++ b/karte.md\n@@ -1,2 +1,3 @@\n Karte\n-alt\n+neu\n+Legende\n'
  }
]

/** Hängt die Hooks des Jobs an den umgebenden `describe` und gibt zurück, womit eine Journey das Repo anlegt. */
export function useStartState() {
  /** @type {(() => Promise<void>) | undefined} */
  let restoreInboxState
  test.beforeEach(async () => {
    restoreInboxState = await keepInboxState()
  })
  test.afterEach(async () => {
    // Offen und zugeklappte Abschnitte merkt die Leiste je Ordner; der Standard ist kein Eintrag.
    await setSettings({ gitBar: {} })
    await rm(answersFile, { force: true })
    await rm(gitDir, { recursive: true, force: true })
    // Band die Inbox Nordlicht im Fall als Repo an diesen `.git`-Ordner, passt das ohne ihn nicht mehr: zurück auf
    // den Stand davor.
    await restoreInboxState?.()
  })

  /** Nordlicht wird zum Repo von `answers`; vor `openProject()` aufrufen. */
  async function makeRepo() {
    await mkdir(gitDir, { recursive: true })
    await writeFile(join(gitDir, 'HEAD'), 'ref: refs/heads/main\n')
    await writeFile(answersFile, JSON.stringify(answers()))
  }

  return { makeRepo }
}

/** Die Statusleiste unten im Fenster. */
const statusBar = () => page().getByRole('contentinfo')
/** Branch und Zustand in der Statusleiste: ein Knopf, der die Git-Leiste öffnet und schließt. */
export const gitToggle = () => byRole('button', /^main/, statusBar())
/** Die Git-Leiste ganz rechts. */
export const gitBar = () => byRole('region', 'Git', byRole('complementary', 'Rechte Seitenleiste'))
export const main = () => byRole('main', 'Hauptbereich')
