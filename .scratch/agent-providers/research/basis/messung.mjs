// Referenzmessung für Agent Providers 01, nur mit synthetischen Daten.
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, statSync, unlinkSync, rmdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { cpus, release, tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Node 24 lädt das vorhandene TypeScript direkt, auch bei Imports ohne Endung.
const deps = pathToFileURL(resolve(process.argv[2] ?? '.', 'package.json')).href
registerHooks({
  resolve(specifier, context, next) {
    // Die Messung startet keinen CLI-Worker. Die Pfade wären sonst Ausgaben von Vite.
    if (specifier.endsWith('?modulePath')) return { shortCircuit: true, url: 'data:text/javascript,export default null' }
    if (specifier.startsWith('.')) {
      for (const ext of ['.ts', '/index.ts']) {
        const url = new URL(specifier + ext, context.parentURL)
        if (existsSync(url)) return { shortCircuit: true, url: url.href }
      }
    }
    return next(specifier, specifier === 'valibot' ? { ...context, parentURL: deps } : context)
  }
})
const { createNativeSessions } = await import('../../../../src/main/sessions/native-sessions.ts')
const { createAppData } = await import('../../../../src/main/adapters/app-data/index.ts')
const { rasterTiles } = await import('../../../../src/renderer/src/sessions/raster-tiles.ts')
const { matches } = await import('../../../../src/renderer/src/sessions/session-tree.ts')
const { APP_FILES } = await import('../../../../src/main/ports/app-data.ts')
const root = '/synthetisch/nordlicht'
const count = 10_000
function entry(i) {
  const sessionId = 'c0decafe-0000-4000-8000-' + String(i).padStart(12, '0')
  const runId = 'run-' + i
  const config = { model: 'test', effort: null, profile: 'read-only', cwd: root }
  const base = { runId, sessionId }
  const events = [
    { ...base, kind: 'started', sequence: 1, config },
    { ...base, kind: 'text-delta', sequence: 2, text: 'Der Testlauf ist abgeschlossen.' },
    { ...base, kind: 'completed', sequence: 3 }
  ]
  const snapshot = {
    sessionId, providerId: 'codex', accountId: 'testkonto', threadId: 'thread-' + i, sequence: 3,
    phase: i % 4 === 0 ? 'ended' : 'free', lastRun: { runId, config, result: { kind: 'completed' } }
  }
  const history = [{ commandId: 'command-' + i, prompt: 'Prüfe die Änderungen am Entwurf.', events }]
  return {
    kind: 'native', cwd: root, environment: root, title: (i % 5 === 0 ? 'Anmeldung ' : 'Export ') + i,
    lastActivity: 1700000000000 + ((i * 7919) % count), conversation: { snapshot, history }
  }
}

const directory = mkdtempSync(join(tmpdir(), 'minimap-basis-'))
const filename = join(directory, APP_FILES.nativeSessions)
const data = createAppData(file => {
  assert.equal(file, APP_FILES.nativeSessions)
  return filename
})
const forbid = new Proxy({}, { get() { throw new Error('Zugriff auf einen Anbieter oder Arbeitsordner') } })
function setup() {
  data.update(APP_FILES.nativeSessions, () => ({
    format: 1, entries: Array.from({ length: count }, (_, i) => entry(i))
  }))
}
const timings = {}
function measure(key, action) {
  const start = performance.now()
  const result = action()
  const elapsed = performance.now() - start
  ;(timings[key] ??= []).push(+elapsed.toFixed(2))
  return result
}
function cycle() {
  const app = measure('erzeugen', () => createNativeSessions(data, forbid, { list: () => [] }))
  const first = measure('ersteListe', () => app.overview.list(root))
  assert.equal(first.sessions.length, count)
  const cached = measure('weitereListe', () => app.overview.list(root))
  assert.equal(cached.sessions.length, count)
  const all = cached.sessions
  const hits = measure('titelfilter', () => all.filter(item => matches(item.title, 'anmeldung')))
  assert.equal(hits.length, 2000)
  const tiles = measure('rasterdaten', () => rasterTiles({
    sessions: all.filter(item => item.status !== 'ended'), all, builds: new Map()
  }))
  assert.equal(tiles.length, 7500)
  app.dispose()
}
try {
  setup()
  console.log({ node: process.version, system: release(), cpu: cpus()[0].model, bytes: statSync(filename).size, count })
  for (let i = 0; i < 8; i++) {
    global.gc?.()
    cycle()
  }
  for (const [phase, [first, ...values]] of Object.entries(timings)) {
    const sorted = values.toSorted((a, b) => a - b)
    console.log(JSON.stringify({ phase, first, median: sorted[3], maximum: sorted.at(-1), values }))
  }
} finally {
  if (existsSync(filename)) unlinkSync(filename)
  rmdirSync(directory)
}
