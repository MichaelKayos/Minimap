// Die ganze E2E-Suite in Teilen zugleich (`npm run test:e2e:parallel`): die erste Stufe in
// `--jobs` Teilen, daneben die übrigen Stufen nacheinander in einem Lauf. Die Teile entstehen
// aus den gemessenen Zeiten in tests/e2e/timings.json als zusammenhängende Stücke der
// Dateiliste (`e2eChunks`); ohne Messung teilt Playwright nach Fällen (`--shard`).
// Jeder Teil startet tests/e2e/run.mjs mit eigenem Testprofil und eigener App; alle schreiben
// in denselben Protokollordner. Vorher bauen: `npm run build:e2e`.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile } from 'node:fs/promises'
import { availableParallelism, freemem } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { MAX_REPEATS, e2eChunks, e2eJobs, e2eParts } from '../../scripts/lib/e2e-plan.mjs'
import { repeatableFailures } from '../../scripts/lib/e2e-expected.mjs'
import { tracePasses } from '../../scripts/lib/e2e-repeat.mjs'
import { newRunFolder } from '../../scripts/lib/generated-files.mjs'
import { takeTurn } from '../../scripts/lib/machine-queue.mjs'
import { timedSpecs } from './timed-specs.mjs'

const requested = process.argv.find((arg) => arg.startsWith('--jobs='))?.slice('--jobs='.length)
// Erst warten, dann den freien Speicher messen.
await takeTurn('test:e2e:parallel')
const jobs = e2eJobs(requested, { cores: availableParallelism(), freeBytes: freemem() })
const artifacts = resolve(import.meta.dirname, '../../artifacts/e2e')
const shared = await newRunFolder(artifacts)
console.log(`E2E in ${jobs} Teilen der ersten Stufe, daneben die übrigen Stufen. Protokolle: ${shared}`)

/** Startet tests/e2e/run.mjs; jede Zeile trägt `label` davor, damit sich die Ausgaben lesen lassen. */
async function runPart(label, args, env) {
  const child = spawn(process.execPath, [join(import.meta.dirname, 'run.mjs'), ...args], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  for (const stream of [child.stdout, child.stderr])
    createInterface({ input: stream }).on('line', (line) => console.log(`[${label}] ${line}`))
  const [code] = await once(child, 'close')
  return code
}

/**
 * Die Teile nach Zeit, oder `undefined` für die Teilung nach Fällen: ohne tests/e2e/timings.json
 * und mit `MINIMAP_E2E_INBOX_BENCH=1`, denn dann gehören auch Messungen unter `messen/` zur
 * ersten Stufe, die keine Dateiliste kennt.
 */
async function timedChunks() {
  const timed = await timedSpecs()
  return timed && e2eChunks(timed.specs, timed.timings, jobs)
}

const chunks = await timedChunks()
if (chunks)
  for (const [index, { files, seconds }] of chunks.entries())
    console.log(`fake ${index + 1}/${chunks.length}: ${files.length} Dateien, gemessen ${seconds} s in Fällen`)
else console.log('Keine Zeiten in tests/e2e/timings.json: Teilung nach Fällen (--shard).')

/**
 * Mit MINIMAP_E2E_TRACE=wiederholung laufen die Teile ohne Trace und das einzelne Wiederholen unten mit; run.mjs
 * wiederholt dann nicht selbst noch einmal (scripts/lib/e2e-repeat.mjs).
 */
const traces = tracePasses(process.env.MINIMAP_E2E_TRACE)
const firstTrace = traces.repeat ? { MINIMAP_E2E_TRACE: traces.first ?? '' } : {}
const repeatTrace = traces.repeat ? { MINIMAP_E2E_TRACE: traces.repeat } : {}

const started = Date.now()
const parts = e2eParts(jobs, chunks)
const results = await Promise.all(
  parts.map(async ({ label, args }) => {
    // Die Apps teilen sich einen Bildschirm: Fokus emulieren, sonst nehmen sie ihn sich gegenseitig.
    const env = { MINIMAP_E2E_ARTIFACTS: shared, MINIMAP_E2E_FOCUS_EMULATION: '1', ...firstTrace }
    const code = await runPart(label, args, env)
    return { label, code, seconds: Math.round((Date.now() - started) / 1000) }
  })
)

for (const { label, code, seconds } of results)
  console.log(`${label}: ${code === 0 ? 'grün' : `Exit ${code}`} nach ${seconds} s`)
console.log(
  `Gesamt: ${Math.round((Date.now() - started) / 1000)} s. Zeiten je Datei: node scripts/measure/e2e-timings.mjs ${shared} (tests/e2e/timings.json zieht der Nachtlauf nach)`
)
if (results.every(({ code }) => code === 0)) process.exit(0)

/**
 * Gescheiterte Fälle der ersten Stufe laufen danach einzeln und ohne Last noch einmal, mit
 * echtem Fokus. Einzeln grün heißt: unter Last gescheitert. Der Lauf gilt dann als grün, die
 * Fälle stehen in der Ausgabe. Scheitert ein anderer Teil oder einer einzeln, bleibt er rot,
 * ebenso, wenn in einem Teil ein gelisteter Fall fehlt oder übersprungen ist, ein Fehler außerhalb
 * der Fälle (etwa beim Abbau des Workers) oder eine Abweichung vom Vertrag im Urteil steht (das
 * Urteil von run.mjs, scripts/lib/e2e-expected.mjs): Das macht kein Wiederholen grün.
 */
const failed = []
for (const [index, { code, label }] of results.entries()) {
  if (code === 0) continue
  const name = parts[index]?.verdict
  const verdict = name ? await readFile(join(shared, name), 'utf8').then(JSON.parse, () => undefined) : undefined
  const found = repeatableFailures(verdict)
  if (!found) {
    console.log(`${label} scheiterte nicht nur an einzelnen Fällen: kein Wiederholen.`)
    process.exit(1)
  }
  failed.push(...found)
}
if (failed.length > MAX_REPEATS) {
  console.log(`${failed.length} Fälle gescheitert, mehr als ${MAX_REPEATS}: kein Wiederholen.`)
  process.exit(1)
}
const again = join(shared, 'wiederholt')
await mkdir(again, { recursive: true })
for (const { title } of failed) {
  console.log(`Einzeln wiederholt: ${title}`)
  const env = { MINIMAP_E2E_ARTIFACTS: again, MINIMAP_E2E_GREP: title, ...repeatTrace }
  const code = await runPart('einzeln', ['--stage=fake'], env)
  if (code !== 0) {
    console.log(`Auch einzeln rot: ${title}`)
    process.exit(1)
  }
}
console.log(
  `Unter Last gescheitert, einzeln grün (${failed.length}):\n${failed.map(({ file, title }) => `  ${file} › ${title}`).join('\n')}`
)
process.exit(0)
