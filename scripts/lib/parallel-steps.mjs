// Schritte nebeneinander (infrastructure/24): `npm run typecheck` und `npm run check:fast` starten ihre Teile zugleich statt
// nacheinander. Die vier Typprüfungen sind voneinander unabhängig; nacheinander kosteten sie die Summe (gemessen 185
// bis 300 s unter Last), nebeneinander etwa die längste (vue-tsc). Die Ausgabe eines Schritts erscheint am Stück, wenn
// er fertig ist; scheitert einer, scheitert der Lauf.
import { join } from 'node:path'
import { runChild } from './run-child.mjs'

// Inkrementell: Der Stand jeder Prüfung liegt in .tsbuildinfo/ im Arbeitsordner (je Worktree, nicht in node_modules,
// das Worktrees oft teilen; `*.tsbuildinfo` steht in .gitignore). Gemessen unter Last: vue-tsc 102 s beim ersten Lauf,
// 29 s danach, 47 s nach einer Änderung in einer Datei; tsc für den Hauptprozess 63 s, danach 18 s. TypeScript prüft
// jede Datei gegen ihren Stand, ein fremder oder alter Stand kostet nur Zeit. In der CI fehlt der Ordner: Dann prüft
// jeder Lauf alles.
const check = (name, project, incremental) => [
  '--noEmit',
  ...(incremental ? ['--incremental', '--tsBuildInfoFile', `.tsbuildinfo/${name}.tsbuildinfo`] : []),
  '-p',
  project
]

/**
 * Die drei Typprüfungen der Projekte, die `src/` lesen, mit dem Node-Programm `node` und den Programmen aus
 * `root/node_modules`. Ohne `incremental` ohne Stand in .tsbuildinfo/ (die Probe „Entfernen“, erweiterungen/22).
 */
export function projectChecks(node, root, { incremental }) {
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  const vueTsc = join(root, 'node_modules', 'vue-tsc', 'bin', 'vue-tsc.js')
  return [
    {
      name: 'Typen: Hauptprozess und Skripte der Tests',
      project: 'tsconfig.node.json',
      file: node,
      args: [tsc, ...check('node', 'tsconfig.node.json', incremental)]
    },
    {
      name: 'Typen: E2E',
      project: 'tests/e2e/tsconfig.e2e.json',
      file: node,
      args: [tsc, ...check('e2e', 'tests/e2e/tsconfig.e2e.json', incremental)]
    },
    // vue-tsc erschöpfte unter macOS den Standard-Heap von Node 24; mit den Interaktionsseiten und den Kern-Erweiterungen
    // aus erweiterungen/36 braucht es gut 4,5 GB (gemessen mit `--extendedDiagnostics`), darum 6 GB.
    {
      name: 'Typen: Oberfläche (vue-tsc)',
      project: 'tsconfig.web.json',
      file: node,
      args: ['--max-old-space-size=6144', vueTsc, ...check('web', 'tsconfig.web.json', incremental)]
    }
  ]
}

/** Die vier Typprüfungen mit dem Node-Programm `node` im Wurzelordner `root`. */
export function typecheckSteps(node, root) {
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  return [
    ...projectChecks(node, root, { incremental: true }).map(({ name, file, args }) => ({ name, file, args })),
    { name: 'Typen: scripts/', file: node, args: [tsc, ...check('scripts', 'tsconfig.scripts.json', true)] }
  ]
}

/**
 * `check:fast`: Typprüfung, oxlint und die betroffenen Tests der Projekte node, node-io, dom, renderer-node, ssr und
 * clickdummy (`changed`: Argumente).
 */
export function checkFastSteps(node, root, changed) {
  const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs')
  const oxlint = join(root, 'node_modules', 'oxlint', 'bin', 'oxlint')
  return [
    ...typecheckSteps(node, root),
    { name: 'oxlint', file: node, args: [oxlint] },
    {
      name: 'Vitest (betroffene Tests)',
      file: node,
      args: [
        vitest,
        'run',
        '--passWithNoTests',
        ...changed,
        '--project',
        'node',
        '--project',
        'node-io',
        '--project',
        'dom',
        '--project',
        'renderer-node',
        '--project',
        'ssr',
        '--project',
        'clickdummy'
      ]
    }
  ]
}

