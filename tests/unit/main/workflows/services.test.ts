import { describe, it, expect, vi } from 'vitest'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import { absolutePath, entryPath } from '@src/shared/brands'
import { createServiceExecutor } from '@src/main/workflows'
import type { WorkflowExecution } from '@src/main/workflows/executor'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { servicePreview } from '@src/shared/workflows/service'

const box = { x: 0, y: 0, width: 40, height: 40 }
const target = '.scratch/demo/issues/01-test.md'
const command = { kind: 'command', target: 'npm test', timeoutMs: 800 }
const output = { name: 'count', type: 'number', required: true }
function execution(action: Record<string, unknown>, settings: Record<string, unknown> = {}): WorkflowExecution {
  const node: WorkflowNode = {
    ...box,
    id: 'job',
    kind: 'service',
    settings: { action, completion: 'result', rights: 'full', ...settings }
  }
  const definition: WorkflowDefinition = {
    id: 'wf',
    name: 'Test',
    version: 'v1',
    nodes: [{ ...box, id: 'start', kind: 'start' }, node, { ...box, id: 'end', kind: 'end' }],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'end' }
    ]
  }
  const start = startWorkflow(definition, 'run')
  if ('reason' in start || !start.commands[0]) throw new Error('Testlauf fehlt')
  const issued = start.commands[0]
  return {
    environment: absolutePath('/projekt'),
    node,
    command: issued,
    secrets: new Map(),
    run: {
      definition,
      runId: 'run',
      checkpoints: [{ sequence: 1, at: 0, kind: 'start', issued: [issued.invocationId], state: start.state }]
    }
  }
}
function setup() {
  const files = memoryFiles({
    'out/README': 'Datei',
    [target]: '# 01: Test\n\n## Comments\n',
    'run.js': 'console.log(42)'
  })
  const shell = fakeSetupShell({ 'npm test': { output: '{"count":3}' } })
  return { files, shell, service: createServiceExecutor({ files, shell }) }
}

