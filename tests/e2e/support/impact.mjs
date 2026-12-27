// Messung für `--affected` (testarchitektur/71), nur mit MINIMAP_E2E_IMPACT=1 (`node scripts/measure/e2e-impact.mjs`):
// welche Quelldateien unter `src/` jede Spec-Datei ausführt. Hauptprozess und Fenster zählen ab ihrem ersten
// Skript (tests/e2e/build/impact.ts). Das Gerüst holt die Zählung am Anfang
// einer neuen Spec-Datei und am Ende jedes Falls ab und schreibt sie je Worker nach `<Protokolle>/impact/`.
// Was vor dem ersten Fall eines Workers lief, gilt als Start und damit für alle Spec-Dateien.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { SourceMap } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { START, executedOffsets, lineStarts, positionAt, repoSource } from '../../../scripts/lib/e2e-impact.mjs'

const enabled = process.env.MINIMAP_E2E_IMPACT === '1'
const repo = resolve(import.meta.dirname, '../../..')
const e2eDir = resolve(import.meta.dirname, '..')
const out = () => process.env.MINIMAP_E2E_OUT ?? join(repo, 'out-e2e')

/** Zustand dieses Workers: Start, Quellen je Spec-Datei, die laufende Spec-Datei, die laufende App. */
const state = {
  startup: new Set(),
  /** @type {Map<string, Set<string>>} */
  specs: new Map(),
  /** @type {string | undefined} */
  current: undefined,
  /** @type {import('@playwright/test').ElectronApplication | undefined} */
  app: undefined,
  /** Spec-Dateien (oder `START`), bei denen Zahlen verloren gingen. */
  lost: new Set(),
  /** Wie lange das Abholen bisher dauerte, in Millisekunden. */
  takeMs: 0
}

/** Der Name der Datei dieses Workers; die Prozessnummer allein kann sich über getrennte Läufe wiederholen. */
const worker = `${process.pid}-${Date.now().toString(36)}`

/** @type {Map<string, { starts: number[], map: SourceMap, dir: string } | null>} */
const scripts = new Map()

/** Die Datei im Bau zu einer URL der Coverage, sonst `undefined`. */
function builtFile(url) {
  if (url.startsWith('file:')) return fileURLToPath(url)
  if (url.startsWith('app://minimap/')) return join(out(), 'renderer', new URL(url).pathname)
  return undefined
}

function scriptOf(url) {
  if (!scripts.has(url)) {
    const file = builtFile(url)
    try {
      const text = file ? readFileSync(file, 'utf8') : undefined
      const payload = file ? JSON.parse(readFileSync(`${file}.map`, 'utf8')) : undefined
      scripts.set(
        url,
        file && text && payload ? { starts: lineStarts(text), map: new SourceMap(payload), dir: dirname(file) } : null
      )
    } catch {
      // Ohne Sourcemap (Preload, Pakete außerhalb des Baus) gibt es keine Zuordnung.
      scripts.set(url, null)
    }
  }
  return scripts.get(url)
}

/** Die Quelldateien unter `src/` zu einer Coverage (`Profiler.takePreciseCoverage`). */
function sourcesOf(coverage) {
  const files = new Set()
  for (const { url, functions } of coverage) {
    const script = scriptOf(url)
    if (!script) continue
    for (const offset of executedOffsets(functions)) {
      const { line, column } = positionAt(script.starts, offset)
      const entry = script.map.findEntry(line, column)
      const source = 'originalSource' in entry ? entry.originalSource : undefined
      const file = source && repoSource(script.dir, source, repo)
      if (file) files.add(file)
    }
  }
  return files
}

/** Was der Hauptprozess liefert, oder `undefined`, wenn er nicht antwortet (abgestürzt, hängt). */
async function collect(app) {
  try {
    const taken = app.evaluate(() => /** @type {any} */ (globalThis).__minimapImpact?.())
    const late = new Promise((done) => setTimeout(() => done(undefined), 8_000))
    return /** @type {{ coverage: any[], lost: number } | undefined} */ (await Promise.race([taken, late]))
  } catch {
    return undefined
  }
}

/**
 * Holt die Zählung von Hauptprozess und Fenstern ab und rechnet sie `bucket` zu (`undefined`: der Start).
 * Ging dabei etwas verloren, gilt die Spec-Datei als ungemessen (`lost`), beim Start alle dieses Workers.
 */
async function take(bucket) {
  const app = state.app
  if (!app) return
  const started = Date.now()
  const taken = await collect(app)
  const files = sourcesOf(taken?.coverage ?? [])
  const target = bucket === undefined ? state.startup : (state.specs.get(bucket) ?? new Set())
  files.forEach((file) => target.add(file))
  if (bucket !== undefined) state.specs.set(bucket, target)
  if (!taken || taken.lost > 0) state.lost.add(bucket ?? START)
  state.takeMs += Date.now() - started
  save()
}

function save() {
  const dir = join(process.env.MINIMAP_E2E_ARTIFACTS ?? join(repo, 'artifacts/e2e'), 'impact')
  mkdirSync(dir, { recursive: true })
  const specs = Object.fromEntries([...state.specs].map(([spec, files]) => [spec, [...files].sort()]))
  const record = { startup: [...state.startup].sort(), specs, lost: [...state.lost].sort(), takeMs: state.takeMs }
  writeFileSync(join(dir, `worker-${worker}.json`), JSON.stringify(record))
}

/** Nach jedem Start der App: von ihr wird abgeholt. */
export function impactLaunched(app) {
  if (!enabled) return
  // Die vorige App endete ohne Abholen (Absturz): Ihre letzten Zahlen fehlen.
  if (state.app) state.lost.add(state.current ?? START)
  state.app = app
}

/** Vor dem Beenden der App: Was seit dem letzten Abholen lief, gehört der laufenden Spec-Datei. */
export async function impactClosing() {
  if (!enabled) return
  await take(state.current)
  state.app = undefined
}

/** Am Anfang eines Falls: Der erste Fall des Workers schließt den Start ab, eine neue Spec-Datei beginnt. */
export async function impactTestStarted(file) {
  if (!enabled) return
  const spec = relative(e2eDir, file).replace(/\\/g, '/')
  if (state.current === spec) return
  await take(state.current === undefined ? undefined : spec)
  state.current = spec
}

/** Am Ende eines Falls: Was lief, gehört seiner Spec-Datei. */
export async function impactTestEnded() {
  if (!enabled) return
  await take(state.current)
}
