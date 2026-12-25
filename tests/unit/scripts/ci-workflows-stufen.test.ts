// Welche Jobs auf welcher Stufe laufen (testarchitektur/100, 104, 105): reine Doku, bereiter Pull Request, Push auf main,
// Nachtlauf, Wochenlauf und Release. Rechnet die Bedingungen der Jobs aus, statt ihren Text zu vergleichen.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { condition, jobsOf, needsOf, raw, runList } from './ci-workflows.testutil'

type Scope = { code: boolean; abhaengigkeiten: boolean; probe: boolean; plattform: boolean }
type Run = { event: string; draft?: boolean; teil?: string; label?: boolean; scope?: Partial<Scope> }

const EVERYTHING: Scope = { code: true, abhaengigkeiten: true, probe: true, plattform: true }

/**
 * Welche Jobs von checks.yml ein Auslöser startet, wenn alles grün ist. Wie GitHub: Eine Bedingung ohne `cancelled()` gilt
 * nur, wenn kein Job davor übersprungen ist, auch nicht mittelbar.
 */
function started({ event, draft = false, teil = '', scope = {} }: Run): string[] {
  const jobs = jobsOf('checks.yml')
  const outputs = Object.fromEntries(
    Object.entries({ ...EVERYTHING, ...scope }).map(([key, value]) => [key, String(value)])
  )
  const github = { event_name: event, event: event === 'pull_request' ? { pull_request: { draft } } : {} }
  const done = new Map<string, boolean>()
  const above = (job: string): string[] => needsOf(jobs[job]?.needs).flatMap((need) => [need, ...above(need)])
  const runsNow = (job: string): boolean => {
    const known = done.get(job)
    if (known !== undefined) return known
    const parents = above(job)
    const allRan = parents.every(runsNow)
    const text = condition(jobs, job).replace(/^\$\{\{|\}\}$/g, '')
    const needs = Object.fromEntries(
      parents.map((need) => [need, { result: runsNow(need) ? 'success' : 'skipped', outputs }])
    )
    const js = text
      .replaceAll(/needs\.([\w-]+)/g, (_, need: string) => `needs['${need}']`)
      .replaceAll('github.event.pull_request.draft', '(github.event.pull_request?.draft ?? false)')
    const value = js.trim()
      ? Boolean(
          new Function('needs', 'github', 'inputs', 'cancelled', `return (${js})`)(needs, github, { teil }, () => false)
        )
      : true
    const result = value && (/cancelled\(\)/.test(text) || allRan)
    done.set(job, result)
    return result
  }
  return Object.keys(jobs).filter(runsNow).sort()
}

const LINUX = ['build', 'coverage', 'eslint', 'gruen', 'schnellpruefung', 'umfang', 'unit']
const only = (...jobs: string[]) => jobs.sort()
const none = { abhaengigkeiten: false, probe: false, plattform: false }

describe('checks.yml je Stufe', () => {
  it.each([true, false])('reine Doku (Entwurf: %s): nur Umfang, der sie prüft, und das Tor', (draft) => {
    expect(started({ event: 'pull_request', draft, scope: { ...none, code: false } })).toEqual(['gruen', 'umfang'])
  })

  it('Entwurf: erstes Tor, Build, betroffene Unit-Tests und E2E, auch bei passenden Pfaden kein Windows und macOS', () => {
    const jobs = only('build', 'e2e', 'gruen', 'schnellpruefung', 'umfang', 'unit-entwurf')
    expect(started({ event: 'pull_request', draft: true, scope: none })).toEqual(jobs)
    expect(started({ event: 'pull_request', draft: true })).toEqual(jobs)
  })

  it('bereit ohne passende Pfade: alles unter Linux, kein Windows, kein macOS, keine Probe', () => {
    expect(started({ event: 'pull_request', scope: none })).toEqual(only(...LINUX, 'e2e'))
  })

  it('bereit mit passenden Pfaden: dazu Plattform, Node 26 oder die Probe', () => {
    const ready = (scope: Partial<Scope>) => started({ event: 'pull_request', scope: { ...none, ...scope } })
    expect(ready({ plattform: true })).toEqual(only(...LINUX, 'e2e', 'plattform'))
    expect(ready({ abhaengigkeiten: true })).toEqual(only(...LINUX, 'e2e', 'node26'))
    expect(ready({ probe: true })).toEqual(only(...LINUX, 'e2e', 'probe-liste', 'probe-entfernen'))
  })

  it('Push auf main: Linux ohne E2E, Probe, Node 26 und Plattform', () => {
    expect(started({ event: 'push' })).toEqual(LINUX)
  })

  it('Teil nacht, geplant oder mit Label: Plattform, Probe und Node 26, ohne Schnellprüfung und Tor', () => {
    const night = only('node26', 'plattform', 'probe-entfernen', 'probe-liste', 'umfang')
    expect(started({ event: 'schedule', teil: 'nacht' })).toEqual(night)
    expect(started({ event: 'pull_request', teil: 'nacht', scope: none })).toEqual(['plattform', 'umfang'])
  })

  it('Teile vor einem Release und wöchentlich: Linux vollständig, Windows und macOS mit allen Unit-Tests', () => {
    expect(started({ event: 'workflow_dispatch', teil: 'linux' })).toEqual(
      only(...LINUX, 'node26', 'probe-entfernen', 'probe-liste')
    )
    for (const event of ['workflow_dispatch', 'schedule']) {
      expect(started({ event, teil: 'windows' })).toEqual(['plattform', 'plattform-tests', 'umfang'])
      expect(started({ event, teil: 'macos' })).toEqual(['plattform', 'umfang'])
    }
  })
})

