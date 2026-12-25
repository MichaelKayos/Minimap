// `npm run workflows` (workflows/79): prüft und veröffentlicht Entwürfe in einem Wegwerfordner mit dem Code der App.
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkflowLibrary } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { writeBpmn } from '@src/shared/workflows/bpmn'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { runWorkflows } from '../../../scripts/dev/workflows-command.ts'

const box = { x: 0, y: 0, width: 40, height: 40 }
const prompt = { completion: 'confirmation', prompt: 'Prüfe die Änderung.' }
let root = ''
let folder = ''

function workflow(id: string, step: Partial<WorkflowNode>, settings?: WorkflowDefinition['settings']) {
  const definition: WorkflowDefinition = {
    id,
    name: 'Ablauf ' + id,
    nodes: [
      { ...box, id: 's', kind: 'start' },
      { ...box, id: 'schritt', kind: 'prompt', name: 'Prüfen', settings: prompt, ...step },
      { ...box, id: 'e', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'f1', sourceId: 's', targetId: 'schritt' },
      { id: 'f2', sourceId: 'schritt', targetId: 'e' }
    ],
    ...(settings && { settings })
  }
  return definition
}

async function draft(definition: WorkflowDefinition) {
  const xml = writeBpmn(definition)
  if ('reason' in xml) throw new Error(xml.reason)
  await writeFile(join(folder, definition.id + '.bpmn'), xml.text)
}

async function contents() {
  const names = (await readdir(folder)).toSorted()
  return Promise.all(names.map(async (name) => [name, await readFile(join(folder, name), 'utf8')]))
}

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workflows-test-')))
  folder = join(root, '.minimap', 'workflows')
  await mkdir(folder, { recursive: true })
})
afterEach(() => rm(root, { recursive: true, force: true }))

