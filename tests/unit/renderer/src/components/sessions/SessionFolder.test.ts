import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { conversation } from '@src/shared/contract/native'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useCheckoutSelectionStore } from '@src/renderer/src/stores/checkout-selection'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useGitBranchStore } from '@src/renderer/src/stores/git-branch'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

// D51 (Ticket 75): Am Eingabefeld steht die Arbeitskopie der Session, bei Abweichung zusätzlich die aktuelle.

const ROOT = '/repo'
const TREE = '/repo.worktrees/git-panel'
const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const base = {
  sessionId,
  providerId: 'fake',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
}
const config = { cwd: ROOT, model: 'm', effort: null, profile: 'read-only' }
const initial = v.parse(conversation, { snapshot: base, history: [] })
const running = v.parse(conversation, {
  snapshot: { ...base, phase: 'active', runId: 'run', config, pending: [], sequence: 1 },
  history: [{ commandId: '1', prompt: 'Start', events: [] }]
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function chat(cwd: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: ROOT }
  const start = vi.fn().mockResolvedValue({ value: running })
  const { wrapper, api } = mountWithApp(NativeChat, {
    pinia,
    attach: true,
    props: { sessionId: sid(sessionId), title: 'Test', cwd },
    api: {
      host: { id: 'linux' },
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: initial }),
        start,
        capabilities: vi.fn().mockResolvedValue({
          value: {
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only'],
            features: { stream: 'confirmed' },
            version: '1'
          }
        })
      }
    }
  })
  mounted = wrapper
  useWorktreesStore().worktrees = [
    {
      path: TREE,
      branch: 'feature/git-panel',
      base: 'main',
      owner: { kind: 'none' },
      state: { kind: 'clean' },
      since: 1
    }
  ]
  useGitBranchStore().branch = 'main'
  await flushPromises()
  return { wrapper, api, start }
}
const label = (wrapper: Awaited<ReturnType<typeof chat>>['wrapper']) =>
  wrapper.get('.session-folder').text().replace(/\s+/g, ' ')

describe('D51: Sessionarbeitskopie und aktuelle Arbeitskopie am Eingabefeld (Ticket 75)', () => {
  it('Chat aus der Vorschau von main bei gewähltem feature/git-panel: beide bleiben sichtbar, nichts wechselt', async () => {
    const { wrapper, api, start } = await chat(ROOT)
    const selection = useCheckoutSelectionStore()
    selection.choose(TREE)
    await flushPromises()
    expect(label(wrapper)).toBe('Session in main · Aktuelle Arbeitskopie: feature/git-panel')
    const field = wrapper.get('textarea')
    await field.setValue('Start')
    await field.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(start).toHaveBeenCalledOnce()
    expect(label(wrapper)).toBe('Session in main · Aktuelle Arbeitskopie: feature/git-panel')
    expect(selection.current).toBe(TREE)
    expect(useGitBranchStore().branch).toBe('main')
    expect(api.gitActions.run).not.toHaveBeenCalled()
  })

  it('nennt nur das Ziel, wenn es die aktuelle Arbeitskopie ist', async () => {
    const { wrapper } = await chat(TREE)
    expect(label(wrapper)).toBe('Session in feature/git-panel · Aktuelle Arbeitskopie: main')
    useCheckoutSelectionStore().choose(TREE)
    await flushPromises()
    expect(label(wrapper)).toBe('Session in feature/git-panel')
    expect(wrapper.get('.session-folder').classes()).not.toContain('differs')
  })
})
