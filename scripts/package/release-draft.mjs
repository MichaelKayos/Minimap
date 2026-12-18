// Teil-Entwurf und Nachliefern im Workflow pakete.yml (release-workflow/07). Zwei Befehle, beide
// schreiben Zeilen für `$GITHUB_OUTPUT` und enden bei einem Problem mit Exit-Code 1:
//
// `node scripts/package/release-draft.mjs parts <Ordner> <Version> <kurzer SHA>`
//   → `present=windows,linux` und `missing=macos` (Job `sammeln`)
// `node scripts/package/release-draft.mjs plan <releases.json> <Tag> <Lauf-ID>`
//   → `mode=create` oder `mode=update` (Job `release`); releases.json ist die Ausgabe von
//   `gh api --paginate --slurp repos/<Besitzer>/<Repository>/releases`.
import { readdirSync, readFileSync } from 'node:fs'
import { draftPlan, releaseParts } from '../lib/release-draft.mjs'

/** @param {string} dir @param {string} version @param {string} sha */
function parts(dir, version, sha) {
  const found = releaseParts(readdirSync(dir), version, sha)
  if ('problem' in found) return found
  return { text: `present=${found.present.join(',')}\nmissing=${found.missing.join(',')}\n` }
}

/** @param {string} file @param {string} tag @param {string} runId */
function plan(file, tag, runId) {
  // `--slurp` legt die Seiten der Liste in ein äußeres Array.
  const releases = [JSON.parse(readFileSync(file, 'utf8'))].flat(2)
  const decided = draftPlan(releases, tag, runId)
  if ('problem' in decided) return decided
  return { text: `mode=${decided.mode}\n` }
}

/** @type {Record<string, (a: string, b: string, c: string) => { text: string } | { problem: string }>} */
const commands = { parts, plan }
const [command = '', a, b, c] = process.argv.slice(2)
const run = Object.hasOwn(commands, command) ? commands[command] : undefined
const result =
  run && a && b && c
    ? run(a, b, c)
    : {
        problem: `Aufruf: release-draft.mjs parts|plan <Pfad> <Wert> <Wert>, nicht: ${process.argv.slice(2).join(' ')}`
      }
if ('problem' in result) {
  // Auf stderr: stdout geht in `$GITHUB_OUTPUT`.
  console.error(`::error::${result.problem}`)
  process.exit(1)
}
process.stdout.write(result.text)
