// `npm run check:fast` (infrastructure/15, infrastructure/24): Typprüfung, oxlint und die Tests der Projekte node, dom, ssr und clickdummy, die von
// Änderungen betroffen sind, alle nebeneinander (scripts/lib/parallel-steps.mjs). Optional ein Ref
// (`npm run check:fast -- <ref>`, auch `-- --changed <ref>`, oder die Umgebungsvariable CHECK_FAST_REF); ohne Ref gelten
// die nicht committeten Änderungen. Ein Skript statt einer Zeile in package.json, weil npm die Argumente ans Ende der
// ganzen Zeile hängt und cmd.exe keine Umgebungsvariablen ersetzt.
import { resolve } from 'node:path'
import { changedArgs } from '../lib/check-fast-args.mjs'
import { checkFastSteps, runStepsInTerminal } from '../lib/parallel-steps.mjs'

const parsed = changedArgs(process.argv.slice(2), process.env)
if ('error' in parsed) {
  console.error(parsed.error)
  process.exit(2)
}
const root = resolve(import.meta.dirname, '..', '..')
process.exit(await runStepsInTerminal(checkFastSteps(process.execPath, root, parsed.args), root))
