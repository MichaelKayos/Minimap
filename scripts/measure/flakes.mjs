// Flake-Liste des nächtlichen Laufs (.github/workflows/flakes.yml, testing/62): wertet die wiederholten
// Durchgänge der E2E-Stufe `fake` und von `test:web` aus.
//
//   node scripts/measure/flakes.mjs --dir=<ordner> --runs=<n> --groups=fake,web --system=<name> [--json=<datei>]
// Im Ordner liegt je Durchgang ein Playwright-Bericht `<gruppe>-<durchgang>.json`. Die Tabelle geht auf die
// Konsole und, wenn gesetzt, an `$GITHUB_STEP_SUMMARY`; `--json` schreibt die ganze Liste, dazu getrennt `failing`
// (in jedem Durchgang rot, testarchitektur/66) und `flaky`. Ein Fall in `failing` erscheint als Fehler (`::error`), einer in
// `flaky` als Warnung. Der Exit-Code ist 1, wenn ein Fall scheiterte oder ein Durchgang keinen Bericht hat, sonst 0.
import { appendFile, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { flakeList, flakeMarkdown, reportFile, runCount, splitFailures } from '../lib/flakes.mjs'

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length)

const dir = option('dir')
const runs = runCount(option('runs'))
const groups = (option('groups') ?? '').split(',').filter(Boolean)
const system = option('system') ?? process.platform
if (!dir || runs === undefined || !groups.length) {
  console.error(
    'Aufruf: --dir=<ordner> --runs=<1–9999> --groups=<gruppe>[,<gruppe>] [--system=<name>] [--json=<datei>]'
  )
  process.exit(2)
}

const names = await readdir(dir).catch(() => [])
const reports = await Promise.all(
  names.flatMap((name) => {
    const found = reportFile(name)
    if (!found || !groups.includes(found.group)) return []
    return [readFile(join(dir, name), 'utf8').then((text) => ({ ...found, report: parse(text) }))]
  })
)

/** @param {string} text */
function parse(text) {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const list = flakeList(reports, Object.fromEntries(groups.map((group) => [group, runs])))
const markdown = flakeMarkdown(system, list)
console.log(markdown)
const summary = process.env.GITHUB_STEP_SUMMARY
if (summary) await appendFile(summary, markdown)
const { failing, flaky } = splitFailures(list.tests)
/** @param {string} text */
const annotation = (text) => text.replace(/%/g, '%25').replace(/\r?\n/g, ' ')
for (const test of failing)
  console.log(`::error::${system}: scheitert in jedem Durchgang: ${annotation(`${test.key}: ${test.firstError}`)}`)
for (const test of flaky)
  console.log(`::warning::${system}: wackelt (${test.failures} von ${test.runs}): ${annotation(test.key)}`)
const json = option('json')
if (json) await writeFile(json, `${JSON.stringify({ system, runs, groups, ...list, failing, flaky }, null, 2)}\n`)
process.exit(list.broken.length || list.tests.some((test) => test.failures > 0) ? 1 : 0)
