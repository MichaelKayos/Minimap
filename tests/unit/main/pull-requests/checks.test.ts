import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { describe, expect, it } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeGit } from '@tests/fakes/git'
import { absolutePath } from '@src/shared/brands'
import { passed } from '@src/shared/pr-checks'
import { createWorkflowRuns } from '@src/main/workflows'
import { newRecord } from '@src/main/pull-requests/records'
import { prChecks } from '@src/main/pull-requests/checks'

const root = absolutePath('/test')
const path = '.scratch/example/issues/04-export.md'
const head = 'a'.repeat(40)
const text =
  '# Export\n\n## Abnahmekriterien\n\n- [ ] Export\n  - Prüfung: critical · korrekt · workflow:csv@v1\n- [ ] Vorschau\n  - Prüfung: standard · lesbar · workflow:preview@v1\n'
const ref = { id: 'csv', version: 'v1' }
const point = { x: 0, y: 0, width: 20, height: 30 }
function setup() {
  const pr = newRecord('csv', {
    title: 'Export',
    branch: 'feature/csv',
    base: 'main',
    description: '',
    tickets: [path],
    contextId: 'a'
  })
  const { appData } = memoryAppData()
  const files = memoryFiles({ [path]: text })
  const parts = { workflows: jsonWorkflows(appData), files, git: fakeGit() }
  parts.git.nativeFolders.list = async () => ({ value: [{ key: 'root', path: root, busy: false }] })
  parts.git.workflow.listWorktrees = async () => ({
    value: 'worktree /test\nHEAD ' + head + '\nbranch refs/heads/feature/csv\n\n'
  })
  const runs = createWorkflowRuns(parts.workflows, root)
  function run(runId: string, hash = files.hash.sha256OfText(text)) {
    const started = runs.start(
      {
        ...ref,
        name: 'CSV',
        nodes: [
          { ...point, id: 'begin', kind: 'start' },
          { ...point, id: 'test', kind: 'service', settings: { completion: 'result' } },
          { ...point, id: 'end', kind: 'end' }
        ],
        flows: [
          { id: 'a', sourceId: 'begin', targetId: 'test' },
          { id: 'b', sourceId: 'test', targetId: 'end' }
        ],
        lanes: []
      },
      runId,
      undefined,
      undefined,
      { ...ref, file: 'csv.json', permissions: [] },
      undefined,
      undefined,
      { ...ref, path, index: 0, head, hash }
    )
    if ('reason' in started) throw Error(started.reason)
    return started.commands[0]!
  }
  return { pr, read: (commit = head) => prChecks(parts, root, pr, commit), runs, run }
}

describe('Lokale Pflichtprüfungen im Pull Request', () => {
  it('berücksichtigt nur den jüngsten Lauf am exakten Stand und lässt optionale Prüfungen offen', async () => {
    const { run, read, runs } = setup()
    const before = await read()
    expect(before.map((c) => [c.required, c.state])).toEqual([
      [true, 'missing'],
      [false, 'missing']
    ])
    expect(passed(before)).toBe(false)
    const { revision, invocationId } = run('one')
    expect((await read())[0]?.state).toBe('running')
    expect(runs.apply({ kind: 'complete', revision, invocationId, runId: 'one' }, 1)).not.toHaveProperty('reason')
    expect(passed(await read())).toBe(true)
    const stale = await read('b'.repeat(40))
    expect(stale[0]?.state).toBe('stale')
    expect(passed(stale)).toBe(false)
    run('two')
    expect(passed(await read())).toBe(false)
  })
  it('ein fehlerhafter kritischer Lauf sperrt die Prüfung, ein optionaler nicht', async () => {
    const { run, read, runs } = setup()
    const { revision, invocationId } = run('broken')
    expect(runs.apply({ kind: 'fail', runId: 'broken', revision, invocationId }, 1)).not.toHaveProperty('reason')
    const checks = await read()
    expect(checks[0]?.state).toBe('failed')
    expect(passed(checks)).toBe(false)
    expect(passed(checks.map((check) => ({ ...check, required: false })))).toBe(true)
  })
  it('übernimmt beim Verlust des Quellbranches keinen bestandenen Lauf aus dem Hauptordner', async () => {
    const { pr, read, run, runs } = setup()
    const { revision, invocationId } = run('one')
    runs.apply({ kind: 'complete', revision, invocationId, runId: 'one' }, 1)
    expect(passed(await read())).toBe(true)
    pr.branch = 'fehlend'
    expect(await read()).toMatchObject([{ state: 'unavailable', required: true }])
    expect(passed(await read())).toBe(false)
  })
  it('vertraut keinem Arbeitskopiepfad aus den PR-Daten', async () => {
    const { pr, read } = setup()
    pr.worktree = '/fremd'
    expect((await read())[0]?.state).toBe('unavailable')
  })
  it('erkennt eine veraltete Ticketfassung und übernimmt kein Ergebnis', async () => {
    const { read, run } = setup()
    run('other', 'alte-fassung')
    expect((await read())[0]?.state).toBe('stale')
  })
  it('wertet fehlende oder unzulässige Pfade als ungeklärte Pflichtprüfung', async () => {
    const { pr, read } = setup()
    pr.tickets = ['../fremd.md', '.scratch/example/issues/05-fehlt.md']
    const checks = await read()
    expect(checks.map((c) => c.state)).toEqual(['unavailable', 'unavailable'])
    expect(passed(checks)).toBe(false)
    expect(passed([])).toBe(true)
  })
})
