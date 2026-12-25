// Schritte nebeneinander (infrastructure/24): Typprüfung und check:fast starten ihre Teile zugleich, melden jeden Teil, wenn er
// fertig ist, und scheitern, wenn einer scheitert.
import { describe, expect, it } from 'vitest'
import {
  checkFastLanes,
  checkPhases,
  runLane,
  runLanes,
  runPhases,
  runSteps,
  skippedLines,
  typecheckSteps
} from '../../../scripts/lib/parallel-steps.mjs'

type Result = { code: number | null; out: string }
const later = (ms: number, result: Result) => new Promise<Result>((done) => setTimeout(() => done(result), ms))

describe('runSteps', () => {
  it('startet alle Schritte, bevor einer fertig ist, und meldet sie in der Reihenfolge ihres Endes', async () => {
    const started: string[] = []
    const log: string[] = []
    let clock = 0
    const outcome = await runSteps(
      [
        { name: 'lang', file: 'node', args: ['a'] },
        { name: 'kurz', file: 'node', args: ['b'] }
      ],
      (step) => {
        started.push(step.name)
        return step.name === 'lang' ? later(20, { code: 0, out: 'A\n' }) : later(1, { code: 0, out: '' })
      },
      { log: (text) => log.push(text), now: () => (clock += 1000) }
    )
    expect(started).toEqual(['lang', 'kurz'])
    expect(outcome).toEqual({ ok: true, failed: [] })
    expect(log.map((line) => line.split('\n')[0])).toEqual([
      expect.stringMatching(/^── kurz: bestanden \(\d+,\d s\)$/),
      expect.stringMatching(/^── lang: bestanden \(\d+,\d s\)$/)
    ])
    expect(log[1]).toContain('A')
  })

  it('scheitert, wenn ein Schritt scheitert oder nicht startet, und nennt ihn', async () => {
    const outcome = await runSteps(
      [
        { name: 'gut', file: 'node', args: [] },
        { name: 'rot', file: 'node', args: [] },
        { name: 'weg', file: 'node', args: [] }
      ],
      (step) =>
        Promise.resolve(
          step.name === 'gut' ? { code: 0, out: '' } : { code: step.name === 'rot' ? 2 : null, out: 'Fehler\n' }
        ),
      { log: () => {}, now: () => 0 }
    )
    expect(outcome).toEqual({ ok: false, failed: ['rot', 'weg'] })
  })
})

describe('typecheckSteps', () => {
  it('prüft die vier tsconfigs inkrementell mit eigenem Stand je Prüfung, vue-tsc mit 6 GiB', () => {
    const steps = typecheckSteps('node', '/r')
    expect(steps.map(({ args }) => args.slice(-1)[0])).toEqual([
      'tsconfig.node.json',
      'tests/e2e/tsconfig.e2e.json',
      'tsconfig.web.json',
      'tsconfig.scripts.json'
    ])
    expect(steps.every(({ file, args }) => file === 'node' && args.includes('--noEmit'))).toBe(true)
    expect(steps[2]?.args.slice(0, 2)).toEqual(['--max-old-space-size=6144', expect.stringContaining('vue-tsc')])
    const states = steps.map(({ args }) => args[args.indexOf('--tsBuildInfoFile') + 1])
    expect(states).toEqual([
      '.tsbuildinfo/node.tsbuildinfo',
      '.tsbuildinfo/e2e.tsbuildinfo',
      '.tsbuildinfo/web.tsbuildinfo',
      '.tsbuildinfo/scripts.tsbuildinfo'
    ])
    expect(steps.every(({ args }) => args.includes('--incremental'))).toBe(true)
  })
})

