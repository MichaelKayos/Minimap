// Der nächtliche Flake-Lauf (.github/workflows/flakes.yml, testing/62): Zeitplan, Eingabe, ein System nach dem
// anderen, und die Auswertung läuft auch nach roten Durchgängen.
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import * as v from 'valibot'
import { expect, it } from 'vitest'

const step = v.object({
  name: v.optional(v.string()),
  if: v.optional(v.string()),
  'timeout-minutes': v.optional(v.union([v.string(), v.number()])),
  run: v.optional(v.string()),
  uses: v.optional(v.string())
})
const workflow = v.object({
  on: v.object({
    schedule: v.array(v.object({ cron: v.string() })),
    workflow_dispatch: v.object({ inputs: v.object({ wiederholungen: v.object({ default: v.string() }) }) })
  }),
  jobs: v.object({
    plan: v.object({ steps: v.array(step) }),
    flakes: v.object({
      strategy: v.object({
        'max-parallel': v.number(),
        matrix: v.object({ include: v.array(v.record(v.string(), v.string())) })
      }),
      'timeout-minutes': v.string(),
      steps: v.array(step)
    })
  })
})

const file = new URL('../../../.github/workflows/flakes.yml', import.meta.url)
const { on, jobs } = v.parse(workflow, parse(readFileSync(file, 'utf8')))
const named = (name: string) => jobs.flakes.steps.find((one) => one.name === name)

it('läuft wöchentlich und von Hand mit fünf Durchgängen als Vorgabe (testarchitektur/105)', () => {
  expect(on.schedule.map(({ cron }) => cron)).toEqual([expect.stringMatching(/^\d+ \d+ \* \* [0-6]$/)])
  expect(on.workflow_dispatch.inputs.wiederholungen.default).toBe('5')
  expect(jobs.plan.steps[0]?.run).toContain('^([1-9]|10)$')
})

it('fährt Linux, Windows und macOS nacheinander, mit der Frist aus dem Plan', () => {
  expect(jobs.flakes.strategy['max-parallel']).toBe(1)
  expect(jobs.flakes.strategy.matrix.include.map(({ platform }) => platform)).toEqual(['linux', 'windows', 'macos'])
  expect(jobs.flakes['timeout-minutes']).toBe('${{ fromJSON(needs.plan.outputs.minuten) }}')
})

it('wiederholt Fake-Stufe und test:web, ohne beim ersten roten Durchgang aufzuhören', () => {
  const loop = named('Wiederhole Fake-Stufe und test:web')?.run ?? ''
  expect(loop).toContain('node tests/e2e/run.mjs --stage=fake || ')
  expect(loop).toContain('fake-result.json')
  // Die Eingriffe des Gerüsts liest „Nachtlauf melden“ (testarchitektur/96).
  expect(loop).toContain('"$MINIMAP_E2E_ARTIFACTS/fake-verdict.json" "$temp/flakes/fake-$i-eingriffe.json"')
  expect(loop).toMatch(/--reporter=list,json \$WEB \\\s+\|\| /)
})

it('baut vor den Durchgängen den Piloten der Clickdummy-Werkbank, den test:web über file:/// öffnet', () => {
  const steps = jobs.flakes.steps.map(({ name, run }) => name ?? run)
  expect(steps.indexOf('npm run clickdummy:build -- hotkeys-anzeigen/uebersicht --app')).toBeGreaterThan(-1)
  expect(steps.indexOf('npm run clickdummy:build -- hotkeys-anzeigen/uebersicht --app')).toBeLessThan(
    steps.indexOf('Wiederhole Fake-Stufe und test:web')
  )
})

it('wertet auch nach roten Durchgängen aus und lädt die Liste immer hoch', () => {
  expect(named('Wiederhole Fake-Stufe und test:web')).toMatchObject({
    'timeout-minutes': '${{ fromJSON(needs.plan.outputs.schleife) }}'
  })
  expect(named('Werte die Durchgänge aus')).toMatchObject({ if: 'always()' })
  expect(named('Werte die Durchgänge aus')?.run).toContain('node scripts/measure/flakes.mjs')
  expect(named('Lade die Flake-Liste hoch')).toMatchObject({ if: 'always()' })
})

it('fährt test:web nicht unter Linux, wo der Rauchtest nicht gilt (testarchitektur/23, testarchitektur/67)', () => {
  const groups = Object.fromEntries(
    jobs.flakes.strategy.matrix.include.map(({ platform, groups }) => [platform, groups])
  )
  expect(groups).toEqual({ linux: 'fake', windows: 'fake,web', macos: 'fake,web' })
  const install = jobs.flakes.steps.find(({ run }) => run?.startsWith('npx playwright install'))
  expect(install?.if).toBe("matrix.browsers != ''")
  expect(jobs.flakes.steps.find(({ run }) => run?.startsWith('npm run clickdummy:build'))?.if).toContain('web')
  expect(named('Wiederhole Fake-Stufe und test:web')?.run).toContain('[[ ",$GRUPPEN," == *,web,* ]] || continue')
  expect(named('Werte die Durchgänge aus')?.run).toContain('--groups=${{ matrix.groups }}')
})
