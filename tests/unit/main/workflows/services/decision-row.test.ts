// Ein Gate schreibt seine Entscheidung als eine Tabellenzeile in ein Dokument (workflows/65).
import { expect, it } from 'vitest'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import { createServiceExecutor } from '@src/main/workflows'
import type { WorkflowExecution } from '@src/main/workflows/executor'
import { absolutePath, entryPath } from '@src/shared/brands'
import { advanceWorkflow, startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowCheckpoint } from '@src/shared/workflows/journal'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { validateWorkflow } from '@src/shared/workflows/validation'

const box = { x: 0, y: 0, width: 40, height: 40 }
const environment = absolutePath('/projekt')
const plan = entryPath('plan.md')
const text = '| G1 | {{date}} | erfüllt | Mensch | {{evidence}} · {{risk}} |'
const table = '| Gate | Datum | Urteil | Wer | Beleg |\n| --- | --- | --- | --- | --- |\n'

function definition(row = text, nodeId = 'gate'): WorkflowDefinition {
  const outputs = [{ name: 'risk', type: 'string', required: true }]
  const action = { kind: 'file', target: plan, text: row, decision: { nodeId, heading: '## Gates' } }
  return {
    id: 'wf',
    name: 'Test',
    version: 'v1',
    lanes: [],
    nodes: [
      { ...box, id: 's', kind: 'start' },
      { ...box, id: 'gate', kind: 'human', settings: { completion: 'confirmation', outputs } },
      { ...box, id: 'job', kind: 'service', settings: { action, completion: 'artifact', rights: 'edit' } },
      { ...box, id: 'e', kind: 'end' }
    ],
    flows: ['s-gate', 'gate-job', 'job-e'].map((id) => {
      const [sourceId = '', targetId = ''] = id.split('-')
      return { id, sourceId, targetId }
    })
  }
}

/** Der Lauf nach der angenommenen Entscheidung, am Schritt, der sie einträgt. */
function execution(evidence: string): WorkflowExecution {
  const def = definition()
  const begun = startWorkflow(def, 'run')
  if ('reason' in begun || !begun.commands[0]) throw new Error('Start fehlt')
  const { runId, revision, invocationId } = begun.commands[0]
  const outputs = { risk: 'gering' }
  const done = advanceWorkflow(def, begun.state, { runId, revision, invocationId, kind: 'complete', outputs })
  if ('reason' in done || !done.commands[0]) throw new Error('Auftrag fehlt')
  const at = Date.UTC(2026, 11, 23, 9)
  const base = { at, issued: [], invocationId }
  const checkpoints: WorkflowCheckpoint[] = [
    { ...base, sequence: 1, kind: 'start', state: begun.state },
    { ...base, sequence: 2, kind: 'answer', decision: 'accept', evidence, state: begun.state },
    { ...base, sequence: 3, kind: 'complete', state: done.state }
  ]
  const node = def.nodes[2]!
  const run = { definition: def, runId: 'run', checkpoints }
  return { environment, node, command: done.commands[0], secrets: new Map(), run }
}

function setup(content: string) {
  const files = memoryFiles({ [plan]: content })
  const service = createServiceExecutor({ files, shell: fakeSetupShell({}) })
  return { files, service, read: () => files.readText(environment, plan) }
}

it('fügt genau eine Zeile ans Ende der Tabelle unter der Überschrift an', async () => {
  const before = `# Plan\n\n## Gates\n\n${table}| G0 | 2026-12-01 | erfüllt | Mensch | Plan |\n\nDanach\n\n## Wirkung\n\n${table}`
  const { service, read } = setup(before)
  expect(await service.execute(execution('Zwei | Kunden\nbefragt'))).toEqual({ value: { kind: 'complete' } })
  const row = '| G1 | 2026-12-23 | erfüllt | Mensch | Zwei \\| Kunden befragt · gering |\n'
  expect(await read()).toMatchObject({ text: before.replace('| Plan |\n', `| Plan |\n${row}`) })
})

it('behält eine Änderung, die während des Eintragens dazukommt', async () => {
  const { service, files, read } = setup(`## Gates\n\n${table}`)
  const input = execution('Belegt')
  let asked = 0
  const other = '| G0 | 2026-12-22 | erfüllt | Mensch | Fremd |'
  input.stillAllowed = async () => {
    // Beim zweiten Mal hat der Dienst die Datei schon gelesen.
    if (++asked === 2) await files.writeText(environment, plan, `## Gates\n\n${table}${other}\n`, 'any')
    return true
  }
  expect(await service.execute(input)).toEqual({ value: { kind: 'complete' } })
  const now = await read()
  if (!('text' in now)) throw new Error('Datei fehlt')
  expect(now.text).toContain(other)
  expect(now.text.match(/\| G1 \|/gu)).toHaveLength(1)
})

it.each([
  ['ohne Überschrift', table],
  ['ohne Tabelle', '## Gates\n\nText\n'],
  ['mit anderer Spaltenzahl', '## Gates\n\n| Gate |\n| --- |\n']
])('scheitert %s und lässt das Dokument unverändert', async (_, content) => {
  const { service, read } = setup(content)
  expect((await service.execute(execution('Belegt'))).value.kind).toBe('fail')
  expect(await read()).toMatchObject({ text: content })
})

it('meldet ein unbekanntes Gate und unbekannte Werte vor dem Veröffentlichen', () => {
  expect(validateWorkflow(definition()).findings).toEqual([])
  const wrong = { elementId: 'job', severity: 'error', code: 'invalidReference' }
  expect(validateWorkflow(definition(text, 'fremd')).findings).toEqual([wrong])
  expect(validateWorkflow(definition('| {{unbekannt}} |')).findings).toEqual([wrong])
})
