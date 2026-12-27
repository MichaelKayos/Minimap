// Misst, welche Quelldateien jede Spec-Datei der ersten Stufe ausführt, und schreibt die Zuordnung für
// `node tests/e2e/run.mjs --affected` (testarchitektur/71, docs/electron-testing.md#gemessene-zuordnung).
//
//   node scripts/measure/e2e-impact.mjs [--no-build] [--isolated] [--out=<datei>] [Argumente für run.mjs, etwa --files=01,02]
//   node scripts/measure/e2e-impact.mjs --merge=<Protokollordner>[,<weitere>] [--out=<datei>]
//   node scripts/measure/e2e-impact.mjs --compare=<a.json>,<b.json>
//
// Baut den E2E-Bau mit Sourcemaps nach out-e2e-impact/, fährt die Stufe mit MINIMAP_E2E_IMPACT=1 und führt die
// Messungen der Worker zusammen (scripts/lib/e2e-impact.mjs). Ohne `--out` nach tests/e2e/impact.json; die Datei
// gehört nur ins Repository, wenn sie aus einem Lauf der ganzen Stufe stammt.
//
// `--isolated`: jede Spec-Datei in einem eigenen Lauf mit frischer App. Im gemeinsamen Lauf rechnet die einmalige
// Vorbereitung (erste Umgebung, Dienste, die beim ersten Gebrauch starten) nur der ersten Spec-Datei zu, die sie
// auslöst; einzeln führt jede Spec-Datei sie selbst aus, und die Regel für alle greift.
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { buildImpact, compareImpact, impactRunArgs, readImpact } from '../lib/e2e-impact.mjs'
import { e2eFiles, stageSpecs } from '../lib/e2e-plan.mjs'
import { newRunFolder } from '../lib/generated-files.mjs'

const repo = resolve(import.meta.dirname, '../..')
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const own = ['--no-build', '--isolated', '--out=', '--merge=', '--compare=']
const passed = process.argv.slice(2).filter((arg) => !own.some((prefix) => arg.startsWith(prefix)))
const target = resolve(option('out') ?? join(repo, 'tests/e2e/impact.json'))

/** Liest eine Zuordnung oder endet mit einer Meldung. */
function load(file) {
  const impact = readImpact(JSON.parse(readFileSync(file, 'utf8')))
  if (!impact) {
    console.error(`${file}: keine gültige Zuordnung.`)
    process.exit(1)
  }
  return impact
}

/** Eine Zeile je Quelldatei, damit ein Vergleich zweier Fassungen lesbar bleibt. */
function format(impact) {
  const files = Object.entries(impact.files).map(
    ([file, specs]) => `    ${JSON.stringify(file)}: ${JSON.stringify(specs)}`
  )
  const list = (values) => `[\n${values.map((value) => `    ${JSON.stringify(value)}`).join(',\n')}\n  ]`
  return `{\n  "version": 1,\n  "commit": ${JSON.stringify(impact.commit)},\n  "specs": ${list(impact.specs)},\n  "global": ${list(impact.global)},\n  "files": {\n${files.join(',\n')}\n  }\n}\n`
}

function merge(dirs) {
  const records = dirs.flatMap((dir) => {
    const folder = join(dir, 'impact')
    return readdirSync(folder)
      .filter((name) => name.startsWith('worker-') && name.endsWith('.json'))
      .map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')))
  })
  const lost = [...new Set(records.flatMap((record) => record.lost ?? []))]
  const seconds = records.reduce((sum, record) => sum + (record.takeMs ?? 0), 0) / 1000
  console.log(`Abholen: ${seconds.toFixed(1)} s in ${records.length} Workern; verloren: ${lost.join(', ') || 'nichts'}`)
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim()
  const impact = buildImpact(records, { commit })
  const text = format(impact)
  writeFileSync(target, text)
  console.log(
    `${target}: ${impact.specs.length} Spec-Dateien, ${Object.keys(impact.files).length} Quelldateien mit Zuordnung, ` +
      `${impact.global.length} für alle, ${(Buffer.byteLength(text) / 1024).toFixed(0)} KiB`
  )
}

const compare = option('compare')
if (compare) {
  const [first, second] = compare.split(',')
  const result = compareImpact(load(first), load(second))
  console.log(JSON.stringify(result, null, 2))
  process.exit(0)
}

const merging = option('merge')
if (merging) {
  merge(merging.split(','))
  process.exit(0)
}

/** @type {Record<string, string | undefined>} */
// Ohne Trace (testarchitektur/73): Mit ihm fehlte im Messlauf der Code des Session-Terminals (`session-suchen`: 769 statt
// 792 Dateien, mit MINIMAP_E2E_TRACE=0 wieder 792).
const env = {
  ...process.env,
  MINIMAP_E2E_IMPACT: '1',
  MINIMAP_E2E_TRACE: '0',
  MINIMAP_E2E_OUT: join(repo, 'out-e2e-impact')
}
const shell = process.platform === 'win32'
if (!process.argv.includes('--no-build')) {
  const config = 'tests/e2e/build/electron.vite.config.ts'
  const built = spawnSync('npx', ['electron-vite', 'build', '--config', config, '--outDir', 'out-e2e-impact'], {
    cwd: repo,
    env,
    stdio: 'inherit',
    shell
  })
  if (built.status !== 0) process.exit(built.status ?? 1)
}
env.MINIMAP_E2E_ARTIFACTS = await newRunFolder(join(repo, 'artifacts/e2e'), 'impact-')
const started = Date.now()
// Nur die erste Stufe (`impactRunArgs`): Ohne `--stage` führe run.mjs auch die übrigen Stufen auf dem Messbau.
const runE2e = (/** @type {string[]} */ args) =>
  spawnSync(process.execPath, [join(repo, 'tests/e2e/run.mjs'), ...impactRunArgs(args)], {
    cwd: repo,
    env,
    stdio: 'inherit'
  }).status

/** Die Spec-Dateien der Auswahl (`--files`, `--kern`), ohne Auswahl alle der ersten Stufe. */
function chosenSpecs() {
  const filters = e2eFiles(process.argv)?.map((filter) => new RegExp(filter))
  const specs = stageSpecs(join(repo, 'tests/e2e'))
  return filters ? specs.filter((spec) => filters.some((filter) => filter.test(`/tests/e2e/${spec}`))) : specs
}

const failed = []
if (process.argv.includes('--isolated')) {
  const rest = passed.filter((arg) => !arg.startsWith('--files=') && arg !== '--kern')
  for (const spec of chosenSpecs()) if (runE2e([`--files=${spec}`, ...rest]) !== 0) failed.push(spec)
} else if (runE2e(passed) !== 0) failed.push('Lauf')
console.log(`Messlauf: ${((Date.now() - started) / 1000).toFixed(0)} s, Protokolle: ${env.MINIMAP_E2E_ARTIFACTS}`)
merge([env.MINIMAP_E2E_ARTIFACTS])
if (failed.length) {
  console.warn(`Nicht grün (${failed.join(', ')}): Die Zuordnung ist unvollständig und gehört nicht ins Repository.`)
  process.exit(1)
}
