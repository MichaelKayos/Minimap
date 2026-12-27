// Zeiten eines E2E-Laufs je Datei und je Fall, aus den Berichten `<stufe>[-<teil>]-result.json`,
// die tests/e2e/run.mjs bei den Protokollen ablegt (artifacts/e2e/run-*/).
//
//   node scripts/measure/e2e-timings.mjs [<ordner> …] [--top=15] [--write [--fresh]]
// Ohne Ordner: der jüngste Lauf unter artifacts/e2e/. Die Berichte werden in den Ordnern samt Unterordnern gesucht,
// so taugen auch die heruntergeladenen Diagnose-Artefakte der CI-Teile (`electron-e2e-diagnostics-linux-<i>`).
// `--write` trägt die Zeiten der ersten Stufe (`fake*-result.json`) in tests/e2e/timings.json ein, nach denen
// tests/e2e/parallel.mjs und `run.mjs --shard` die Teile bilden: je Datei der Median aus der bisherigen Zeit und allen
// Messungen (testarchitektur/70). `--fresh` lässt die bisherigen Zeiten weg, etwa wenn sie von einem anderen Rechner stammen.
// Danach nennt das Skript, wie weit sich die drei Teile der CI verschieben; unter GitHub Actions schreibt es
// `shift` (in Prozent), `propose` (`true` über SHIFT_LIMIT) und die Sekunden je Teil (`before`, `after`, etwa
// `159,162,157`) nach `$GITHUB_OUTPUT`; scripts/nachtlauf/zeiten-melden.mjs meldet sie als Issue.
import { appendFile, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { SHIFT_LIMIT, stageSpecs, timingShift } from '../lib/e2e-plan.mjs'
import { fileTimings, parseTimings, slowestTests, specTimings } from '../lib/e2e-timings.mjs'

/** So viele Teile hat die Fake-Stufe in der CI (electron-e2e-plattform.yml, `--shard=<i>/3`). */
const CI_PARTS = 3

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

const folders = args.filter((arg) => !arg.startsWith('--'))
const roots = folders.length ? folders : [await latestRun()]
const found = await Promise.all(
  roots.map(async (root) =>
    (await readdir(root, { recursive: true, encoding: 'utf8' }))
      .filter((name) => name.endsWith('-result.json'))
      .map((name) => join(root, name))
  )
)
const reports = found.flat().sort()
if (!reports.length) throw new Error(`Keine Berichte *-result.json in ${roots.join(', ')}.`)
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`.padStart(9)

for (const path of reports) {
  const report = JSON.parse(await readFile(path, 'utf8'))
  const files = fileTimings(report)
  const total = files.reduce((sum, file) => sum + file.ms, 0)
  console.log(`\n## ${path}: ${seconds(total).trim()} in Fällen, ${files.length} Dateien`)
  if (!top) continue
  for (const file of files.slice(0, top))
    console.log(`${seconds(file.ms)}  ${String(file.tests).padStart(3)} Fälle  ${file.file}`)
  console.log(`\nLangsamste Fälle:`)
  for (const test of slowestTests(report, top)) console.log(`${seconds(test.ms)}  ${test.file} › ${test.title}`)
}

/** Schreibt tests/e2e/timings.json aus den Berichten der ersten Stufe und nennt die Verschiebung der CI-Teile. */
async function writeTimings() {
  const fake = reports.filter((path) => /^fake(-\d+)?-result\.json$/.test(basename(path)))
  if (!fake.length) throw new Error(`Kein Bericht der ersten Stufe (fake*-result.json) in ${roots.join(', ')}.`)
  const parsed = await Promise.all(fake.map(async (path) => JSON.parse(await readFile(path, 'utf8'))))
  const target = join(e2e, 'timings.json')
  const known = await readFile(target, 'utf8').then(
    (text) => parseTimings(JSON.parse(text)),
    () => ({})
  )
  const specs = stageSpecs(e2e)
  const timings = specTimings(parsed, args.includes('--fresh') ? {} : known, specs)
  await writeFile(target, `${JSON.stringify(timings, null, 2)}\n`)
  console.log(`\n${Object.keys(timings).length} Zeiten in ${target} (aus ${fake.length} Berichten).`)

  const { before, after, shift } = timingShift(specs, known, timings, CI_PARTS)
  const percent = Math.round(shift * 100)
  console.log(`Teile der CI in neuen Zeiten: bisher ${before.join(', ')} s, neu ${after.join(', ')} s (${percent} %).`)
  if (process.env.GITHUB_OUTPUT)
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `shift=${percent}\npropose=${shift > SHIFT_LIMIT}\nbefore=${before.join(',')}\nafter=${after.join(',')}\n`
    )
}

if (args.includes('--write')) await writeTimings()
