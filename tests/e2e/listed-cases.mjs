// Die Fallliste vor einem Lauf (testarchitektur/69): run.mjs fragt Playwright mit demselben Befehl und derselben Umgebung,
// nur mit `--list --reporter=json`, welche Fälle die Auswahl enthält (Stufe, Teil, Dateien, MINIMAP_E2E_GREP), und
// prüft den Lauf danach dagegen (scripts/lib/e2e-expected.mjs).
import { spawn } from 'node:child_process'
import { once } from 'node:events'

/**
 * Der JSON-Bericht von `playwright test --list` für dieselbe Auswahl, oder `undefined`, wenn Playwright keinen lesbaren
 * Bericht ausgibt. Ohne Anzeige (`xvfb-run`): Das Listen startet keine App. Findet Playwright keinen Fall, steht im
 * Bericht eine leere Liste; das Urteil lässt den Lauf dann scheitern.
 * @param {string} file das Programm, `process.execPath`
 * @param {readonly string[]} args die Argumente des Laufs, ab der CLI von Playwright
 * @param {NodeJS.ProcessEnv} env
 * @returns {Promise<unknown>}
 */
export async function listedCases(file, args, env) {
  const child = spawn(file, [...args, '--list', '--reporter=json'], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  /** @type {Buffer[]} */
  const chunks = []
  child.stdout.on('data', (chunk) => chunks.push(chunk))
  await once(child, 'close')
  const text = Buffer.concat(chunks).toString('utf8')
  try {
    return JSON.parse(text.slice(text.indexOf('{')))
  } catch {
    return undefined
  }
}
