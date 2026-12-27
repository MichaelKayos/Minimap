// Startet einen schweren Befehl, sobald auf dem Rechner Platz ist (testarchitektur/101, scripts/lib/machine-queue.mjs). Der
// Bedarf steht dort unter dem Namen des Befehls. Ein eigener Prozess, der nur wartet: Er meldet sich auch, während
// quality.mjs auf fallow wartet, und Stryker und electron-vite sind nicht unsere Skripte.
//
// node scripts/quality/schwer.mjs check:fast scripts/quality/check-fast.mjs [<Argumente>]
import { spawn } from 'node:child_process'
import { NEEDS, isSmallMachine, takeTurn } from '../lib/machine-queue.mjs'

const [name, script, ...args] = process.argv.slice(2)
if (!name || !script || !NEEDS[name]) {
  console.error(`Aufruf: node scripts/quality/schwer.mjs <Name> <Skript> […]; Namen: ${Object.keys(NEEDS).join(', ')}`)
  process.exit(2)
}
// Mit `--voll` hat ein Befehl einen eigenen Bedarf, wenn einer eingetragen ist.
await takeTurn(args.includes('--voll') && NEEDS[`${name} --voll`] ? `${name} --voll` : name)
if (isSmallMachine()) process.env['MINIMAP_TEST_WORKERS'] ??= '1'
const child = spawn(process.execPath, [script, ...args], { stdio: 'inherit' })
// Strg+C erreicht auch den Befehl; hier nur auf sein Ende warten, damit der Anteil so lange belegt bleibt.
process.on('SIGINT', () => {})
process.on('SIGTERM', () => child.kill('SIGTERM'))
child.on('error', (error) => {
  console.error(`${script} startet nicht: ${error.message}`)
  process.exit(2)
})
child.on('close', (code) => process.exit(code ?? 1))
