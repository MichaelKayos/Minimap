// Typbasierte Regeln (quality/28, infrastructure/24): ein vergessenes Promise, ein Promise, wo ein Rückruf ohne
// Ergebnis erwartet wird, und ein `switch`, dem ein Fall der Vereinigung fehlt, lassen `npm run lint` scheitern. Sie
// prüft oxlint mit oxlint-tsgolint (`options.typeAware` in `.oxlintrc.json`), nicht mehr ESLint (dort kostete die Typinformation Minuten). Die
// Proben liegen in einem Ordner, den ein tsconfig kennt, und sind sonst von oxlint und ESLint ausgenommen.
import { execFile } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const proben = 'tests/lint/typbasiert-proben'
// Die Konfiguration des Repos ohne die Ausnahme der Proben: `--no-ignore` hebt `ignorePatterns` nicht auf. Sie liegt
// neben dem Original, damit die Muster in `overrides` gleich aufgelöst werden.
const config = `.oxlintrc.typbasiert-${process.pid}.json`
let report: string
beforeAll(async () => {
  const repo = JSON.parse(readFileSync('.oxlintrc.json', 'utf8')) as { ignorePatterns: string[] }
  repo.ignorePatterns = repo.ignorePatterns.filter((pattern) => !pattern.startsWith(proben))
  writeFileSync(config, JSON.stringify(repo))
  // Ein Lauf prüft alle drei Dateien mit derselben Konfiguration. Die lokale
  // tsconfig begrenzt das Typprogramm auf die Proben und die Node-Typen.
  const paths = ['befunde.ts', 'sauber.ts', 'Komponente.vue'].map((file) => `${proben}/${file}`)
  const args = ['node_modules/oxlint/bin/oxlint', '-c', config, '--format=unix', ...paths]
  report = await promisify(execFile)(process.execPath, args).then(
    (done) => done.stdout,
    (failed: { code?: number; stdout?: string }) => {
      if (failed.code !== 1 || !failed.stdout) throw failed
      return failed.stdout
    }
  )
}, 60_000)
afterAll(() => rmSync(config, { force: true }))

/** Die Befunde der drei Regeln als `Datei:Zeile Regel`; oxlint liest die Konfiguration des Repos. */
function findings(file: string): string[] {
  const output = report
    .split(/\r?\n/)
    .filter((line) => line.includes(file + ':'))
    .join('\n')
  return [...output.matchAll(/^.*?:(\d+):\d+: .*\[\w+\/typescript\((\S+)\)\]$/gm)].map(
    ([, line, rule]) => `${line} ${rule}`
  )
}

describe('Typbasierte Regeln mit oxlint (quality/28)', { timeout: 60_000 }, () => {
  it('meldet ein vergessenes Promise, ein Promise als Rückruf und ein switch ohne alle Fälle', () => {
    expect(findings('befunde.ts')).toEqual([
      '2 no-floating-promises',
      '3 no-misused-promises',
      '5 switch-exhaustiveness-check'
    ])
  })

  it('lässt await, void, catch und ein switch mit allen Fällen durch', () => {
    expect(findings('sauber.ts')).toEqual([])
  })

  // oxlint prüft .vue nicht mit Typen (oxc-project/oxc#30135). Meldet es hier etwas, kann die Lücke zu: Erwartung
  // umdrehen und Doku nachziehen.
  it('prüft .vue-Dateien noch nicht mit Typen', () => {
    expect(findings('Komponente.vue')).toEqual([])
  })
})