describe('Lokale Dienstaufgaben', () => {
  it('führt die Vorschau ohne Wirkung aus und prüft das Beispielergebnis', () => {
    const { shell } = setup()
    const { node } = execution(command, { outputs: [output] })
    expect(servicePreview(node, {}, '{"count":3}')).toMatchObject({ outputs: { count: 3 } })
    expect(servicePreview(node, {}, '{"count":"3"}')).toEqual({ reason: 'output' })
    expect(shell.calls).toEqual([])
  })
  it('übergibt nur geprüfte Eingaben als Daten, lässt den Befehl gleich und wertet die Ausgabe aus', async () => {
    const { service, shell } = setup()
    const input = execution(command, {
      inputs: [{ name: 'branch', type: 'string', required: true, default: 'a; echo Beispiel' }],
      outputs: [output]
    })
    expect(await service.execute(input)).toEqual({ value: { kind: 'complete', outputs: { count: 3 } } })
    expect(shell.calls[0]).toMatchObject({
      command: 'npm test',
      options: { timeoutMs: 800, cwd: '/projekt', env: { MINIMAP_INPUTS: '{"branch":"a; echo Beispiel"}' } }
    })
  })
  it('verweigert ungültige Einstellungen, fehlende Rechte und freie Einsetzungen im Ziel', async () => {
    const { service, shell } = setup()
    for (const action of [
      { ...command, target: 'npm {{vars.cmd}}' },
      { ...command, cwd: '../extern' },
      { ...command, timeoutMs: -1 },
      { kind: 'script', target: 'script.js; echo hi' }
    ]) {
      const input = execution(action)
      expect(service.available(input.node)).toBe(false)
      expect(await service.execute(input)).toEqual({ value: { kind: 'reject' } })
    }
    expect(await service.execute(execution(command, { rights: 'read-only' }))).toEqual({ value: { kind: 'reject' } })
    expect(shell.calls).toHaveLength(0)
  })
  it('führt ein relatives Node-Skript ohne freie Argumente aus und entfernt vertrauliche Ausgaben', async () => {
    const { service, shell, files } = setup()
    expect((await service.execute(execution({ kind: 'script', target: 'run.js' }))).value.kind).toBe('complete')
    expect(shell.calls[0]?.command).toBe('node ./run.js')
    const privateShell = fakeSetupShell({ 'npm test': { output: '{"result":"geschützt"}' } })
    const input = execution(command, { outputs: [{ name: 'result', type: 'string' }], secretRefs: ['key'] })
    const runner = createServiceExecutor({ files, shell: privateShell })
    const result = await runner.execute({ ...input, secrets: new Map([['key', 'geschützt']]) })
    expect(result).toEqual({ value: { kind: 'unknown' } })
    expect(privateShell.calls[0]?.options.env['MINIMAP_SECRET_key']).toBe('geschützt')
    expect(service.available(execution(command, { completion: 'confirmation' }).node)).toBe(false)
  })

  it('unterscheidet sicheren Fehlstart und unklare Wirkung und startet nie von selbst erneut', async () => {
    const files = memoryFiles({})
    const shell = fakeSetupShell({
      first: { run: { reason: 'missing' } },
      second: { run: { reason: 'timeout' } },
      third: { output: 'fehlerhaft' }
    })
    const service = createServiceExecutor({ files, shell })
    for (const [name, kind] of [
      ['first', 'fail'],
      ['second', 'unknown'],
      ['third', 'unknown']
    ] as const) {
      const input = execution({ ...command, target: name }, { outputs: [output] })
      expect(await service.execute(input)).toEqual({ value: { kind } })
    }
    expect(shell.calls).toHaveLength(3)
  })
  it('legt Dateien exklusiv an und kommentiert nur gültige Tickets', async () => {
    const { files, service } = setup()
    const input = execution({ kind: 'file', target: 'out/report.md', text: 'Fertig' }, { rights: 'edit' })
    expect(await service.execute(input)).toEqual({ value: { kind: 'complete' } })
    expect(await service.execute(input)).toEqual({ value: { kind: 'fail' } })
    expect(await service.execute(execution({ kind: 'ticket', target, text: 'Geprüft' }))).toEqual({
      value: { kind: 'complete' }
    })
    expect(new TextDecoder().decode(files.contents().get(target))).toContain('- Geprüft')
    expect(await service.execute(execution({ kind: 'ticket', target: 'out/report.md', text: 'Test' }))).toEqual({
      value: { kind: 'reject' }
    })
  })
  it('begrenzt die Wartezeit, bricht ab und behandelt laufende Wirkungen als unklar', async () => {
    vi.useFakeTimers()
    try {
      const { files } = setup()
      const delegate = vi.fn(
        (input: WorkflowExecution) =>
          new Promise<{ kind: 'fail' }>((resolve) => {
            input.signal?.addEventListener('abort', () => resolve({ kind: 'fail' }), { once: true })
          })
      )
      const service = createServiceExecutor({ files, shell: fakeSetupShell(), message: delegate })
      const executionNow = service.execute(
        execution({ kind: 'message', target: 'human:local', text: 'Antwort', timeoutMs: 100 })
      )
      await vi.advanceTimersByTimeAsync(100)
      expect(await executionNow).toEqual({ value: { kind: 'unknown' } })
      expect(delegate.mock.calls[0]?.[0].signal?.aborted).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
  it('nutzt nur aufgelöste Arbeitsordner, lehnt Verweise und fehlende Eingaben ab', async () => {
    const { service, shell, files } = setup()
    const cwd = absolutePath('/projekt/out')
    files.resolve = async () => ({ kind: 'entry', target: cwd, path: cwd, entry: entryPath('out') })
    const input = execution({ ...command, cwd: 'out' })
    expect((await service.execute(input)).value.kind).toBe('complete')
    expect(shell.calls[0]?.options.cwd).toBe(cwd)
    files.kind = async () => 'link'
    expect((await service.execute(input)).value.kind).toBe('fail')
    const incomplete = execution(command, { inputs: [{ name: 'branch', type: 'string', required: true }] })
    expect((await service.execute(incomplete)).value.kind).toBe('fail')
    expect(shell.calls).toHaveLength(1)
  })
  it('wartet bei Kompensation auf die zugehörige Bestätigung und setzt eine erledigte Aufgabe voraus', async () => {
    const { service, shell } = setup()
    const input = execution({ ...command, compensates: 'prior' })
    expect((await service.execute(input)).value.kind).toBe('reject')
    input.run.definition.nodes.push({ ...box, id: 'prior', kind: 'service' })
    input.run.checkpoints[0]?.state.completed.push('prior')
    const questionId = 'confirm-compensation:job'
    expect(await service.execute(input)).toEqual({ value: { kind: 'ask', questionId } })
    const commandAgain = { ...input.command, kind: 'resume' as const, answer: 'confirm' }
    expect((await service.execute({ ...input, command: commandAgain, questionId: 'fremd' })).value.kind).toBe('reject')
    expect(shell.calls).toHaveLength(0)
    expect((await service.execute({ ...input, command: commandAgain, questionId })).value.kind).toBe('complete')
    expect(shell.calls).toHaveLength(1)
  })
  it('leitet Nachrichten und gebundene Aufrufe nur an vorhandene Ausführer weiter', async () => {
    const { service, shell, files } = setup()
    const delegate = vi.fn(async () => ({ kind: 'complete' as const }))
    const active = createServiceExecutor({ files, shell, message: delegate, workflow: delegate })
    for (const action of [
      { kind: 'message', target: 'agent:review', text: 'Prüfen' },
      { kind: 'workflow', target: 'release@v2' }
    ]) {
      const input = execution(action)
      expect(service.available(input.node)).toBe(false)
      expect((await active.execute(input)).value.kind).toBe('complete')
    }
    expect(delegate).toHaveBeenCalledTimes(2)
  })
})

it('gibt den Worktree erst nach dem tatsächlichen Ende der abgebrochenen Shell frei', async () => {
  vi.useFakeTimers()
  try {
    let close = () => {}
    const shell = {
      run: vi.fn(
        () =>
          new Promise<{ exitCode: number }>((resolve) => {
            close = () => resolve({ exitCode: 0 })
          })
      )
    }
    const service = createServiceExecutor({ files: memoryFiles({}), shell })
    const settled = vi.fn()
    const result = service.execute(execution({ ...command, timeoutMs: 100 })).then((value) => {
      settled()
      return value
    })
    await vi.advanceTimersByTimeAsync(110)
    expect(shell.run).toHaveBeenCalledOnce()
    expect(settled).not.toHaveBeenCalled()
    close()
    expect(await result).toEqual({ value: { kind: 'unknown' } })
  } finally {
    vi.useRealTimers()
  }
})

it('übernimmt Zeitlimit und Wiederholungen des Ablaufs nur für belegte Fehlstarts', async () => {
  const input = execution({ kind: 'command', target: 'build' })
  input.run.definition.settings = { timeout: 2, retries: 1 }
  const run = vi
    .fn<WorkflowExecutionShell>()
    .mockResolvedValueOnce({ reason: 'missing' })
    .mockResolvedValue({ exitCode: 0 })
  const allowed = vi.fn(async () => true)
  const service = createServiceExecutor({ files: memoryFiles({}), shell: { run } })
  expect(await service.execute({ ...input, stillAllowed: allowed })).toEqual({ value: { kind: 'complete' } })
  expect(run).toHaveBeenCalledTimes(2)
  expect(run.mock.calls[0]?.[1].timeoutMs).toBe(120000)
  expect(allowed).toHaveBeenCalled()
})

it('beachtet die engere Aufgabenfrist und stoppt bei unsicherer Wirkung oder Widerruf', async () => {
  const input = execution({ kind: 'command', target: 'build', timeoutMs: 100000 }, { timeout: 1, retries: 2 })
  input.run.definition.settings = { timeout: 3, retries: 4 }
  const run = vi
    .fn<WorkflowExecutionShell>()
    .mockResolvedValueOnce({ reason: 'missing' })
    .mockResolvedValue({ reason: 'timeout' })
  const service = createServiceExecutor({ files: memoryFiles({}), shell: { run } })
  expect(await service.execute({ ...input, stillAllowed: async () => true })).toEqual({ value: { kind: 'unknown' } })
  expect(run).toHaveBeenCalledTimes(2)
  expect(run.mock.calls[0]?.[1].timeoutMs).toBe(60000)
  run.mockClear().mockResolvedValue({ reason: 'missing' })
  await service.execute({ ...input, stillAllowed: async () => run.mock.calls.length === 0 })
  expect(run).toHaveBeenCalledTimes(1)
})

type WorkflowExecutionShell = import('@src/main/ports/setup-shell').SetupShell['run']

it('prüft nach dem Auflösen des Ordners vor dem Shell-Start erneut', async () => {
  const { service, shell, files } = setup()
  const cwd = absolutePath('/projekt/out')
  let allowed = true
  files.resolve = async () => {
    allowed = false
    return { kind: 'entry', target: cwd, path: cwd, entry: entryPath('out') }
  }
  const input = execution({ ...command, cwd: 'out' })
  const reply = await service.execute({ ...input, stillAllowed: async () => allowed })
  expect(reply.value.kind).toBe('reject')
  expect(shell.calls).toHaveLength(0)
})
it('verhindert das spätere Schreiben nach Widerruf in einem erneuten Aktualisierungsversuch', async () => {
  const { service, files } = setup()
  const write = vi.spyOn(files, 'writeText').mockResolvedValueOnce({ reason: 'changed' })
  const input = execution({ kind: 'ticket', target, text: 'Später' }, { rights: 'edit' })
  const reply = await service.execute({ ...input, stillAllowed: async () => write.mock.calls.length === 0 })
  expect(reply.value.kind).toBe('reject')
  expect(write).toHaveBeenCalledOnce()
  expect(new TextDecoder().decode(files.contents().get(target))).not.toContain('Später')
})
it('verhindert die Dateianlage bei Widerruf zwischen Prüfung und Schreiben', async () => {
  const { service, files } = setup()
  const allowed = vi.fn().mockResolvedValueOnce(true).mockResolvedValue(false)
  const input = execution({ kind: 'file', target: 'out/new.md', text: 'Fertig' }, { rights: 'edit' })
  const reply = await service.execute({ ...input, stillAllowed: allowed })
  expect(reply.value.kind).toBe('reject')
  expect(files.contents().has('out/new.md')).toBe(false)
})

it.each([
  [{ kind: 'file', target: 'out/new.md', text: 'Fertig' }, 'edit'],
  [{ kind: 'command', target: 'build' }, 'full']
])('wartet auf das Fenster, wenn es kurz vor der Wirkung fehlt (%j)', async (action, rights) => {
  const { service, shell, files } = setup()
  const input = execution(action, { rights })
  const reply = await service.execute({ ...input, stillAllowed: async () => false, windowGone: () => true })
  expect(reply.value).toEqual({ kind: 'reject', blockedBy: 'window' })
  expect(shell.calls).toHaveLength(0)
  expect(files.contents().has('out/new.md')).toBe(false)
})

it('unterscheidet ein Fenster, das unmittelbar vor dem Start der Shell fehlt, von einem Abbruch danach', async () => {
  let open = true
  const execute = (before: () => void) => {
    open = true
    const run = vi.fn<WorkflowExecutionShell>(async (_command, { canLaunch }) => {
      before()
      await canLaunch?.()
      open = false
      return { reason: 'cancelled' }
    })
    const service = createServiceExecutor({ files: memoryFiles({}), shell: { run } })
    const input = execution({ kind: 'command', target: 'build' }, { rights: 'full' })
    return service.execute({ ...input, stillAllowed: async () => open, windowGone: () => !open })
  }
  const closing = () => {
    open = false
  }
  expect(await execute(closing)).toEqual({ value: { kind: 'reject', blockedBy: 'window' } })
  expect(await execute(() => undefined)).toEqual({ value: { kind: 'unknown' } })
})
