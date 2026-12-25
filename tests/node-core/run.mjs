// Der Lauf `kern` (agenten-zugriff/37, E15): Der unveränderte Build des Hauptprozesses startet `minimap autopilot` unter
// reinem Node, ohne Fenster und ohne Electron, wird bereit, beobachtet ein leeres Projekt und baut geordnet ab. Er
// scheitert, wenn der Kern dabei ein Glied von `electron` berührt, das die Liste in electron-stub.mjs nicht kennt. So
// bleibt der Weg zu einem Kern unter Node offen. Nur Linux und macOS: Windows kennt kein SIGINT an ein Kind.
//
//   npm run build && npm run test:kern
import { existsSync } from 'node:fs'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { autopilotProject } from '../autopilot-cli/environment.mjs'
import { runNodeCore } from './start.mjs'

const entry = resolve('out/main/index.js')
if (!existsSync(entry)) {
  console.error('out/main/index.js fehlt: erst npm run build.')
  process.exit(2)
}

// Aufgelöst: Der Kern fragt das Vertrauen unter dem echten Pfad, `tmpdir()` ist unter macOS ein Verweis.
const home = await realpath(await mkdtemp(join(tmpdir(), 'minimap-kern-unter-node-')))
try {
  const { root, env } = await autopilotProject(home)
  const started = performance.now()
  const { readyMs, touched, problems } = await runNodeCore({
    entry,
    args: ['autopilot', root, '--json'],
    env,
    folder: home,
    holdMs: 5_000,
    timeoutMs: 60_000,
    onLine: (line) => console.log(line)
  })
  console.log(`Bereit nach ${readyMs ?? '–'} ms, Lauf ${Math.round(performance.now() - started)} ms`)
  console.log(`Von electron berührt: ${touched.map(({ path }) => path).join(', ') || 'nichts'}`)
  for (const problem of problems) console.error(problem)
  if (problems.length > 0) process.exitCode = 1
} finally {
  await rm(home, { recursive: true, force: true })
}
