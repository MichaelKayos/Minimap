import { describe, it, expect } from 'vitest'
import { memoryFiles } from '@tests/fakes/memory-files'
import { absolutePath } from '@src/shared/brands'
import { createWorkflowLibrary, createWorkflowTransfer } from '@src/main/workflows'
import { readBpmn } from '@src/shared/workflows/bpmn'
import type { WorkflowDefinition } from '@src/shared/workflows/model'

const root = absolutePath('/projekt')
const file = 'Review.bpmn'
const box = { x: 1, y: 2, width: 50, height: 50 }
const definition: WorkflowDefinition = {
  id: 'review',
  name: 'Review [Code](https://beispiel.de)',
  lanes: [],
  settings: {
    startFields: [{ name: 'branch', type: 'string' }],
    rights: 'read-only',
    grants: ['privat'],
    history: ['lokal'],
    password: 'geheim'
  },
  nodes: [
    { ...box, id: 's', kind: 'start' },
    {
      ...box,
      id: 'reviewer',
      kind: 'prompt',
      settings: {
        prompt: 'Bericht prüfen',
        inputs: [{ name: 'topic', type: 'string' }],
        outputs: [{ name: 'done', type: 'boolean' }],
        completion: 'confirmation',
        model: 'auto',
        sessionId: 'privat'
      }
    },
    { ...box, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'reviewer' },
    { id: 'two', sourceId: 'reviewer', targetId: 'e' }
  ]
}
function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
async function setup(doc = definition) {
  const files = memoryFiles({
    '.minimap/workflows/README.md': 'README',
    'docs/test.md': 'Test',
    'README.md': 'Einstieg',
    '.claude/skills/review/SKILL.md': 'Skill'
  })
  const library = createWorkflowLibrary(files, root)
  const base = value(await library.create({ file, definition: doc }))
  const transfer = createWorkflowTransfer(files, root, async (id) => id === 'tester')
  const request = { file, revision: base.revision, personal: false }
  return { files, library, base, transfer, request }
}
const destination = { file: 'Import.bpmn', id: 'neu', activateFor: '', mappings: [] }
describe('Workflow-Übertragung', () => {
  it('erhält Auslöser, Wartezustand und Budget und bindet Projektpfade ausdrücklich neu', async () => {
    const trigger = { kind: 'schedule', minutes: 30, limit: 1, missed: 'skip' }
    const wait = { kind: 'file', path: 'docs/test.md' }
    const budget = { cost: 5, tokens: 300 }
    const start = { ...box, id: 's', kind: 'start' as const, settings: { trigger } }
    const hold = { ...box, id: 'reviewer', kind: 'human' as const, settings: { wait, completion: 'result', budget } }
    const { transfer, request } = await setup({
      ...definition,
      settings: { budget },
      nodes: [start, hold, definition.nodes[2]!]
    })
    const { text } = value(await transfer.exportFile({ ...request, format: 'package' }))
    expect(value(transfer.inspect(text)).requirements).toContainEqual({ kind: 'file', source: 'docs/test.md' })
    expect(await transfer.importDraft({ ...destination, text })).toMatchObject({ reason: 'mapping' })
    const imported = value(
      await transfer.importDraft({
        ...destination,
        text,
        mappings: [{ kind: 'file', source: 'docs/test.md', target: 'README.md' }]
      })
    ).definition
    expect(imported.settings?.['budget']).toEqual(budget)
    expect(imported.nodes[0]?.settings?.['trigger']).toEqual(trigger)
    expect(imported.nodes[1]?.settings).toMatchObject({ wait: { kind: 'file', path: 'README.md' }, budget })
  })
  it('fordert für einen Workflow-Auslöser eine neue Bindung und bewahrt Timer', async () => {
    const trigger = { kind: 'completion', workflowId: 'review-alt' }
    const wait = { kind: 'timer', minutes: 10 }
    const start = { ...box, id: 's', kind: 'start' as const, settings: { trigger } }
    const hold = { ...box, id: 'reviewer', kind: 'human' as const, settings: { wait, completion: 'result' } }
    const { transfer, request } = await setup({ ...definition, nodes: [start, hold, definition.nodes[2]!] })
    const { text } = value(await transfer.exportFile({ ...request, format: 'package' }))
    expect(await transfer.importDraft({ ...destination, text })).toMatchObject({ reason: 'mapping' })
    const result = value(
      await transfer.importDraft({
        ...destination,
        text,
        mappings: [{ kind: 'workflow', source: 'review-alt', target: 'review-neu' }]
      })
    )
    expect(result.definition.nodes[0]?.settings?.['trigger']).toEqual({ kind: 'completion', workflowId: 'review-neu' })
    expect(result.definition.nodes[1]?.settings?.['wait']).toEqual(wait)
  })
  it('exportiert nur den Geheimnisnamen und verlangt vor der Übernahme eine gültige lokale Zuordnung', async () => {
    const action = {
      kind: 'http',
      mode: 'pull',
      target: 'https://api.github.com/repos/a/b/pulls',
      head: 'feature',
      base: 'main',
      title: 'Review',
      body: ''
    }
    const task = {
      ...box,
      kind: 'service' as const,
      id: 'reviewer',
      settings: { action, completion: 'result', secretRefs: ['GitHub'], credentials: 'privat' }
    }
    const { transfer, request } = await setup({
      ...definition,
      nodes: [definition.nodes[0]!, task, definition.nodes[2]!]
    })
    const { text } = value(await transfer.exportFile({ ...request, format: 'package' }))
    expect(text).not.toContain('privat')
    expect(value(transfer.inspect(text)).requirements).toEqual([{ kind: 'secret', source: 'GitHub' }])
    const map = (target: string) =>
      transfer.importDraft({ ...destination, text, mappings: [{ kind: 'secret', source: 'GitHub', target }] })
    expect(await map('../privat')).toMatchObject({ reason: 'mapping' })
    expect(await transfer.importDraft({ ...destination, text })).toMatchObject({ reason: 'mapping' })
    const imported = value(await map('ProjektToken'))
    expect(imported.definition.nodes[1]?.settings?.['secretRefs']).toEqual(['ProjektToken'])
  })
  it('verweigert den Export unvollständiger externer Aufrufe', async () => {
    const action = {
      kind: 'http',
      mode: 'pull',
      target: 'https://api.github.com/repos/a/b/pulls',
      head: 'feature',
      base: 'main',
      title: 'Review',
      body: ''
    }
    const task = { ...box, kind: 'service' as const, id: 'reviewer', settings: { action, completion: 'result' } }
    const { transfer, request } = await setup({
      ...definition,
      nodes: [definition.nodes[0]!, task, definition.nodes[2]!]
    })
    expect(await transfer.exportFile({ ...request, format: 'package' })).toHaveProperty('reason')
  })
  it('trennt nicht ausführbares Standard-BPMN und das Paket mit Manifest und Dokumentation', async () => {
    const { transfer, request } = await setup()
    const xml = value(await transfer.exportFile({ ...request, format: 'xml' })).text
    expect(xml).not.toContain('mm:')
    expect(xml).not.toContain('Bericht prüfen')
    expect(value(readBpmn(xml)).metadata.isExecutable).toBe('false')
    expect(value(transfer.inspect(xml)).name).toBe(definition.name)
    const { text } = value(await transfer.exportFile({ ...request, format: 'package' }))
    expect(text).toContain('"manifest"')
    expect(text).toContain('"documentation"')
    expect(text).toContain('Bericht prüfen')
    expect(text).not.toMatch(/geheim|privat|lokal/)
    const imported = value(await transfer.importDraft({ ...destination, text }))
    expect(imported.definition.id).toBe('neu')
    expect(imported.definition.version).toBeUndefined()
    expect(imported.definition.nodes[1]?.settings?.['completion']).toBe('confirmation')
  })
  it('dokumentiert Eingaben, Ergebnisse, Rechte, Regeln und Änderungen ohne aktive Markdown-Links', async () => {
    const { transfer, request } = await setup()
    const { text } = value(await transfer.exportFile({ ...request, format: 'markdown' }))
    for (const name of ['branch', 'topic', 'done', 'read-only', 'confirmation', 'Änderungen'])
      expect(text).toContain(name)
    expect(text).not.toMatch(/geheim|privat|lokal|\\?\]\(https/)
    expect(await transfer.exportFile({ ...request, revision: 'alt', format: 'markdown' })).toHaveProperty('reason')
  })
  it('verlangt für persönliche Vorlagen die Aktivierung im aktuellen Projekt', async () => {
    const { transfer, request, files } = await setup()
    const { text } = value(await transfer.exportFile({ ...request, personal: true, format: 'package' }))
    const count = files.contents().size
    expect(await transfer.importDraft({ ...destination, text, activateFor: '/anderes' })).toMatchObject({
      reason: 'activation'
    })
    expect(files.contents().size).toBe(count)
    expect(value(await transfer.importDraft({ ...destination, text, activateFor: root })).definition.id).toBe('neu')
  })
  it('prüft Namen und lokale Zuordnungen vor dem Schreiben', async () => {
    const nodes = definition.nodes.map((n) =>
      n.id === 'reviewer'
        ? { ...n, kind: 'agent' as const, agentId: 'agent:reviewer', settings: { ...n.settings, skill: 'review' } }
        : n
    )
    const { transfer, request, files } = await setup({ ...definition, nodes })
    const { text } = value(await transfer.exportFile({ ...request, format: 'package' }))
    const count = files.contents().size
    expect(await transfer.importDraft({ ...destination, text })).toMatchObject({ reason: 'mapping' })
    const mappings = [
      { kind: 'agent' as const, source: 'agent:reviewer', target: 'agent:tester' },
      { kind: 'skill' as const, source: 'review', target: 'review' }
    ]
    expect(await transfer.importDraft({ ...destination, text, mappings, file: '../x.bpmn' })).toHaveProperty('reason')
    expect(files.contents().size).toBe(count)
    expect(value(await transfer.importDraft({ ...destination, text, mappings })).definition.nodes[1]).toMatchObject({
      agentId: 'agent:tester'
    })
  })
  it('bindet veröffentlichte Teilprozesse beim Export ein und verlangt passende lokale Fassungen', async () => {
    const { library, transfer, base } = await setup()
    const child = value(await library.publish({ ...base, version: 'v1' }))
    const parent = {
      ...definition,
      id: 'parent',
      nodes: definition.nodes.map((n) =>
        n.id === 'reviewer'
          ? { ...box, id: n.id, kind: 'call' as const, calledWorkflowId: definition.id, calledVersion: 'v1' }
          : n
      )
    }
    const caller = value(await library.create({ file: 'Aufruf.bpmn', definition: parent }))
    const { text } = value(await transfer.exportFile({ ...caller, format: 'package', personal: false }))
    expect(text).toContain(child.definition.name)
    expect(value(transfer.inspect(text)).calls).toEqual([{ id: 'review', version: 'v1' }])
    const foreign = await setup()
    expect(await foreign.transfer.importDraft({ ...destination, text })).toMatchObject({ reason: 'binding' })
    expect(value(await transfer.importDraft({ ...destination, text })).definition.id).toBe('neu')
  })
  it('verweigert fremde Dateiziele, auch bei syntaktisch korrektem Paket', async () => {
    const { transfer, request } = await setup({ ...definition, settings: { file: 'docs/test.md' } })
    const { text } = value(await transfer.exportFile({ ...request, format: 'package', personal: false }))
    const target = (path: string) =>
      transfer.importDraft({ ...destination, text, mappings: [{ kind: 'file', source: 'docs/test.md', target: path }] })
    expect(await target('../test.md')).toMatchObject({ reason: 'mapping' })
    expect(await target('fehlt.md')).toMatchObject({ reason: 'mapping' })
    expect(value(await target('docs/test.md')).definition.settings?.['file']).toBe('docs/test.md')
  })
  it('verwirft fremde Manifestversionen, unzulässige Pfade und eingebettete Zugangsdaten', async () => {
    const { transfer, request } = await setup()
    const { text } = value(await transfer.exportFile({ ...request, format: 'package' }))
    expect(transfer.inspect(text.replace(/"schema_version":\s*1/, '"schema_version":9'))).toHaveProperty('reason')
    expect(transfer.inspect(text.replace('Bericht prüfen', 'Bearer not-for-export'))).toHaveProperty('reason')
    expect(transfer.inspect(text.replace('"prompt":', '"file":"../privat","prompt":'))).toHaveProperty('reason')
    expect(transfer.inspect('<!DOCTYPE bad>')).toHaveProperty('reason')
  })
  it('nennt beim Import ein loses & in einer Bedingung als unlesbares XML, maskiert liest er sie', async () => {
    const flows = definition.flows.map((f) => ({ ...f, condition: 'fertig' }))
    const { transfer, request } = await setup({ ...definition, flows })
    const { text } = value(await transfer.exportFile({ ...request, format: 'xml' }))
    const loose = text.replaceAll('>fertig<', '>a && b<')
    expect(loose).not.toBe(text)
    expect(transfer.inspect(loose)).toEqual({ reason: 'xml', entry: '' })
    expect(await transfer.importDraft({ ...destination, text: loose })).toEqual({ reason: 'xml', entry: '' })
    expect(value(transfer.inspect(loose.replaceAll('&&', '&amp;&amp;'))).name).toBe(definition.name)
  })
  it('nennt eine zu große Datei beim Import so wie die Bibliothek', async () => {
    const { transfer, request } = await setup()
    const { text } = value(await transfer.exportFile({ ...request, format: 'xml' }))
    const filled = (size: number) => text.replace(/<\/[^<]*$/, (end) => ' '.repeat(size - text.length) + end)
    const big = filled(1_000_001)
    for (const source of [big, ' '.repeat(1_000_001), `<a>${'ü'.repeat(500_000)}`]) {
      expect(transfer.inspect(source)).toEqual({ reason: 'too-large', entry: '' })
    }
    expect(await transfer.importDraft({ ...destination, text: big })).toEqual({ reason: 'too-large', entry: '' })
    expect(value(transfer.inspect(filled(1_000_000))).name).toBe(definition.name)
    expect(transfer.inspect('   ')).toEqual({ reason: 'xml', entry: '' })
    const library = createWorkflowLibrary(memoryFiles({ '.minimap/workflows/Groß.bpmn': big }), root)
    expect(value(await library.list()).problems).toEqual([{ reason: 'too-large', entry: 'Groß.bpmn' }])
  })

  it('nimmt lesbare Dateien an, die nur mit Leerraum am Ende über der Grenze liegen', async () => {
    const { transfer, request } = await setup()
    const { text } = value(await transfer.exportFile({ ...request, format: 'xml' }))
    expect(value(transfer.inspect(text + '\n'.repeat(1_000_001))).name).toBe(definition.name)
  })
})
