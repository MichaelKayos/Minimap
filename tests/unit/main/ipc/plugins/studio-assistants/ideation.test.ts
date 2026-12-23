import { allRoutes } from '../../routes/all-routes'
import { researchPool } from '@src/shared/contract/research-pool'
import { personas } from '@src/shared/contract/personas'
import { createAppData } from '@src/main/adapters/app-data'
import type { TurnInput } from '@src/shared/agent-provider'
import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { ConnectionScope } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { ideation } from '@src/shared/contract/ideation'
import { routeIdeation } from '@src/main/ipc/plugins/studio-assistants/ideation'
import { deferred } from '../../routes/terminal-route-harness'

let root: AbsolutePath
beforeEach(async () => {
  root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-ideation-'))))
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})
const request = { idea: 'Bei einem Buch die gelesene Seite markieren', research: true, designSystem: null }
function setup(waitForReply?: (signal: AbortSignal) => Promise<void>) {
  const page = fakePage(7)
  const other = fakePage(8)
  const scope = new ConnectionScope(vi.fn())
  const foreign = new ConnectionScope(vi.fn())
  const dialog = vi.fn(async () => 1)
  const env = { path: root, name: 'Test' }
  const { call } = routeHarness<Page>((router) =>
    routeIdeation(router, {
      registry: { environmentOf: () => env },
      scopeOf: (p) => (p.id === page.id ? scope : foreign),
      files: environmentFiles,
      lease: async (_, action) => action(),
      promptText: catalogueTexts('en'),
      dialog: { message: dialog },
      provider: {
        id: 'local',
        authStatus: async () => 'signed-in',
        turns: {
          async *startTurn(input, signal) {
            yield { kind: 'session-bound', sessionId: input.session.id }
            await waitForReply?.(signal)
            const body =
              input.agentId === 'studio-research'
                ? 'ungültig'
                : '<!doctype html><html><head><meta charset="utf-8"></head><body><button id="read">Lesen</button><script>read.onclick=()=>read.textContent="Gelesen"</script></body></html>'
            yield { kind: 'result', decision: { kind: 'reply', body } }
          }
        }
      }
    })
  )
  const start = async (research = true) => {
    const job = await call(ideation.start, { ...request, research }, page)
    if ('reason' in job) throw new Error(job.reason)
    return job
  }
  return { call, page, other, scope, dialog, env, start }
}

it('einmalige Freigabe je Fenster, kein zweiter Start und kein Blockieren durch eine kaputte Recherche', async () => {
  const { call, page, other, dialog, start } = setup()
  const job = await start()
  expect(dialog).toHaveBeenCalledOnce()
  expect(await call(ideation.generate, job, other)).toHaveProperty('reason')
  const [version, analysis, duplicate] = await Promise.all([
    call(ideation.generate, job, page),
    call(ideation.research, job, page),
    call(ideation.generate, job, page)
  ])
  expect(duplicate).toHaveProperty('reason')
  expect(analysis).toEqual({ reason: 'invalid' })
  expect(version).toMatchObject({ idea: request.idea })
  expect(await call(ideation.history, undefined, page)).toEqual({ versions: [version] })
  expect(await call(ideation.research, job, page)).toHaveProperty('reason')
})

it('bricht laufende Aufträge beim Schließen des Fensters ab und ignoriert verspätete Ergebnisse', async () => {
  const started = deferred<AbortSignal>()
  const finish = deferred<void>()
  const { call, page, scope, start } = setup((signal) => {
    started.resolve(signal)
    return finish.promise
  })
  const job = await start(false)
  const result = call(ideation.generate, job, page)
  const signal = await started.promise
  scope.dispose()
  expect(signal.aborted).toBe(true)
  finish.resolve()
  expect(await result).toEqual({ reason: 'cancelled' })
})

it('verweigert Starts ohne Freigabe und ungültige Zuordnungen vor einem Modellaufruf', async () => {
  const { call, page, dialog } = setup()
  dialog.mockResolvedValueOnce(0)
  expect(await call(ideation.start, request, page)).toEqual({ reason: 'denied' })
  expect(await call(ideation.start, { ...request, feedback: 'Anders' }, page)).toEqual({ reason: 'invalid' })
  expect(dialog).toHaveBeenCalledOnce()
})

