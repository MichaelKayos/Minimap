import { jsonResearch } from '@src/main/adapters/app-data/research-profile'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi, beforeEach, afterEach } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import * as v from 'valibot'
import {
  interviewReply,
  interviewState,
  interviews,
  type InterviewState,
  type Interview
} from '@src/shared/contract/interviews'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { ConnectionScope } from '@src/main/page/connection-scope'
import { routeInterviews } from '@src/main/ipc/plugins/studio-assistants/interviews'
import { deferred } from '../../routes/terminal-route-harness'

const empty: InterviewState = {
  interviews: [],
  defaultActor: 'alex',
  initiative: { alex: 'active', robin: 'active', sam: 'note' }
}
const id = randomUUID()
const talk: Interview = {
  id,
  actor: 'alex',
  values: { idea: 'Arbeit erfassen' },
  turns: [{ role: 'user', text: 'Arbeit erfassen' }],
  unsent: 'Geheim-Marker-Offene-Antwort',
  pending: true,
  question: '',
  key: 'idea',
  choices: [],
  notes: [],
  queued: null,
  deep: null,
  suggestion: null
}
const state: InterviewState = { ...empty, interviews: [talk] }
const response = { text: 'Hypothese', question: 'Welche Richtung?', key: 'direction', notes: [], choices: ['A', 'B'] }
const page = fakePage(7)
let home: string
beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'studio-interviews-'))
})
afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

function setup(providerId = 'first', pause?: (signal: AbortSignal) => Promise<void>) {
  const data = createAppData((name) => join(home, name))
  const environment = absolutePath(join(home, 'projekt'))
  const env = { path: environment, name: 'Test' }
  const scope = new ConnectionScope(vi.fn())
  const message = vi.fn(async () => 1)
  const calls: string[] = []
  const { call } = routeHarness<Page>((router) =>
    routeInterviews(
      router,
      {
        scopeOf: () => scope,
        registry: { environmentOf: () => env },
        lease: async (_, action) => action(),
        promptText: catalogueTexts('en'),
        dialog: { message },
        provider: {
          id: providerId,
          authStatus: async () => 'signed-in',
          turns: {
            async *startTurn(input, signal) {
              calls.push(input.prompt)
              yield { kind: 'session-bound', sessionId: input.session.id }
              await pause?.(signal)
              yield { kind: 'result', decision: { kind: 'reply', body: JSON.stringify(response) } }
            }
          }
        }
      },
      jsonResearch(data)
    )
  )
  const ask = (revision = 1) => call(interviews.ask, { id, environment, revision }, page)
  const save = (value = state, revision = 0) => call(interviews.save, { environment, state: value, revision }, page)
  const load = () => call(interviews.load, { environment: env.path }, page)
  return { ask, save, load, env, scope, message, calls, call, environment }
}

it('prüft Actor und Eigeninitiative und lehnt fremde Felder und doppelte Interviews ab', () => {
  expect(v.is(interviewState, empty)).toBe(true)
  expect(v.is(interviewState, { ...empty, defaultActor: 'unknown' })).toBe(false)
  expect(v.is(interviewState, { ...empty, approved: true })).toBe(false)
  expect(v.is(interviewState, { ...empty, interviews: [talk, talk] })).toBe(false)
})

it('erhält lokale Gespräche bei Ablehnung und trennt Ordner und Anbieter über Neustarts', async () => {
  const app = setup()
  expect(await app.load()).toEqual({ state: empty, revision: 0 })
  expect(await app.save()).toEqual({ revision: 1 })
  app.message.mockResolvedValueOnce(0)
  expect(await app.ask()).toEqual({ reason: 'denied' })
  expect(app.calls).toEqual([])
  expect(await app.load()).toEqual({ state, revision: 1 })
  expect(await app.ask()).toEqual({ reply: response })
  expect(app.calls[0]).not.toContain(talk.unsent)
  const second = setup()
  expect(await second.ask()).toEqual({ reply: response })
  expect(second.message).not.toHaveBeenCalled()
  const other = setup('second')
  expect(await other.ask()).toEqual({ reply: response })
  expect(other.message).toHaveBeenCalledOnce()
  app.env.path = absolutePath(join(home, 'anderer Ordner'))
  expect(await app.load()).toEqual({ state: empty, revision: 0 })
  expect(await app.save()).toEqual({ reason: 'unavailable' })
  expect(await app.ask()).toEqual({ reason: 'unavailable' })
})

it('verhindert veraltetes Speichern und erkennt fremden Stand während der Freigabe', async () => {
  const app = setup()
  await app.save()
  expect(await app.save()).toEqual({ reason: 'conflict' })
  app.message.mockImplementationOnce(async () => {
    await app.save(empty, 1)
    return 1
  })
  expect(await app.ask()).toEqual({ reason: 'conflict' })
  expect(app.calls).toEqual([])
  expect(await app.ask(2)).toEqual({ reason: 'invalid' })
})

it('überschreibt beschädigte Daten nicht', async () => {
  const app = setup()
  const file = join(home, APP_FILES.interviews)
  await writeFile(file, '{')
  expect(await app.save()).toEqual({ reason: 'corrupt' })
  expect(await readFile(file, 'utf8')).toBe('{')
})

it('unterbindet Parallelaufrufe und verwirft die Antwort nach dem Schließen', async () => {
  const started = deferred<AbortSignal>()
  const finish = deferred<void>()
  const app = setup('first', (signal) => {
    started.resolve(signal)
    return finish.promise
  })
  await app.save()
  const pending = app.ask()
  const signal = await started.promise
  expect(await app.ask()).toEqual({ reason: 'busy' })
  app.scope.dispose()
  expect(signal.aborted).toBe(true)
  finish.resolve()
  expect(await pending).toEqual({ reason: 'cancelled' })
})

it('prüft den Entwurf auf Nachfrage mit derselben Freigabe und ohne ungesendete Antwort', async () => {
  const app = setup()
  await app.save()
  await app.ask()
  const critique = (revision: number) =>
    app.call(interviews.ask, { id, environment: app.environment, revision, critique: true }, page)
  expect(await critique(1)).toEqual({ reason: 'invalid' })
  await app.save({ ...state, interviews: [{ ...talk, pending: false }] }, 1)
  expect(await critique(2)).toEqual({ reply: response })
  expect(app.message).toHaveBeenCalledOnce()
  expect(app.calls[1]).toContain('Explicit critique request')
  expect(app.calls[1]).not.toContain(talk.unsent)
})

it('begrenzt Modellantworten auf offene Themen und sichtbare fachliche Hinweise', () => {
  const note = { kind: 'blind', key: 'idea', question: 'Was fehlt?', text: 'Kontext', hidden: false }
  expect(v.is(interviewReply, { ...response, notes: [note] })).toBe(true)
  for (const key of ['idea', 'title']) expect(v.is(interviewReply, { ...response, key })).toBe(false)
  for (const change of [{ hidden: true }, { kind: 'change' }, { key: 'title' }])
    expect(v.is(interviewReply, { ...response, notes: [{ ...note, ...change }] })).toBe(false)
})