describe('Suite Doku (testarchitektur/100)', () => {
  it('prüft in „Umfang“ Format und alle Tests, die Doku lesen, nur bei reiner Doku', () => {
    const steps = jobsOf('checks.yml')['umfang']?.steps.slice(2) ?? []
    expect(steps.map(({ run, uses }) => run ?? uses)).toEqual([
      './.github/actions/setup',
      'npm run format:check',
      'node scripts/quality/doku.mjs'
    ])
    for (const step of steps) expect(step.if).toBe("steps.umfang.outputs.code == 'false'")
    // Ohne zusätzliches Recht: pakete.yml ruft checks.yml nur mit `contents: read` auf.
    expect(jobsOf('checks.yml')['umfang']?.permissions).toBeUndefined()
  })
})

describe('Plattform-Jobs (testarchitektur/72, testarchitektur/103, testarchitektur/104)', () => {
  const checks = jobsOf('checks.yml')

  it('fährt die Plattform-Suite, PTY und Paket; alle Unit-Tests unter macOS nur im Teil macos', () => {
    expect(checks['plattform']?.['runs-on']).toBe("${{ matrix.platform == 'macos' && 'macos-15' || 'windows-2025' }}")
    expect(checks['plattform']?.steps.flatMap(({ run, if: when }) => (run ? [[run, when]] : []))).toEqual([
      ['npm run native:job-object', "matrix.platform == 'windows'"],
      ['npx vitest run --project platform', "inputs.teil != 'windows' && inputs.teil != 'macos'"],
      ['npx vitest run', "inputs.teil == 'macos'"],
      ['npm run test:pty', undefined],
      ['npm run build:${{ env.PACKAGE }}', undefined],
      ['node scripts/package/smoke-${{ env.PACKAGE }}-package.mjs', undefined]
    ])
  })

  it('teilt alle Unit-Tests unter Windows in zwei Jobs ohne Coverage', () => {
    expect(checks['plattform-tests']?.['runs-on']).toBe('windows-2025')
    expect(checks['plattform-tests']?.strategy).toEqual({ 'fail-fast': false, matrix: { teil: [1, 2] } })
    expect(runList(checks, 'plattform-tests')).toEqual(['npx vitest run --shard=${{ matrix.teil }}/2'])
    expect(checks['plattform-tests']?.steps.at(-1)?.env).toEqual({ MINIMAP_SERIAL_IO: '1' })
  })

  it('startet außer ihnen keinen eigenen Job unter Windows oder macOS', () => {
    const others = Object.entries(checks).filter(([job, { uses }]) => !uses && !job.startsWith('plattform'))
    for (const [job, { 'runs-on': runner }] of others) expect(String(runner), job).toMatch(/^ubuntu-/)
  })
})

describe('Nachtlauf und Wochenlauf (testarchitektur/105)', () => {
  const crons = (name: string) =>
    v
      .parse(
        v.object({ on: v.object({ schedule: v.optional(v.array(v.object({ cron: v.string() })), []) }) }),
        raw(name)
      )
      .on.schedule.map(({ cron }) => cron)

  it('plant einen Lauf je Nacht und einen je Woche', () => {
    expect(crons('checks.yml')).toEqual([])
    expect(crons('electron-e2e.yml')).toEqual([expect.stringMatching(/^\d+ \d+ \* \* \*$/)])
    expect(crons('flakes.yml')).toEqual([expect.stringMatching(/^\d+ \d+ \* \* \d$/)])
  })

  it('beginnt mit der Frage nach dem neuen Stand; alles andere hängt daran', () => {
    const night = jobsOf('electron-e2e.yml')
    expect(runList(night, 'stand').join('\n')).toContain('node scripts/nachtlauf/noetig.mjs')
    expect(night['schnellpruefung']).toMatchObject({ needs: 'stand', if: "needs.stand.outputs.neu == 'true'" })
    for (const job of ['linux', 'windows', 'macos', 'browser', 'pruefungen', 'mutation'])
      expect(needsOf(night[job]?.needs), job).toEqual(['schnellpruefung'])
    for (const job of Object.keys(night)) expect(condition(night, job), job).not.toMatch(/always|cancelled/)
  })

  it('fährt die Mutationstests nur nachts oder von Hand und hebt ihren Stand auch nach einem roten Lauf auf (testarchitektur/106)', () => {
    const night = jobsOf('electron-e2e.yml')
    expect(condition(night, 'mutation')).toBe(
      "github.event_name == 'schedule' || (github.event_name == 'workflow_dispatch' && inputs.mutation != '0')"
    )
    expect(runList(night, 'mutation')).toEqual(['node scripts/nachtlauf/mutation.mjs --minuten="$MINUTEN"'])
    const [restore, save] = (night['mutation']?.steps ?? []).filter(({ uses }) => uses?.startsWith('actions/cache/'))
    expect(restore?.with).toMatchObject({ path: save?.with?.['path'], 'restore-keys': 'mutation-' })
    expect(save).toMatchObject({ if: 'always()', with: { key: restore?.with?.['key'] } })
  })

  it('ruft Plattform, Probe und Node 26 nachts und mit allen Systemen, die vollen Unit-Tests wöchentlich', () => {
    const night = jobsOf('electron-e2e.yml')
    expect(night['pruefungen']).toMatchObject({ uses: './.github/workflows/checks.yml', with: { teil: 'nacht' } })
    expect(condition(night, 'pruefungen')).toBe(condition(night, 'windows'))
    const week = jobsOf('flakes.yml')
    expect(week['unit-windows']).toMatchObject({ uses: './.github/workflows/checks.yml', with: { teil: 'windows' } })
    expect(week['unit-macos']).toMatchObject({ uses: './.github/workflows/checks.yml', with: { teil: 'macos' } })
  })
})
