import { flushPromises } from '@vue/test-utils'
import { afterEach, it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { conversation, type NativeDraft } from '@src/shared/contract/native'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { nativeEvent } from '@src/shared/sessions/native-session'
const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const options = { model: 'demo', profile: 'read-only', effort: null }
const config = { cwd: '/repo', ...options }
const plan = { commandId: 'first', goal: 'Prüfen', phase: 'review', steps: [{ text: 'A', done: false }] }
let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
async function setup(providerId: string, existing?: object, observing = false) {
  const snapshot = {
    sessionId,
    phase: 'free',
    accountId: 'user',
    providerId,
    threadId: 'thread',
    sequence: 0,
    lastRun: null
  }
  const initial = parse(conversation, { snapshot, history: [] })
  const saveDraft = vi.fn().mockResolvedValue({ value: true })
  const start = vi.fn(async ({ commandId, prompt, options }: Pick<NativeDraft, 'commandId' | 'prompt' | 'options'>) => {
    const run = { sessionId, runId: commandId }
    const sequence = options.profile === 'approval' ? 4 : 1
    const settings = { ...config, ...options }
    return {
      value: parse(conversation, {
        snapshot: { ...snapshot, ...run, phase: 'active', config: settings, pending: [], sequence },
        history: [{ commandId, prompt, events: [{ ...run, kind: 'started', config: settings, sequence }] }]
      })
    }
  })
  const { wrapper, api } = mountWithApp(NativeChat, {
    props: { sessionId: initial.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({
          value: {
            ...initial,
            observing,
            ...(existing
              ? {
                  draft: {
                    revision: 'saved',
                    plan: existing,
                    text: '',
                    references: [],
                    quote: '',
                    items: [],
                    options
                  }
                }
              : {})
          }
        }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            models: [{ id: 'demo', efforts: [], defaultEffort: null }],
            profiles: ['read-only', 'approval'],
            features: {
              stream: 'confirmed',
              sandbox: 'confirmed',
              'command-approval': 'confirmed',
              'file-approval': 'confirmed'
            }
          }
        }),
        start,
        saveDraft
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  const draft = useNativeChatStore().draftFor(initial.snapshot.sessionId)
  async function select(key: string) {
    await wrapper.get('.access').trigger('click')
    await wrapper.get('[data-option="' + key + '"]').trigger('click')
  }
  function emit(sequence: number, event: object) {
    api.emitFor(
      'native.updated',
      sessionId,
      parse(nativeEvent, { sessionId, runId: draft.plan?.commandId, sequence, ...event })
    )
  }
  return { wrapper, draft, start, saveDraft, select, emit }
}
it.each(['claude', 'codex'])(
  'plant nur lesend, prüft die ausdrückliche Umsetzung und lässt späteren Entwurf stehen (%s)',
  async (provider) => {
    const { wrapper, draft, start, select, emit } = await setup(provider)
    await select('shell')
    await select('plan')
    expect(draft.options).toEqual(options)
    await wrapper.get('form textarea').setValue('Prüfe die Anmeldung')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ planAction: 'draft', options }))
    expect(draft.plan?.phase).toBe('drafting')
    emit(2, { kind: 'text-delta', text: '- [ ] Eins\n- [ ] Zwei' })
    emit(3, { kind: 'completed' })
    await vi.waitFor(() => expect(wrapper.findAll('.native-plan li')).toHaveLength(2))
    expect(start).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.implement').exists()).toBe(false)
    await wrapper.get('.native-plan textarea').setValue('Prüfen')
    await wrapper.get('.native-plan input').setValue(true)
    await wrapper.get('.native-plan .add-step').trigger('click')
    await wrapper.findAll('.native-plan textarea').at(-1)!.setValue('Dokumentation')
    await wrapper.get('.native-plan .later').trigger('click')
    await wrapper.get('form textarea').setValue('Danach')
    await select('shell')
    expect(start).toHaveBeenCalledTimes(1)
    await wrapper.get('.implement').trigger('click')
    await flushPromises()
    expect(start).toHaveBeenLastCalledWith(
      expect.objectContaining({
        planAction: 'implement',
        prompt: '1. Zwei\n3. Dokumentation',
        options: { ...options, profile: 'approval', shell: true }
      })
    )
    expect(draft.text).toBe('Danach')
    expect(draft.plan?.phase).toBe('implementing')
  }
)
it('unterbindet die Umsetzung bei Schreibfehler und bewahrt den Plan', async () => {
  const { wrapper, select, saveDraft, start, draft } = await setup('codex', plan)
  await vi.waitFor(() => expect(wrapper.find('.native-plan').exists()).toBe(true))
  saveDraft.mockResolvedValue({ reason: 'busy' })
  await select('approval')
  await wrapper.get('.implement').trigger('click')
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(draft.plan?.steps[0]?.text).toBe('A')
  expect(draft.plan?.phase).toBe('unconfirmed')
})
it('übernimmt keinen Plan in ein beobachtendes Fenster und sendet nichts', async () => {
  const { wrapper, start, draft, saveDraft } = await setup('claude', plan, true)
  expect(wrapper.find('.native-plan').exists()).toBe(false)
  expect(draft.plan).toBeUndefined()
  expect(wrapper.find('form').exists()).toBe(false)
  expect(start).not.toHaveBeenCalled()
  expect(saveDraft).not.toHaveBeenCalled()
})