// Echte Dateizugriffe, unter Windows auf vollem Rechner langsam: Frist weiter als die Vorgabe von 5 s.
describe('npm run workflows', { timeout: 60_000 }, () => {
  it('nennt je Befund Datei, Schritt und Regel mit dem Text der Oberfläche und endet mit 1', async () => {
    await draft(workflow('gut', {}))
    await draft(workflow('befehl', { settings: { ...prompt, prompt: '/implement' } }))
    await draft(workflow('rechte', { settings: { ...prompt, rights: 'full' } }))
    const all = await runWorkflows(['pruefen'], root)
    expect(all.exitCode).toBe(1)
    expect(all.out.split('\n')).toEqual([
      'befehl.bpmn · Prüfen (schritt) · Fehler commandPrompt · Der Auftrag beginnt mit / oder ! und wird nicht gesendet. Skill im eigenen Feld wählen',
      'rechte.bpmn · Prüfen (schritt) · Fehler sessionRights · Neue Session höchstens mit „Bearbeiten“, bestehende Session nur mit „Vollzugriff“',
      '3 geprüft, 2 Fehler, 0 Hinweise'
    ])
    expect(await runWorkflows(['pruefen', 'gut'], root)).toEqual({
      out: '1 geprüft, 0 Fehler, 0 Hinweise',
      err: '',
      exitCode: 0
    })
  })

  it('meldet Schritte, die der Startplan ablehnt, und Aufrufe ohne gebundene Fassung', async () => {
    await draft(workflow('agent', { kind: 'agent', agentId: 'agent:pruefer' }))
    await draft(workflow('aufruf', { kind: 'call', calledWorkflowId: 'fehlt', calledVersion: '1.0.0', settings: {} }))
    const { out, exitCode } = await runWorkflows(['pruefen'], root)
    expect(exitCode).toBe(1)
    expect(out).toContain('agent.bpmn · Prüfen (schritt) · Fehler profile · Das Agentenprofil ist nicht verfügbar.')
    expect(out).toContain(
      'aufruf.bpmn · Prüfen (schritt) · Fehler binding · Eine gebundene Fassung fehlt oder ist nicht eindeutig.'
    )
  })

  it('meldet eine Datei, die kein Workflow ist', async () => {
    await writeFile(join(folder, 'kaputt.bpmn'), 'kein XML')
    const { out, exitCode } = await runWorkflows(['pruefen'], root)
    expect(exitCode).toBe(1)
    expect(out).toContain('kaputt.bpmn · Fehler unsupported · Die Datei enthält keine unterstützte BPMN-Definition.')
  })

  it('schreibt beim Prüfen nichts', async () => {
    await draft(workflow('gut', {}))
    const before = await contents()
    await runWorkflows(['pruefen'], root)
    expect(await contents()).toEqual(before)
  })

  it('veröffentlicht eine Fassung, die die App ohne Befund öffnet', async () => {
    await draft(workflow('gut', {}))
    const { out, err, exitCode } = await runWorkflows(['veroeffentlichen', 'gut', '--fassung', '1.0.0'], root)
    expect({ err, exitCode }).toEqual({ err: '', exitCode: 0 })
    const library = createWorkflowLibrary(environmentFiles, absolutePath(root))
    const listing = await library.list()
    if ('reason' in listing) throw new Error(listing.reason)
    expect(listing.problems).toEqual([])
    const file = listing.items.find((item) => item.version === '1.0.0')?.file ?? ''
    expect(out).toContain(file)
    const doc = await library.open({ file })
    if ('reason' in doc) throw new Error(doc.reason)
    expect(validateWorkflow(doc.definition).findings).toEqual([])
  })

  it('veröffentlicht den Wertstrom dieses Projekts als neue Fassung', async () => {
    await cp(join('.minimap', 'workflows'), folder, { recursive: true })
    const { out, exitCode } = await runWorkflows(['veroeffentlichen', 'wertstrom', '--fassung', '99.0.0'], root)
    expect(out).toContain('wertstrom.bpmn · veröffentlicht als Fassung 99.0.0')
    expect(exitCode).toBe(0)
  })

  it('überschreibt nie eine vorhandene Fassung und schreibt dann auch keinen anderen Entwurf', async () => {
    await draft(workflow('gut', {}))
    await runWorkflows(['veroeffentlichen', 'gut', '--fassung', '1.0.0'], root)
    await draft(workflow('gut', { name: 'Neu' }))
    await draft(workflow('zweiter', {}))
    const before = await contents()
    const again = await runWorkflows(['veroeffentlichen', 'zweiter', 'gut', '--fassung', '1.0.0'], root)
    expect(again).toMatchObject({ err: 'Nichts veröffentlicht.', exitCode: 1 })
    expect(again.out).toContain('gut.bpmn · Fehler exists · Dieser Name oder diese Version ist bereits vergeben.')
    expect(await contents()).toEqual(before)
  })

  it('veröffentlicht weder Entwürfe mit Befund noch archivierte', async () => {
    await draft(workflow('befehl', { settings: { ...prompt, prompt: '!ls' } }))
    await draft(workflow('alt', {}, { archived: true }))
    const before = await contents()
    for (const name of ['befehl', 'alt'])
      expect(await runWorkflows(['veroeffentlichen', name, '--fassung', '1'], root)).toMatchObject({ exitCode: 1 })
    expect(await contents()).toEqual(before)
  })

  it.each([
    [[]],
    [['loeschen']],
    [['pruefen', '--fassung', '1']],
    [['pruefen', 'unbekannt']],
    [['pruefen', '--alles']],
    [['veroeffentlichen', '--fassung', '1']],
    [['veroeffentlichen', 'gut']],
    [['veroeffentlichen', 'gut', '--fassung']],
    [['veroeffentlichen', 'gut', '--fassung', '1 0']]
  ])('endet bei falschem Aufruf %j mit 2 und zeigt die Hilfe', async (args) => {
    await draft(workflow('gut', {}))
    const { out, err, exitCode } = await runWorkflows(args, root)
    expect({ out, exitCode }).toEqual({ out: '', exitCode: 2 })
    expect(err).toContain('Aufruf:')
  })
})
