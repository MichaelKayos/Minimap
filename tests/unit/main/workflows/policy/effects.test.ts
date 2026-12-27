import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, describe, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { createWorkflowRuns, createWorkflowPolicy } from '@src/main/workflows'
import { taskEffect } from '@src/shared/workflows/effects'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { WorkflowCipher } from '@src/main/ports/workflow-cipher'

const box = { x: 1, y: 1, width: 20, height: 30 }
const environment = absolutePath('/a')
const version = { id: 'def', version: 'v1' }
const cipher: WorkflowCipher = {
  seal: async (text) => ({ value: Buffer.from(text).toString('base64') }),
  open: async (text) => ({ value: Buffer.from(text, 'base64').toString() })
}
let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'policy-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))
function unwrap<T extends object>(result: T): Exclude<T, { reason: string }>
function unwrap(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function setup(settings: Record<string, unknown> = {}, protection: WorkflowCipher = cipher) {
  const data = createAppData((name) => join(folder, name))
  const runs = createWorkflowRuns(jsonWorkflows(data), environment)
  const definition: WorkflowDefinition = {
    ...version,
    name: 'Test',
    nodes: [
      { ...box, id: 's', kind: 'start' },
      {
        ...box,
        id: 'job',
        kind: 'service',
        settings: { completion: 'result', action: { kind: 'command', target: 'build' }, ...settings }
      },
      { ...box, id: 'e', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'e' }
    ]
  }
  const document = { definition, file: 'abc.published.bpmn', revision: '1', metadata: { targetNamespace: 'test' } }
  const library = { version: async () => document }
  const authority = { level: 'full' as const, fingerprint: 'one', connected: true, allowed: true, managed: true }
  const policy = createWorkflowPolicy({
    data: jsonWorkflows(data),
    runs,
    library,
    environment,
    cipher: protection,
    authority: () => authority
  })
  const command = unwrap(runs.start(definition, 'run')).commands[0]
  if (!command) throw new Error('Auftrag fehlt')
  const request = { command, checkpoint: 1, right: 'command' as const, target: 'build' }
  async function approve() {
    const { plan } = unwrap(await policy.preview(version))
    unwrap(
      await policy.approve(
        plan,
        plan.permissions.map((p) => p.key)
      )
    )
    return plan
  }
  return { policy, approve, definition, authority, document, request, runs, data, library }
}
const action = async () => ({ value: true, measured: { cost: 2, tokens: 5 } })
describe('Lokale Freigaben', () => {
  it('fordert Rechte ohne Vorwahl an und gewährt beim Öffnen nichts', async () => {
    const { policy, request } = setup({ secretRefs: ['registry'] })
    const { plan } = unwrap(await policy.preview(version))
    expect(plan.permissions).toMatchObject([
      { right: 'command', target: 'build', selected: false, nodeIds: ['job'] },
      { right: 'secret', target: 'registry', selected: false, nodeIds: ['job'] }
    ])
    expect(await policy.perform(request, action)).toEqual({ reason: 'denied' })
    expect(await policy.approve(plan, ['unknown'])).toEqual({ reason: 'denied' })
    unwrap(await policy.approve(plan, [plan.permissions[0]?.key ?? '']))
    expect(await policy.perform(request, action)).toEqual({ reason: 'denied' })
  })
  it('prüft Ziel, Profil, Verbindung, Freigabe und Fassung vor jedem Auftrag neu', async () => {
    const { policy, approve, request, authority, document } = setup()
    const plan = await approve()
    const effect = vi.fn(action)
    expect(await policy.perform({ ...request, target: 'else' }, effect)).toEqual({ reason: 'target' })
    authority.fingerprint = 'two'
    expect(await policy.perform(request, effect)).toHaveProperty('reason')
    authority.fingerprint = 'one'
    authority.connected = false
    expect(await policy.perform(request, effect)).toHaveProperty('reason')
    authority.connected = true
    authority.allowed = false
    expect(await policy.perform(request, effect)).toHaveProperty('reason')
    authority.allowed = true
    unwrap(policy.revoke(plan.file))
    expect(await policy.perform(request, effect)).toEqual({ reason: 'denied' })
    await approve()
    document.definition = { ...document.definition, name: 'Extern' }
    expect(await policy.perform(request, effect)).toEqual({ reason: 'changed' })
    expect(effect).not.toHaveBeenCalled()
  })
  it('lässt nur einen Start desselben Auftrags zu und trennt Messwerte von Schätzungen', async () => {
    const { policy, approve, request } = setup({ budget: { cost: 3, tokens: 7 } })
    await approve()
    expect(await policy.perform(request, action)).toEqual({ reason: 'budget' })
    expect(await policy.perform({ ...request, estimate: { cost: 4, tokens: 2 } }, action)).toEqual({ reason: 'budget' })
    const input = { ...request, estimate: { cost: 1, tokens: 4 } }
    const effect = vi.fn(action)
    const results = await Promise.all([policy.perform(input, effect), policy.perform(input, effect)])
    expect(results).toContainEqual({ value: true })
    expect(results).toContainEqual({ reason: 'duplicate' })
    expect(effect).toHaveBeenCalledOnce()
    expect(unwrap(policy.usage('run')).entries).toMatchObject([
      { estimate: input.estimate, measured: { cost: 2, tokens: 5 } }
    ])
  })
  it('erkennt einen veralteten Prüfpunkt und eine falsche Umgebung', async () => {
    const { policy, approve, request, runs, data, library } = setup()
    await approve()
    const other = createWorkflowPolicy({
      data: jsonWorkflows(data),
      runs,
      library,
      environment: absolutePath('/b'),
      authority: () => ({ allowed: true, level: 'full', connected: true })
    })
    expect(await other.perform(request, action)).toHaveProperty('reason')
    unwrap(runs.apply({ kind: 'pause', runId: 'run', revision: 0 }, 1))
    expect(await policy.perform(request, action)).toEqual({ reason: 'stale' })
  })
  it('gibt entschlüsselte Werte nur an genehmigte Aktionen und nie an Bericht oder Vorschau', async () => {
    const { policy, approve, request } = setup({ secretRefs: ['registry'] })
    const secret = 'privater-wert'
    unwrap(await policy.saveSecret('registry', secret))
    const plan = await approve()
    const result = await policy.perform(request, async ({ secrets }) => {
      expect(secrets.get('registry')).toBe(secret)
      return { value: secret }
    })
    expect(result).toEqual({ reason: 'sensitive' })
    expect(JSON.stringify([plan, policy.usage('run')])).not.toContain(secret)
    for (const name of [APP_FILES.workflowPolicy, APP_FILES.workflowRuns])
      expect(readFileSync(join(folder, name), 'utf8')).not.toContain(secret)
  })
  it('scheitert ohne sicheren Speicher geschlossen und wiederholt keinen unklaren Auftrag', async () => {
    const { policy, approve, request } = setup(
      {},
      { seal: async () => ({ reason: 'unavailable' }), open: async () => ({ reason: 'unavailable' }) }
    )
    expect(await policy.saveSecret('registry', 'abc')).toEqual({ reason: 'unavailable' })
    await approve()
    expect(
      await policy.perform(request, async () => {
        throw new Error('privat')
      })
    ).toEqual({ reason: 'uncertain' })
    expect(await policy.perform(request, action)).toEqual({ reason: 'duplicate' })
  })
  it('übernimmt interaktive Sessionziele und akzeptiert keine beliebige menschliche Zuweisung', () => {
    const { definition } = setup()
    const shape = { ...box, id: 'x' }
    expect(
      taskEffect(definition, { ...shape, kind: 'prompt', settings: { session: 'named', sessionName: 'abc' } })
    ).toMatchObject({ right: 'prompt', target: 'named:abc' })
    expect(taskEffect(definition, { ...shape, kind: 'human', settings: { assignee: 'human:else' } })).toHaveProperty(
      'reason'
    )
    expect(taskEffect(definition, { ...shape, kind: 'agent', agentId: 'agent:reviewer' })).toMatchObject({
      right: 'agent',
      target: 'agent:reviewer'
    })
    expect(taskEffect(definition, { ...shape, kind: 'prompt', settings: { secretRefs: ['x'] } })).toHaveProperty(
      'reason'
    )
  })

  it('prüft das Budget vor dem Entschlüsseln und berücksichtigt einen Widerruf währenddessen', async () => {
    let revoke = () => {}
    const open = vi.fn(async (text: string) => {
      revoke()
      return cipher.open(text)
    })
    const { policy, approve, request } = setup({ secretRefs: ['registry'], budget: { tokens: 2 } }, { ...cipher, open })
    unwrap(await policy.saveSecret('registry', 'abc'))
    const plan = await approve()
    const callback = vi.fn(action)
    expect(await policy.perform(request, callback)).toEqual({ reason: 'budget' })
    expect(open).not.toHaveBeenCalled()
    revoke = () => {
      unwrap(policy.revoke(plan.file))
    }
    expect(await policy.perform({ ...request, estimate: { tokens: 2 } }, callback)).toEqual({ reason: 'denied' })
    expect(open).toHaveBeenCalledOnce()
    expect(callback).not.toHaveBeenCalled()
  })
  it('berücksichtigt gemessenen Verbrauch bei einem bewussten zweiten Versuch', async () => {
    const { policy, approve, request, runs } = setup({ budget: { cost: 3 } })
    await approve()
    unwrap(await policy.perform({ ...request, estimate: { cost: 1 } }, action))
    const address = { runId: 'run', revision: 0, invocationId: request.command.invocationId }
    unwrap(runs.apply({ ...address, kind: 'fail' }, 1))
    const command = unwrap(runs.apply({ ...address, kind: 'retry', safeToRepeat: true }, 2)).commands[0]
    if (!command) throw new Error('Auftrag fehlt')
    expect(await policy.perform({ ...request, command, checkpoint: 3, estimate: { cost: 2 } }, action)).toEqual({
      reason: 'budget'
    })
  })
  it('verlangt ein verwaltetes Agentenprofil und gruppiert gleiche Ziele', async () => {
    const { policy, document, definition, authority } = setup()
    document.definition = {
      ...definition,
      nodes: [
        ...definition.nodes,
        { ...box, id: 'also', kind: 'service', settings: { action: { kind: 'command', target: 'build' } } }
      ]
    }
    expect(unwrap(await policy.preview(version)).plan.permissions[0]?.nodeIds).toEqual(['job', 'also'])
    authority.managed = false
    document.definition = {
      ...definition,
      nodes: [...definition.nodes, { ...box, id: 'agent', kind: 'agent', agentId: 'agent:reviewer' }]
    }
    expect(await policy.preview(version)).toEqual({ reason: 'profile' })
  })
})