describe('checkFastLanes', () => {
  it('nimmt Typprüfung, oxlint und die betroffenen Tests der Projekte node, node-io, dom, renderer-node, ssr und clickdummy', () => {
    const steps = checkFastLanes('node', '/r', ['--changed', 'main']).flat(2)
    expect(steps.map(({ name }) => name)).toEqual([
      ...typecheckSteps('node', '/r').map(({ name }) => name),
      'oxlint',
      'Vitest (betroffene Tests)'
    ])
    expect(steps.at(-1)?.args.slice(1)).toEqual([
      'run',
      '--passWithNoTests',
      '--changed',
      'main',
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
    ])
  })

  it('lässt die Typprüfung aus, wenn kein Code geändert ist, und startet die Tests, die geänderte Doku lesen', () => {
    const lanes = checkFastLanes('node', '/r', ['--changed'], { code: false, readers: ['tests/unit/a.test.ts'] })
    const steps = lanes.flat(2)
    // Zwei Bahnen: Die beiden Vitest-Läufe folgen aufeinander.
    expect(lanes).toHaveLength(2)
    expect(steps.map(({ name }) => name)).toEqual([
      'oxlint',
      'Vitest (betroffene Tests)',
      'Vitest (Tests, die geänderte Doku lesen)'
    ])
    expect(steps.at(-1)?.args.slice(1, 4)).toEqual(['run', '--passWithNoTests', 'tests/unit/a.test.ts'])
  })

  it('fährt auf einem kleinen Rechner alles nacheinander, ohne vue-tsc, und nennt es übersprungen (testarchitektur/101)', () => {
    const lanes = checkFastLanes('node', '/r', ['--changed'], { small: true })
    expect(lanes).toHaveLength(1)
    expect(lanes.flat(2).map(({ name }) => name)).toEqual([
      'Typen: Hauptprozess und Skripte der Tests',
      'Typen: E2E',
      'Typen: scripts/',
      'oxlint',
      'Vitest (betroffene Tests)'
    ])
    expect(skippedLines(['Typen: Oberfläche (vue-tsc)'])).toBe(
      'Typen: Oberfläche (vue-tsc): übersprungen, prüft die CI\n'
    )
  })
})

describe('checkPhases', () => {
  it('prüft erst Abhängigkeiten und Format, dann Tests neben Typen, Lint, Build und Budget, zuletzt fallow', () => {
    const phases = checkPhases('node', '/npm-cli.js')
    expect(phases.map((lanes) => lanes.map((lane) => lane.map(({ name }) => name)))).toEqual([
      [['npm ls --depth=0', 'npm run format:check']],
      [['npm test'], ['npm run typecheck', 'npm run lint', 'npm run build', 'npm run budget']],
      [['npm run quality']]
    ])
    expect(phases.flat(2).every(({ file, args }) => file === 'node' && args[0] === '/npm-cli.js')).toBe(true)
  })
})

describe('runLane, runPhases und runLanes', () => {
  const step = (name: string) => ({ name, file: 'node', args: [] })
  const codes: Record<string, number> = { rot: 1 }
  const run = (ran: string[]) => async (s: { name: string }) => {
    ran.push(s.name)
    return { code: codes[s.name] ?? 0, out: `${s.name}\n` }
  }

  it('hält eine Bahn beim ersten roten Schritt an und gibt dessen Code und alle Ausgaben bis dahin zurück', async () => {
    const ran: string[] = []
    const result = await runLane([step('a'), step('rot'), step('b')], run(ran), () => 0)
    expect(ran).toEqual(['a', 'rot'])
    expect(result.code).toBe(1)
    expect(result.out).toMatch(/^─ a \(0,0 s\)\na\n─ rot \(0,0 s\)\nrot\n$/)
  })

  it('startet nach einer roten Phase keine weitere und nennt die rote Bahn', async () => {
    const ran: string[] = []
    const outcome = await runPhases([[[step('a')], [step('rot'), step('b')]], [[step('c')]]], run(ran), {
      log: () => {},
      now: () => 0
    })
    expect(outcome).toEqual({ ok: false, failed: ['rot → b'] })
    expect(ran).not.toContain('c')
  })

  it('läuft alle Phasen durch, wenn alles grün ist', async () => {
    const ran: string[] = []
    const outcome = await runPhases([[[step('a')], [step('b')]], [[step('c')]]], run(ran), {
      log: () => {},
      now: () => 0
    })
    expect(outcome).toEqual({ ok: true, failed: [] })
    expect(ran.sort()).toEqual(['a', 'b', 'c'])
  })

  it('fährt mit runLanes jedes Glied trotz eines roten davor, aber nicht den Rest des roten Glieds', async () => {
    const ran: string[] = []
    const outcome = await runLanes(
      [
        [[step('rot'), step('b')], [step('c')]],
        [[step('d')], [step('rot')]]
      ],
      run(ran),
      {
        log: () => {},
        now: () => 0
      }
    )
    expect(outcome).toEqual({ ok: false, failed: ['rot → b', 'rot'] })
    expect(ran.sort()).toEqual(['c', 'd', 'rot', 'rot'])
  })
})
