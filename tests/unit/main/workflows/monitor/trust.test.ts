import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { absolutePath } from '@src/shared/brands'
import { createRunMonitor } from '@src/main/workflows'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { WorkflowCipher } from '@src/main/ports/workflow-cipher'
import { emptyListing } from '@tests/fakes/workflow-library'

const shape = { x: 1, y: 1, width: 20, height: 30 }
const secret = 'privater-Testwert-17'
let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'workflow-trust-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))
const cipher: WorkflowCipher = {
  seal: async (text) => ({ value: Buffer.from(text).toString('base64') }),
  open: async (text) => ({ value: Buffer.from(text, 'base64').toString() })
}
function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function definition(id: string, watched: string, target: string, kind = 'ticket'): WorkflowDefinition {
  const action = { kind, target, ...(kind === 'ticket' && { text: 'Fertig' }) }
  return {
    id,
    version: 'v1',
    name: id,
    settings: { startFields: [{ name: 'note', type: 'string' }] },
    nodes: [
      { ...shape, id: 'start', kind: 'start', settings: { trigger: { kind: 'file', path: watched } } },
      { ...shape, id: 'job', kind: 'service', settings: { completion: 'result', action } },
      { ...shape, id: 'end', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'end' }
    ]
  }
}

function setup() {
  const data = createAppData((name) => join(directory, name))
  const a = '.scratch/demo/issues/01-a.md'
  const b = '.scratch/demo/issues/02-b.md'
  const docs = [
    definition('first', a, b),
    definition('second', b, a),
    definition('shell', a, 'npm run build', 'command')
  ]
  let file = 'first-original'
  const execute = vi.fn(async () => ({
    value: { kind: 'complete' as const, outputs: { result: 'Details ' + secret } }
  }))
  const fresh = (storage: WorkflowCipher = cipher) =>
    createRunMonitor({
      claimTicket: freeTickets,
      data: jsonWorkflows(data),
      environment: absolutePath('/projekt'),
      cipher: storage,
      library: {
        list: emptyListing,
        version: async ({ id }) => {
          const definition = docs.find((doc) => doc.id === id)
          return definition
            ? { definition, file: id === 'first' ? file : id, metadata: { targetNamespace: 'test' }, revision: '1' }
            : { reason: 'missing', entry: id }
        }
      },
      executors: [{ available: () => true, execute }],
      authority: () => ({ allowed: true, level: 'full', connected: true }),
      changed: vi.fn(),
      triggers: { now: Date.now, read: async () => 'initial' }
    })
  const monitor = fresh()
  async function input(id: string) {
    const { plan } = value(await monitor.preview({ id, version: 'v1' }))
    return { plan, keys: plan.permissions.map((p) => p.key), values: {} }
  }
  return {
    monitor,
    fresh,
    input,
    execute,
    docs,
    swap: () => {
      file = 'first-replaced'
    }
  }
}
it('verweigert den Zyklus zweier Auslöser auch nach Neustart', async () => {
  const { monitor, input, fresh } = setup()
  value(await monitor.triggers.activate(await input('first')))
  const result = await fresh().triggers.activate(await input('second'))
  expect(result).toEqual({ reason: 'loop' })
  expect(value(monitor.triggers.status()).entries).toHaveLength(1)
})
it('lässt bei zeitgleicher Anmeldung keinen Zyklus und keine undurchsichtigen Schreibziele zu', async () => {
  const { monitor, input } = setup()
  expect(await monitor.triggers.activate(await input('shell'))).toEqual({ reason: 'loop' })
  const plans = await Promise.all([input('first'), input('second')])
  await Promise.all(plans.map((p) => monitor.triggers.activate(p)))
  expect(value(monitor.triggers.status()).entries).toHaveLength(1)
})
it('erkennt beim Öffnen der Vorschau dieselbe Versionsnummer unter anderem Dateinamen', async () => {
  const { monitor, input, swap } = setup()
  const selected = await input('first')
  swap()
  expect(await monitor.preview(selected.plan)).toEqual({ reason: 'changed' })
  expect(await monitor.start(selected)).toEqual({ reason: 'changed' })
  expect(await monitor.triggers.activate(selected)).toEqual({ reason: 'changed' })
})
it('blockiert lokal gespeicherte Geheimnisse auch in freien Startwerten, Text und Ergebnissen', async () => {
  const { monitor, input, docs, fresh, execute } = setup()
  value(await monitor.saveSecret('key', secret))
  const request = await input('first')
  const tainted = { ...request, values: { 'start.note': 'Text ' + secret + ' danach' } }
  expect(await monitor.start(tainted)).toEqual({ reason: 'sensitive' })
  const restarted = fresh()
  expect(await restarted.start(tainted)).toEqual({ reason: 'sensitive' })
  expect(execute).not.toHaveBeenCalled()
  expect(existsSync(join(directory, APP_FILES.workflowRuns))).toBe(false)
  const first = docs[0]!
  first.name = 'Freitext ' + secret
  expect(await restarted.preview(request.plan)).toEqual({ reason: 'sensitive' })
  first.name = 'first'
  value(await restarted.start(request))
  await vi.waitFor(() =>
    expect(value(restarted.list()).items[0]?.run.checkpoints.at(-1)?.state.pending[0]?.status).toBe('unknown')
  )
  expect(readFileSync(join(directory, APP_FILES.workflowRuns), 'utf8')).not.toContain(secret)
  expect(readFileSync(join(directory, APP_FILES.workflowPolicy), 'utf8')).not.toContain(secret)
  expect(JSON.stringify(restarted.list())).not.toContain(secret)
})

it('verweigert Berichte und Eingaben, wenn der sichere Speicher nach Neustart fehlt', async () => {
  const { monitor, input, fresh } = setup()
  const selected = await input('first')
  value(await monitor.saveSecret('key', secret))
  const locked = fresh({ ...cipher, open: async () => ({ reason: 'unavailable' }) })
  expect(await locked.start(selected)).toEqual({ reason: 'unavailable' })
  expect(locked.list()).toEqual({ reason: 'unavailable' })
})
it('erkennt einen eingebetteten Wert in einer Antwort einschließlich Sonderzeichen', async () => {
  const { monitor } = setup()
  const credential = 'Sonderzeichen-🍀-42'
  value(await monitor.saveSecret('key', credential))
  expect(
    await monitor.control({
      kind: 'answer',
      runId: 'demo',
      sequence: 1,
      invocationId: 1,
      questionId: 'q',
      answer: 'Text ' + credential + ' hier'
    })
  ).toEqual({ reason: 'sensitive' })
})