const seconds = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`

/**
 * Startet alle `steps` zugleich mit `run` (liefert `{ code, out }`) und schreibt je Schritt eine Kopfzeile samt Ausgabe
 * über `log`, sobald er fertig ist. `code` null heißt: nicht gestartet oder abgebrochen.
 */
export async function runSteps(steps, run, { log, now }) {
  const failed = []
  await Promise.all(
    steps.map(async (step) => {
      const start = now()
      const { code, out } = await run(step)
      const ok = code === 0
      if (!ok) failed.push(step.name)
      const verdict = ok ? 'bestanden' : `FEHLGESCHLAGEN (Exit-Code ${code ?? 'keiner'})`
      log(`── ${step.name}: ${verdict} (${seconds(now() - start)})\n${out}`)
    })
  )
  const order = steps.map(({ name }) => name)
  return { ok: failed.length === 0, failed: failed.sort((a, b) => order.indexOf(a) - order.indexOf(b)) }
}

/**
 * `npm run check` (infrastructure/27) in Phasen; jede Phase hat Bahnen, die nebeneinander laufen, jede Bahn Schritte, die
 * nacheinander laufen. Erst Abhängigkeiten und Format (schnell, scheitern früh), dann die Tests mit Coverage neben
 * Typprüfung, Lint, Build und Budget: Nacheinander kosteten diese rund 400 s, die Tests allein dauern länger. Zuletzt
 * fallow, das die Coverage der Tests liest. Jeder Schritt ist ein Skript aus package.json, gestartet mit `npm`
 * (`npmCli`: `npm_execpath`), damit die Befehle nur dort stehen.
 */
export function checkPhases(node, npmCli) {
  const npm = (...args) => ({ name: `npm ${args.join(' ')}`, file: node, args: [npmCli, ...args] })
  return [
    [[npm('ls', '--depth=0'), npm('run', 'format:check')]],
    [[npm('test')], [npm('run', 'typecheck'), npm('run', 'lint'), npm('run', 'build'), npm('run', 'budget')]],
    [[npm('run', 'quality')]]
  ]
}

/** Die Schritte einer Bahn nacheinander mit `run`, bis einer scheitert; ihre Ausgaben mit Kopfzeile und Dauer. */
export async function runLane(lane, run, now) {
  let out = ''
  for (const step of lane) {
    const start = now()
    const result = await run(step)
    out += `─ ${step.name} (${seconds(now() - start)})\n${result.out}`
    if (result.code !== 0) return { code: result.code, out }
  }
  return { code: 0, out }
}

/** Die Phasen nacheinander, ihre Bahnen nebeneinander (`runSteps`); scheitert eine Phase, startet keine weitere. */
export async function runPhases(phases, run, io) {
  for (const lanes of phases) {
    const steps = lanes.map((lane) => ({ name: lane.map(({ name }) => name).join(' → '), lane }))
    const outcome = await runSteps(steps, (step) => runLane(step.lane, run, io.now), io)
    if (!outcome.ok) return outcome
  }
  return { ok: true, failed: [] }
}

/** Ausgabe ins Terminal, Zeit aus `performance`. */
const terminalIo = { log: (text) => process.stdout.write(text), now: () => performance.now() }

/** Startet einen Schritt als Kindprozess im Ordner `root`. */
const childIn = (root) => (step) => runChild(step.file, step.args, { cwd: root })

/** Für `check`: die Phasen im Ordner `root`, Ausgabe ins Terminal; der Exit-Code des Ganzen. */
export async function runPhasesInTerminal(phases, root) {
  const { ok } = await runPhases(phases, childIn(root), terminalIo)
  return ok ? 0 : 1
}

/** Für die Skripte: die Schritte im Ordner `root` starten, ihre Ausgabe ins Terminal; der Exit-Code des Ganzen. */
export async function runStepsInTerminal(steps, root) {
  const { ok } = await runSteps(steps, childIn(root), terminalIo)
  return ok ? 0 : 1
}
