/**
 * Der Haupt-Teil der Assistenten des Studios am Schalter der Liste (erweiterungen/31, Kriterium 4): Vor dem ersten
 * Gebrauch zählt nichts als laufend. Ein laufender Zug eines Interviews oder eine laufende Teilaufgabe der Ideen ist
 * laufende Arbeit (`runningWorkOf` mit dem Text `closing`); abgeschaltet bricht er ab, die Antwort ist `cancelled`, und
 * nichts läuft mehr. Die Assistenten starten das Studio mit, das sie nutzen (`uses`).
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { jsonResearch } from '@src/main/adapters/app-data/research-profile'
import { randomUUID } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ideation } from '@src/shared/contract/ideation'
import { interviews, type InterviewState } from '@src/shared/contract/interviews'
import { messages } from '@src/shared/i18n/current'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { designStudioMain } from '@src/main/ipc/plugins/design-studio'
import { studioAssistantsMain } from '@src/main/ipc/plugins/studio-assistants'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { ConnectionScope, createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { fakePage } from '@tests/fakes/connection'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { routeHarness } from '@tests/support/route-harness'
import { deferred } from '../routes/terminal-route-harness'

const environment = absolutePath('/projekt')
const env = { path: environment, name: 'Projekt' }
const page = fakePage(7)
const log = { error: vi.fn(), info: vi.fn(), warn: vi.fn() }
const id = randomUUID()
const state: InterviewState = {
  interviews: [
    {
      id,
      actor: 'alex',
      values: { idea: 'Arbeit erfassen' },
      turns: [{ role: 'user', text: 'Arbeit erfassen' }],
      unsent: '',
      pending: true,
      question: '',
      key: 'idea',
      choices: [],
      notes: [],
      queued: null,
      deep: null,
      suggestion: null
    }
  ],
  defaultActor: 'alex',
  initiative: { alex: 'active', robin: 'active', sam: 'note' }
}

/** Ein Anbieter, dessen Zug wartet, bis der Test ihn frei gibt; der Abbruch kommt als Signal. */
function pausedProvider() {
  const started = deferred<AbortSignal>()
  const finish = deferred<void>()
  const provider = {
    id: 'lokal',
    authStatus: async () => 'signed-in' as const,
    turns: {
      async *startTurn(input: { session: { id: string } }, signal: AbortSignal) {
        yield { kind: 'session-bound' as const, sessionId: input.session.id }
        started.resolve(signal)
        await finish.promise
        yield { kind: 'result' as const, decision: { kind: 'reply' as const, body: '{}' } }
      }
    }
  }
  return { provider, started: started.promise, finish: () => finish.resolve() }
}

function started() {
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const capabilities = createCapabilities(() => ['design-studio', 'studio-assistants'])
  const contributions = createPluginContributions(log)
  const turn = pausedProvider()
  const scope = new ConnectionScope(vi.fn())
  const files = memoryFiles({})
  const registry = { environmentOf: () => env }
  const guests = {
    register: vi.fn(() => ({ dispose: vi.fn() })),
    studio: { checkTab: () => undefined, runCheck: vi.fn(), onHostEvent: () => ({ dispose() {} }) },
    isChat: () => false
  }
  const core = {
    // Das Studio, das die Assistenten nutzen (erweiterungen/36).
    ports: { captureStore: () => fakeCaptureStore(), studioTool: () => fakeLocalToolHost() },
    studioProfile: jsonStudio(memoryAppData().appData),
    appFiles: { file: (...parts: string[]) => absolutePath(`/daten/${parts.join('/')}`) },
    watcher: fakeFileWatcher(),
    log,
    list: { environmentSessions: async () => [] },
    terminals: {},
    platform: { id: 'linux' as const },
    cli: { listAgents: async () => [] },
    scopes: createConnectionScopes(() => {}),
    system: { dialog: {} },
    guests,
    localTools: { offerStudio: () => ({ dispose() {} }) },
    // Die Assistenten.
    assistants: {
      provider: turn.provider,
      registry,
      files,
      dialog: { message: vi.fn(async () => 1) },
      scopeOf: () => scope,
      lease: async (_: unknown, action: () => Promise<unknown>) => action(),
      // Die Prompttexte des Katalogs (cli-aufrufe/15).
      promptText: catalogueTexts('de')
    },
    research: jsonResearch(memoryAppData().appData),
    files,
    registry
  }
  const { call } = routeHarness<Page>((router) =>
    switchMainPlugins([designStudioMain, studioAssistantsMain], router, core as never, log, {
      settings,
      capabilities,
      contributions
    })
  )
  const switchTo = (state: 'on' | 'off') => settings.set('pluginSwitches', { 'studio-assistants': state })
  const work = () => contributions.runningWorkOf('studio-assistants')
  return { call, contributions, guests, turn, switchTo, work }
}

describe('Assistenten des Studios am Schalter (erweiterungen/31)', () => {
  it('vor dem ersten Gebrauch läuft nichts, und das Studio startet nicht', () => {
    const { work, guests } = started()
    expect(work()).toEqual([])
    expect(guests.register).not.toHaveBeenCalled()
  })

  it('ein laufender Zug eines Interviews fragt vor dem Abschalten und endet danach', async () => {
    const { call, work, turn, switchTo, guests } = started()
    expect(await call(interviews.save, { environment, state, revision: 0 }, page)).toEqual({ revision: 1 })
    // Die Assistenten nutzen das Studio: Es startet vor ihnen.
    expect(guests.register).toHaveBeenCalledOnce()
    const answer = call(interviews.ask, { environment, id, revision: 1 }, page)
    const signal = await turn.started
    expect(work()).toEqual([messages().studioAssistants.closing(1)])
    switchTo('off')
    expect(signal.aborted).toBe(true)
    turn.finish()
    expect(await answer).toEqual({ reason: 'cancelled' })
    expect(work()).toEqual([])
  })

  it('eine laufende Teilaufgabe der Ideen fragt vor dem Abschalten und endet danach', async () => {
    const { call, work, turn, switchTo } = started()
    const request = { idea: 'Gelesene Seite markieren', research: false, designSystem: null }
    const job = await call(ideation.start, request, page)
    if ('reason' in job) throw new Error(job.reason)
    const result = call(ideation.generate, job, page)
    const signal = await turn.started
    expect(work()).toEqual([messages().studioAssistants.closing(1)])
    switchTo('off')
    expect(signal.aborted).toBe(true)
    turn.finish()
    expect(await result).toEqual({ reason: 'cancelled' })
    expect(work()).toEqual([])
  })
})