it('bindet die Zustimmung an die Umgebung und den Lebenszyklus des Fensters', async () => {
  const { call, page, dialog, scope, env, start } = setup()
  const job = await start(false)
  expect(await call(ideation.research, job, page)).toHaveProperty('reason')
  await call(ideation.cancel, job, page)
  expect(await call(ideation.generate, job, page)).toHaveProperty('reason')
  const old = await start()
  env.path = absolutePath('/anderer-ordner')
  expect(await call(ideation.generate, old, page)).toHaveProperty('reason')
  dialog.mockImplementationOnce(async () => {
    scope.dispose()
    return 1
  })
  expect(await call(ideation.start, request, page)).toHaveProperty('reason')
})

it('behält den genauen Zitatabschluss bei und sendet keine lokalen Persona-Belege an den Anbieter', async () => {
  const prompts: string[] = []
  const { call } = allRoutes({
    files: environmentFiles,
    appData: createAppData((name) => join(root, name)),
    registry: { environmentOf: () => ({ name: 'Test', path: root }) },
    system: { dialog: { message: async () => 1 } },
    terminals: { withBackgroundLease: async (_id: string, work: () => Promise<unknown>) => work() },
    assistantProvider: {
      id: 'local',
      authStatus: async () => 'signed-in',
      turns: {
        async *startTurn(input: TurnInput) {
          prompts.push(input.prompt)
          yield { kind: 'session-bound', sessionId: input.session.id }
          const body =
            '<!doctype html><html><head><meta charset="utf-8"></head><body><button id="read">Lesen ' +
            prompts.length +
            '</button><script>read.onclick=()=>read.textContent="Gelesen"</script></body></html>'
          yield { kind: 'result', decision: { kind: 'reply', body } }
        }
      }
    }
  })
  const page = fakePage(7)
  const id = '00000000-0000-4000-8000-000000000033'
  const profile = { id, name: 'Mira', role: 'Lager', goal: 'Zählen', conditions: 'Lärm' }
  const saved = await call(personas.save, { environment: root, version: null, profile }, page)
  if ('reason' in saved) throw new Error(saved.reason)
  const pool = await call(
    researchPool.create,
    { environment: root, kind: 'interview', source: 'B-05', text: 'Lokal77', personaId: id },
    page
  )
  if ('reason' in pool || !pool.notes[0]) throw new Error('Quelle fehlt')
  const note = pool.notes[0].id
  const evidence = { links: { [note]: 'contradicts' as const }, assessment: 'Bewertung77', experiment: 'Testidee77' }
  const release = { origin: id, assumption: 'Braucht Zeit', confidence: 'low' as const, rationale: 'Test' }
  const published = await call(
    personas.save,
    { environment: root, version: saved.version, profile, release, evidence },
    page
  )
  if ('reason' in published || !published.history?.[1]) throw new Error('Freigabe fehlt')
  expect(await call(personas.evidence, { environment: root, id }, page)).toEqual({
    versions: { [published.history[1].id]: evidence }
  })
  async function generate(parent?: string, feedback?: string) {
    const job = await call(
      ideation.start,
      { idea: request.idea, research: false, designSystem: null, ...(parent && feedback ? { parent, feedback } : {}) },
      page
    )
    if ('reason' in job) throw new Error(job.reason)
    const version = await call(ideation.generate, job, page)
    if ('reason' in version) throw new Error(version.reason)
    return version
  }
  const first = await generate()
  const quote = ' Ändern \n'
  const second = await generate(first.id, quote)
  expect(prompts).toHaveLength(2)
  for (const marker of [note, 'B-05', 'Lokal77', 'Bewertung77', 'Testidee77', 'contradicts'])
    expect(prompts.join('')).not.toContain(marker)
  expect(prompts[1]).toContain(JSON.stringify(quote))
  expect(second.feedback).toBe(quote)
  expect(await call(ideation.history, undefined, page)).toEqual({ versions: expect.arrayContaining([second]) })
})
