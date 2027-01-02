/** Führt die Projektwerkzeuge nur im aktuellen Checkout aus. Fehlende Ergebnisse bleiben offen. */
import { spawnSync } from 'node:child_process'
import { readFileSync, existsSync, mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { reportFailed } from './facts.mjs'
import { testsOf } from '../lib/e2e-timings.mjs'

const output = process.argv[2] ?? 'Inspector'
const temp = mkdtempSync(join(tmpdir(), 'inspector-measure-'))
function run(tool, args, file = '') {
  console.log(tool, ...args)
  const proc = spawnSync(process.execPath, ['node_modules/' + tool, ...args], {
    encoding: 'utf8',
    timeout: 240000,
    maxBuffer: 64000000
  })
  try {
    const result = JSON.parse(file ? readFileSync(file, 'utf8') : proc.stdout)
    if (reportFailed(result, proc)) throw new Error()
    return result
  } catch {
    console.warn('Keine verwertbaren Daten:', tool, proc.status, proc.stderr?.slice(-350))
    return null
  }
}
try {
  const stamp = new Date().toISOString()
  const head = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim()
  const architecture = []
  for (const [name, ...args] of [
    ['Schichtgrenzen', '--boundaries'],
    ['Hauptprozess', '--boundaries', '--config', '.fallowrc.main.jsonc'],
    ['Importzyklen', '--cycles']
  ]) {
    const r = run('fallow/bin/fallow', ['architecture', ...args, '--format', 'json'])
    architecture.push({
      name,
      version: r?.version,
      count: r?.total_issues ?? null,
      issues: r
        ? Object.entries(r).flatMap(([key, value]) =>
            Array.isArray(value) ? value.map((item) => ({ key, item })) : []
          )
        : []
    })
  }
  const web = run('@playwright/test/cli.js', [
    'test',
    '-c',
    'tests/web/playwright.config.mjs',
    '--list',
    '--reporter=json',
    '--project=chromium'
  ])
  const listing = join(temp, 'list.json')
  const vitest = run('vitest/vitest.mjs', ['list', '--filesOnly', '--json=' + listing], listing)
  const report = join(temp, 'results.json')
  const targets = ['tests/lint/grenzen.test.ts', 'tests/unit/shared/whiteboard', 'tests/unit/shared/canvas'].filter(
    (p) => existsSync(p)
  )
  const result = targets.length
    ? run(
        'vitest/vitest.mjs',
        ['run', ...targets, '--maxWorkers=2', '--reporter=json', '--outputFile=' + report],
        report
      )
    : null
  const sample = result
    ? {
        targets,
        passed: result.numPassedTests,
        failed: result.numFailedTests,
        pending: result.numPendingTests,
        total: result.numTotalTests,
        success: result.success,
        files: result.testResults.map((r) => ({
          name: r.name.replace(process.cwd(), '').replaceAll('\\', '/').replace(/^\//, ''),
          status: r.status
        }))
      }
    : null
  const evidence = {
    stamp,
    head,
    architecture,
    web: web ? testsOf(web).length : null,
    vitest: Array.isArray(vitest) ? vitest.length : null,
    sample
  }
  mkdirSync(output, { recursive: true })
  writeFileSync(join(output, 'Messung.json'), JSON.stringify(evidence, null, 2))
  console.log(evidence)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
