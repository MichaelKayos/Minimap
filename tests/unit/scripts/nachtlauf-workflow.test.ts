// Der Workflow, der rote Nachtläufe als Issue meldet (.github/workflows/nachtlauf-melden.yml, testarchitektur/66).
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import * as v from 'valibot'
import { expect, it } from 'vitest'

const read = (name: string): unknown =>
  parse(readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8'))

const workflow = v.object({
  on: v.object({ workflow_run: v.object({ workflows: v.array(v.string()), types: v.array(v.string()) }) }),
  permissions: v.record(v.string(), v.string()),
  jobs: v.object({
    melden: v.object({
      if: v.string(),
      concurrency: v.object({ group: v.string() }),
      steps: v.array(
        v.object({
          uses: v.optional(v.string()),
          run: v.optional(v.string()),
          with: v.optional(v.record(v.string(), v.unknown()))
        })
      )
    })
  })
})
const { on, permissions, jobs } = v.parse(workflow, read('nachtlauf-melden.yml'))
const name = (file: string) => v.parse(v.object({ name: v.string() }), read(file)).name

it('hört auf den Nachtlauf und den Wochenlauf unter ihrem Namen', () => {
  expect(on.workflow_run.workflows).toEqual([name('electron-e2e.yml'), name('flakes.yml')])
  expect(on.workflow_run.types).toEqual(['completed'])
})

it('liest nur beendete geplante Läufe auf main aus diesem Repository, wegen der Eingriffe auch grüne', () => {
  const condition = jobs.melden.if
  for (const part of [
    "github.event.workflow_run.event == 'schedule'",
    "github.event.workflow_run.head_branch == 'main'",
    "(github.event.workflow_run.conclusion == 'failure' || github.event.workflow_run.conclusion == 'success')",
    'github.event.workflow_run.head_repository.full_name == github.repository'
  ])
    expect(condition).toContain(part)
})

it('darf Issues schreiben, sonst nur lesen, und checkt ohne Zugangsdaten aus', () => {
  expect(permissions).toEqual({ actions: 'read', contents: 'read', issues: 'write' })
  const checkout = jobs.melden.steps.find((step) => step.uses?.startsWith('actions/checkout'))
  expect(checkout?.with).toEqual({ 'persist-credentials': false })
  // Valibot braucht node_modules, die Skripte der Pakete (Electron) nicht.
  expect(jobs.melden.steps.some((step) => step.run === 'npm ci --ignore-scripts')).toBe(true)
})

it('lädt nur die Berichte und gibt Werte des Ereignisses über die Umgebung weiter', () => {
  const runs = jobs.melden.steps.flatMap((step) => (step.run ? [step.run] : [])).join('\n')
  expect(runs).toContain("--pattern 'electron-e2e-diagnostics-*' --pattern 'flakes-[lwm]*'")
  expect(runs).toContain('node scripts/nachtlauf/melden.mjs')
  expect(runs).not.toContain('${{')
})
