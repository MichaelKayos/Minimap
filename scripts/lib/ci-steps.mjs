// Die Schritte des Paketbaus im Workflow (release-workflow/02): jeder Schritt
// steht mit Namen im Protokoll, und der erste, der scheitert, beendet den Lauf
// mit einer deutschen Meldung und Exit-Code 1.
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..', '..')

/** @returns {never} */
export function ciFail(message) {
  console.error(`Paketbau gescheitert: ${message}`)
  process.exit(1)
}

/** Führt `command` mit sichtbarer Ausgabe aus; scheitert es, endet der Lauf. */
export function step(label, command, args, options = {}) {
  console.log(`\n=== ${label}`)
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.status !== 0) ciFail(`${label}: ${outcome(result)}`)
}

function outcome(result) {
  if (result.error) return result.error.message
  return result.signal ? `beendet durch ${result.signal}` : `Exit-Code ${result.status}`
}

/** Ein Skript aus `npm run`; npm ist unter Windows eine .cmd-Datei und startet nur über die Shell. */
export function npmRun(label, name) {
  step(label, `npm run ${name}`, [], { shell: true, cwd: root })
}

/** Ein Skript aus scripts/package mit dem laufenden node. */
export function packageScript(label, name, args) {
  step(label, process.execPath, [join(import.meta.dirname, '..', 'package', name), ...args])
}

/** Beendet den Lauf mit allen gefundenen Problemen auf einmal; ohne Probleme geht er weiter. */
export function report(problems) {
  if (problems.length) ciFail(problems.join(' '))
}
