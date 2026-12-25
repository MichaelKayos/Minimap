import { describe, expect, it } from 'vitest'
import { sideListTarget, workflowListTarget, workflowRows } from '@src/renderer/src/frame/sidebar-activity-rows'

const workflows = [
  { file: 'a.json', id: 'wa', name: 'Release', archived: false },
  { file: 'b.json', id: 'wb', name: 'Review', archived: false },
  { file: 'c.json', id: 'wc', name: 'Alt', archived: true },
  { file: 'd.json', id: 'wd', name: 'Archiv mit Lauf', archived: true }
]
const run = (runId: string, id: string, status: string) => ({
  runId,
  definition: { id, name: `Lauf ${runId}` },
  checkpoints: [{ state: { status } }]
})
const states: Record<string, string> = { running: 'Läuft', waiting: 'Wartet' }
const stateWords = { state: (status: string | undefined) => states[status ?? ''] ?? '?', halted: 'Angehalten' }

describe('Liste der Workflows in der Seitenleiste (app-rahmen/71)', () => {
  it('je Workflow eine Zeile mit Symbol, darunter eingerückt seine laufenden Läufe mit Wort', () => {
    const list = workflowRows(
      workflows,
      [run('r1', 'wa', 'running'), run('r2', 'wa', 'waiting'), run('r3', 'wd', 'running'), run('r4', 'weg', 'running')],
      undefined,
      stateWords
    )
    expect(list.map(({ key, depth, meta, tone }) => [key, depth, meta, tone])).toEqual([
      ['workflow:a.json', undefined, undefined, undefined],
      ['run:r1', 2, 'Läuft', 'running'],
      ['run:r2', 2, 'Wartet', undefined],
      ['workflow:b.json', undefined, undefined, undefined],
      // Archiviert fehlt, außer ein Lauf läuft noch; ein Lauf ohne Workflow steht am Ende.
      ['workflow:d.json', undefined, undefined, undefined],
      ['run:r3', 2, 'Läuft', 'running'],
      ['run:r4', 0, 'Läuft', 'running']
    ])
    expect(list[0]).toMatchObject({ icon: 'workflow', title: 'Release' })
    expect(list[1]!.title).toBe('Lauf r1')
  })

  it('nennt einen angehaltenen Lauf angehalten, einen von Hand pausierten nicht (workflows/90)', () => {
    const runs = [{ ...run('r1', 'wa', 'paused'), halted: true }, run('r2', 'wa', 'paused')]
    const words = workflowRows([workflows[0]!], runs, undefined, stateWords).map(({ meta, tone }) => [meta, tone])
    expect(words.slice(1)).toEqual([
      ['Angehalten', undefined],
      ['?', undefined]
    ])
  })

  it('markiert den offenen Lauf oder den gewählten Workflow', () => {
    const runs = [run('r1', 'wa', 'running')]
    const byRun = workflowRows(workflows, runs, { run: 'r1' }, stateWords)
    expect(byRun.filter(({ current }) => current).map(({ key }) => key)).toEqual(['run:r1'])
    const byWorkflow = workflowRows(workflows, runs, { definition: 'b.json' }, stateWords)
    expect(byWorkflow.filter(({ current }) => current).map(({ key }) => key)).toEqual(['workflow:b.json'])
    expect(workflowRows(workflows, runs, {}, stateWords).some(({ current }) => current)).toBe(false)
  })

  it('ein Lauf steht nur einmal, auch neben Entwurf und veröffentlichter Fassung', () => {
    const versions = [workflows[0]!, { ...workflows[0]!, file: 'a.published.json' }]
    const keys = workflowRows(versions, [run('r1', 'wa', 'running')], undefined, stateWords).map(({ key }) => key)
    expect(keys).toEqual(['workflow:a.json', 'run:r1', 'workflow:a.published.json'])
  })

  it('ohne Workflows und Läufe keine Zeile', () => {
    expect(workflowRows([], [], undefined, stateWords)).toEqual([])
  })
})

describe('Schlüssel der Zeilen (app-rahmen/71)', () => {
  it('führt zurück zu dem, was die Zeile öffnet', () => {
    expect(sideListTarget('action:question:m1:human:owner')).toEqual({ kind: 'action', id: 'question:m1:human:owner' })
    expect(sideListTarget('thread:t1')).toEqual({ kind: 'thread', id: 't1' })
    expect(sideListTarget('workflow:dir/a.json')).toEqual({ kind: 'workflow', file: 'dir/a.json' })
    expect(sideListTarget('run:r1')).toEqual({ kind: 'run', id: 'r1' })
    expect(sideListTarget('pane:1')).toBeUndefined()
  })
})

describe('Ziel einer Zeile unter Workflows (app-rahmen/92)', () => {
  it('ein Workflow wählt seine Datei, ein Lauf seine Id', () => {
    expect(workflowListTarget('workflow:dir/a.json')).toEqual({ definition: 'dir/a.json' })
    expect(workflowListTarget('run:r1')).toEqual({ run: 'r1' })
  })

  it('andere oder unbekannte Schlüssel wählen nichts', () => {
    expect(workflowListTarget('thread:t1')).toBeUndefined()
    expect(workflowListTarget('action:a1')).toBeUndefined()
    expect(workflowListTarget('pane:1')).toBeUndefined()
  })
})
