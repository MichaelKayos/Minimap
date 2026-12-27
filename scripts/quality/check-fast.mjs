// `npm run check:fast` (infrastructure/15, infrastructure/24): Typprüfung, oxlint und die Tests der Projekte node, dom, ssr und clickdummy, die von
// Änderungen betroffen sind, alle nebeneinander (scripts/lib/parallel-steps.mjs). Optional ein Ref
// (`npm run check:fast -- <ref>`, auch `-- --changed <ref>`, oder die Umgebungsvariable CHECK_FAST_REF); ohne Ref gelten
// die nicht committeten Änderungen. Ein Skript statt einer Zeile in package.json, weil npm die Argumente ans Ende der
// ganzen Zeile hängt und cmd.exe keine Umgebungsvariablen ersetzt.
//
// Umfang (infrastructure/38): Ändert der Zweig (seit der Merge-Basis mit main oder dem Ref, samt nicht committeter und
// unversionierter Dateien) nur Doku und Bilder, entfällt die Typprüfung. Tests, die geänderte Doku, Skills, Tickets oder
// Workflows lesen, laufen zusätzlich, denn `vitest --changed` findet sie nicht.
import { resolve } from 'node:path'
import { changedFiles, touchesCode } from '../lib/change-scope.mjs'
import { changedArgs } from '../lib/check-fast-args.mjs'
import { docReaders, testSources, touchesDocs } from '../lib/doc-readers.mjs'
import { gitIn } from '../lib/git-in.mjs'
import { isSmallMachine } from '../lib/machine-queue.mjs'
import { SKIPPED_WHEN_SMALL, checkFastLanes, runLanesInTerminal } from '../lib/parallel-steps.mjs'

const parsed = changedArgs(process.argv.slice(2), process.env)
if ('error' in parsed) {
  console.error(parsed.error)
  process.exit(2)
}
const root = resolve(import.meta.dirname, '..', '..')
const git = gitIn(root)

const files = changedFiles(git, parsed.args[1])
if (!files)
  console.error('Umfang der Änderung unbekannt (keine Merge-Basis oder git antwortet nicht): alles wird geprüft.')
const code = !files || touchesCode(files)
if (!code) console.error('Typprüfung ausgelassen: Die Änderung betrifft weder Code noch Konfiguration.')
const sources = files && touchesDocs(files) ? testSources(git, root) : []
if (!sources) {
  console.error('Die Testdateien ließen sich nicht auflisten (git ls-files).')
  process.exit(2)
}
const readers = docReaders(files ?? [], sources)
const small = isSmallMachine()
const lanes = checkFastLanes(process.execPath, root, parsed.args, { code, readers, small })
process.exit(await runLanesInTerminal(lanes, root, small && code ? SKIPPED_WHEN_SMALL : []))
