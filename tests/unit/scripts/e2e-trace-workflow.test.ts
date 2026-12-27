// Der Trace in der CI (testarchitektur/73): Vorgabe `wiederholung` (erster Durchgang ohne Trace, rote Fälle einzeln mit),
// von Hand `an` oder `aus`. electron-e2e.yml reicht die Eingabe `trace` an electron-e2e-plattform.yml durch, die
// daraus MINIMAP_E2E_TRACE setzt. Der Flake-Lauf zählt Durchgänge und wiederholt nicht.
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import * as v from 'valibot'
import { expect, it } from 'vitest'
import { REPEAT_SETTING } from '../../../scripts/lib/e2e-repeat.mjs'

const text = (name: string) => readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8')
const read = (name: string): unknown => parse(text(name))

const caller = v.parse(
  v.object({
    on: v.object({
      workflow_dispatch: v.object({
        inputs: v.object({ trace: v.object({ default: v.string(), options: v.array(v.string()) }) })
      })
    }),
    concurrency: v.object({ group: v.string() }),
    jobs: v.record(v.string(), v.object({ with: v.optional(v.record(v.string(), v.unknown())) }))
  }),
  read('electron-e2e.yml')
)
const jobEnv = v.object({ env: v.record(v.string(), v.string()) })
const platform = v.parse(
  v.object({
    on: v.object({
      workflow_call: v.object({ inputs: v.object({ trace: v.object({ default: v.string(), type: v.string() }) }) })
    }),
    jobs: v.object({ electron: jobEnv, 'electron-stages': jobEnv })
  }),
  read('electron-e2e-plattform.yml')
)

const SETTING = "${{ inputs.trace == 'an' && '1' || inputs.trace == 'aus' && '0' || 'wiederholung' }}"

it('bietet von Hand wiederholung, an und aus an, Vorgabe wiederholung', () => {
  expect(caller.on.workflow_dispatch.inputs.trace).toMatchObject({
    default: REPEAT_SETTING,
    options: [REPEAT_SETTING, 'an', 'aus']
  })
})

it('reicht die Eingabe durch; nachts und im Pull Request gilt wiederholung', () => {
  for (const system of ['linux', 'windows', 'macos'])
    expect(caller.jobs[system]?.with?.['trace'], system).toBe("${{ inputs.trace || 'wiederholung' }}")
  // checks.yml und pakete.yml geben keine Eingabe trace: für sie gilt die Vorgabe.
  expect(platform.on.workflow_call.inputs.trace).toEqual({ type: 'string', default: REPEAT_SETTING })
})

it('setzt MINIMAP_E2E_TRACE in der Fake-Stufe und den weiteren Stufen gleich', () => {
  expect(platform.jobs.electron.env['MINIMAP_E2E_TRACE']).toBe(SETTING)
  expect(platform.jobs['electron-stages'].env['MINIMAP_E2E_TRACE']).toBe(SETTING)
})

it('lässt Läufe mit verschiedenem Trace nebeneinander laufen', () => {
  expect(caller.concurrency.group.endsWith("${{ inputs.trace && format('-{0}', inputs.trace) || '' }}")).toBe(true)
})

it('wiederholt im Flake-Lauf nicht: Er zählt jeden Durchgang und läuft mit der lokalen Vorgabe', () => {
  expect(text('flakes.yml')).not.toContain('MINIMAP_E2E_TRACE')
})
