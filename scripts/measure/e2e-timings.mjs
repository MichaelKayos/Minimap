// Zeiten eines E2E-Laufs je Datei und je Fall, aus den Berichten `<stufe>-result.json`,
// die tests/e2e/run.mjs bei den Protokollen ablegt (artifacts/e2e/run-*/).
//
//   node scripts/measure/e2e-timings.mjs [<run-ordner>] [--top=15] [--write]
// Ohne Ordner: der jüngste unter artifacts/e2e/. `--write` trägt die Zeiten der ersten Stufe
// (`fake*-result.json`, auch aus Teilen) in tests/e2e/timings.json ein, nach denen
// tests/e2e/parallel.mjs die Teile bildet; Dateien ohne neue Messung behalten ihre Zeit.
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { stageSpecs } from '../lib/e2e-plan.mjs'
import { fileTimings, parseTimings, slowestTests, specTimings } from '../lib/e2e-timings.mjs'

const args = process.argv.slice(2)
const top = Number(args.find((arg) => arg.startsWith('--top='))?.slice(6) ?? 15)
const artifacts = resolve(import.meta.dirname, '../../artifacts/e2e')
const e2e = resolve(import.meta.dirname, '../../tests/e2e')

async function latestRun() {
  const runs = (await readdir(artifacts)).filter((name) => name.startsWith('run-'))
  const dated = await Promise.all(
    runs.map(async (name) => ({ name, time: (await stat(join(artifacts, name))).mtimeMs }))
  )
  const latest = dated.sort((a, b) => b.time - a.time)[0]
  if (!latest) throw new Error(`Kein Lauf unter ${artifacts}.`)
  return join(artifacts, latest.name)
}

const run = args.find((arg) => !arg.startsWith('--')) ?? (await latestRun())
const reports = (await readdir(run)).filter((name) => name.endsWith('-result.json'))
if (!reports.length) throw new Error(`Keine Berichte *-result.json in ${run}.`)
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`.padStart(9)

for (const name of reports) {
  const report = JSON.parse(await readFile(join(run, name), 'utf8'))
  const files = fileTimings(report)
  const total = files.reduce((sum, file) => sum + file.ms, 0)
  console.log(`\n## ${name.replace('-result.json', '')}: ${seconds(total).trim()} in Fällen, ${files.length} Dateien`)
  for (const file of files.slice(0, top))
    console.log(`${seconds(file.ms)}  ${String(file.tests).padStart(3)} Fälle  ${file.file}`)
  console.log(`\nLangsamste Fälle:`)
  for (const test of slowestTests(report, top)) console.log(`${seconds(test.ms)}  ${test.file} › ${test.title}`)
}

/** Schreibt tests/e2e/timings.json aus den Berichten der ersten Stufe dieses Laufs. */
async function writeTimings() {
  const fake = reports.filter((name) => /^fake(-\d+)?-result\.json$/.test(name))
  if (!fake.length) throw new Error(`Kein Bericht der ersten Stufe (fake*-result.json) in ${run}.`)
  const parsed = await Promise.all(fake.map(async (name) => JSON.parse(await readFile(join(run, name), 'utf8'))))
  const target = join(e2e, 'timings.json')
  const known = await readFile(target, 'utf8').then(
    (text) => parseTimings(JSON.parse(text)),
    () => ({})
  )
  const timings = specTimings(parsed, known, stageSpecs(e2e))
  await writeFile(target, `${JSON.stringify(timings, null, 2)}\n`)
  console.log(`\n${Object.keys(timings).length} Zeiten in ${target} (aus ${fake.join(', ')}).`)
}

if (args.includes('--write')) await writeTimings()
