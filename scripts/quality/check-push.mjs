// `npm run check:push` (infrastructure/31, testarchitektur/102): vor dem Push, was sonst erst die CI meldet und wenig Speicher
// braucht: Format und oxlint über alles, ESLint für die Dateien, die der Zweig seit der Merge-Basis zu main geändert hat,
// auch nicht committete, und die Regeltests, die oft brechen. `-- --voll` ergänzt Typen, toten Code und Grenzen
// (`quality:static`, dasselbe wie im ersten Tor der CI) und das Einstiegsbudget, wenn die Änderung den Einstieg trifft. Was
// wann läuft, steht in scripts/lib/check-push.mjs. Jede Prüfung läuft, auch wenn eine andere scheitert; am Ende stehen die
// gescheiterten. Ohne Unit-Tests: Die fährt `check:fast`.
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { changedFiles } from '../lib/change-scope.mjs'
import { checkPushLanes } from '../lib/check-push.mjs'
import { gitIn } from '../lib/git-in.mjs'
import { isSmallMachine } from '../lib/machine-queue.mjs'
import { SKIPPED_WHEN_SMALL, oneLane, runLanesInTerminal } from '../lib/parallel-steps.mjs'

// npm setzt `npm_execpath` auf sein eigenes Skript; damit startet jeder Schritt dieselbe npm-Fassung.
const npmCli = process.env['npm_execpath']
if (!npmCli) {
  console.error('Über `npm run check:push` starten: npm_execpath fehlt.')
  process.exit(2)
}
const full = process.argv.includes('--voll')
const unknown = process.argv.slice(2).filter((arg) => arg !== '--voll')
if (unknown.length > 0) {
  console.error(`Unbekannt: ${unknown.join(' ')}. Aufruf: npm run check:push [-- --voll]`)
  process.exit(2)
}
const root = resolve(import.meta.dirname, '..', '..')
const changed = changedFiles(gitIn(root))
if (!changed) {
  console.error('Umfang der Änderung unbekannt: keine Merge-Basis zu main, oder git antwortet nicht.')
  process.exit(2)
}
const lanes = checkPushLanes(process.execPath, root, npmCli, changed, (file) => existsSync(join(root, file)), { full })
// Auch, was wegfällt, ist so zu sehen: ohne „npm run budget“ traf die Änderung mit `--voll` den Einstieg nicht.
const names = lanes.flat(2).map(({ name }) => name)
console.log(`${changed.length} geänderte Dateien seit der Merge-Basis zu main. Läuft: ${names.join(', ')}`)
const small = isSmallMachine()
process.exit(await runLanesInTerminal(small ? oneLane(lanes) : lanes, root, small && full ? SKIPPED_WHEN_SMALL : []))
