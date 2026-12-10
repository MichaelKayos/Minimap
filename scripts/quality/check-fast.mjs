// Der Vitest-Teil von `npm run check:fast`: die Tests der Projekte node, dom und ssr, die von Änderungen
// betroffen sind. Optional ein Ref (`npm run check:fast -- <ref>`, auch `-- --changed <ref>`, oder die Umgebungsvariable
// CHECK_FAST_REF); ohne Ref gelten die nicht committeten Änderungen. Ein Skript statt einer Zeile in
// package.json, weil npm die Argumente ans Ende der ganzen Zeile hängt und cmd.exe keine Umgebungsvariablen
// ersetzt (technik/190).
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { changedArgs } from '../lib/check-fast-args.mjs'

const parsed = changedArgs(process.argv.slice(2), process.env)
if ('error' in parsed) {
  console.error(parsed.error)
  process.exit(2)
}
const require = createRequire(import.meta.url)
const bin = join(dirname(require.resolve('vitest/package.json')), require('vitest/package.json').bin.vitest)
const result = spawnSync(
  process.execPath,
  [bin, 'run', '--passWithNoTests', ...parsed.args, '--project', 'node', '--project', 'dom', '--project', 'ssr'],
  { stdio: 'inherit' }
)
process.exit(result.status ?? 2)
