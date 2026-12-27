import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Failure } from '@src/shared/failure'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'
import { session as buildSession } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'
import { native } from '@src/shared/contract/native'

const AGENT = 'c80d23f9-41e1-46e6-9375-bdf46fff93be'

const NOW = Date.now()
const session = (id: string, extra: Partial<Session> = {}): Session =>
  buildSession({
    id,
    title: `Titel ${id}`,
    status: 'ended',
    location: 'nowhere',
    lastActivity: NOW,
    ...extra
  })

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

type Archive = (sessionId: string) => Promise<{ ok: true } | { ok: false; failure: Failure }>

async function tree(sessions: Session[], archive: Archive) {
  const { wrapper, api } = mountWithApp(SessionTree, { attach: true, api: { sessions: { archive } } })
  mounted = wrapper
  useSessionsStore().sessions = sessions
  await flushPromises()
  return { wrapper, api }
}

async function openFoldMenu(wrapper: VueWrapper) {
  await wrapper.get('[data-key="fold:f:loose"]').trigger('contextmenu')
  return wrapper.findAll('[role="menuitem"]')
}

describe('SessionTree: „Alle archivieren“ auf „n beendet“', () => {
  // native-agent-sessions/81: Agenten-Sessions haben ein eigenes Archiv; der Store wählt die Route.
  it('archiviert eine beendete Agenten-Session einzeln und mit „Alle archivieren“ über ihr eigenes Archiv', async () => {
    const { wrapper, api } = await tree(
      [session(AGENT, { kind: 'native' }), session('live-agent', { kind: 'native', status: 'free', location: 'app' })],
      async () => ({ ok: true })
    )
    api.answer(native.archive, () => ({ value: true }))
    const fold = await openFoldMenu(wrapper)
    expect(fold.map((item) => item.text())).toEqual(['1 Session archivieren', 'Aufklappen'])
    await fold[0]!.trigger('click')
    await flushPromises()
    expect(api.native.archive).toHaveBeenCalledExactlyOnceWith(AGENT)
    expect(api.sessions.archive).not.toHaveBeenCalled()
    await openFoldMenu(wrapper)
    await wrapper.findAll('[role="menuitem"]').at(-1)!.trigger('click')
    await flushPromises()
    await wrapper.get(`[data-key="s:${AGENT}"]`).trigger('contextmenu')
    const single = wrapper.findAll('[role="menuitem"]').find((item) => item.text() === 'Archivieren')
    await single!.trigger('click')
    await flushPromises()
    expect(api.native.archive).toHaveBeenCalledTimes(2)
    await wrapper.get('[data-key="s:live-agent"]').trigger('contextmenu')
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).not.toContain('Archivieren')
  })
  it('archiviert jede Session der Gruppe, auch Nachkommen, eine nach der anderen', async () => {
    const { wrapper, api } = await tree(
      [
        session('live', { status: 'running', location: 'background' }),
        session('e1'),
        session('e2'),
        session(AGENT, { kind: 'native' }),
        session('kind', { startedFrom: sid('e1') })
      ],
      () => Promise.resolve({ ok: true })
    )
    api.answer(native.archive, () => ({ value: true }))
    const items = await openFoldMenu(wrapper)
    expect(items.map((item) => item.text())).toEqual(['Alle 4 archivieren', 'Aufklappen'])
    await items[0]!.trigger('click')
    await flushPromises()
    expect(api.sessions.archive).toHaveBeenCalledTimes(3)
    expect(new Set(api.sessions.archive.mock.calls.map(([id]) => id))).toEqual(new Set(['e1', 'kind', 'e2']))
    expect(api.native.archive).toHaveBeenCalledExactlyOnceWith(AGENT)
    expect(useNoticesStore().notice).toBeUndefined()
  })

  it('zeigt Kreis und „wird archiviert …“ an „n beendet“, solange archiviert wird', async () => {
    let finish: () => void = () => undefined
    const { wrapper } = await tree(
      [session('e1')],
      () => new Promise((resolve) => (finish = () => resolve({ ok: true })))
    )
    await (await openFoldMenu(wrapper))[0]!.trigger('click')
    await flushPromises()
    const fold = wrapper.get('[data-key="fold:f:loose"]')
    expect(fold.attributes('aria-busy')).toBe('true')
    expect(fold.attributes('aria-label')).toBe('1 beendete Session, wird archiviert …')
    expect(fold.find('.spinner').exists()).toBe(true)
    expect(fold.text()).toContain('wird archiviert …')
    finish()
    await flushPromises()
    expect(wrapper.find('[data-key="fold:f:loose"] .spinner').exists()).toBe(false)
  })

  it('zeigt Kreis und „wird archiviert …“ an einer einzelnen Session, solange sie archiviert wird', async () => {
    let finish: () => void = () => undefined
    const { wrapper } = await tree(
      [session('e1'), session('e2')],
      () => new Promise((resolve) => (finish = () => resolve({ ok: true })))
    )
    await (await openFoldMenu(wrapper)).at(-1)!.trigger('click')
    await flushPromises()
    await wrapper.get('[data-key="s:e1"]').trigger('contextmenu')
    const archive = wrapper.findAll('[role="menuitem"]').find((item) => item.text() === 'Archivieren')
    await archive!.trigger('click')
    await flushPromises()
    const row = wrapper.get('[data-key="s:e1"]')
    expect(row.attributes('aria-busy')).toBe('true')
    expect(row.attributes('aria-label')).toContain('wird archiviert …')
    expect(row.find('.spinner').exists()).toBe(true)
    expect(wrapper.get('[data-key="s:e2"]').attributes('aria-busy')).toBeUndefined()
    finish()
    await flushPromises()
    expect(wrapper.find('[data-key="s:e1"] .spinner').exists()).toBe(false)
  })

  it('zeigt „wird fortgesetzt …“ an einer Session, solange sie fortgesetzt wird', async () => {
    const { wrapper } = await tree([session('e1')], () => Promise.resolve({ ok: true }))
    await (await openFoldMenu(wrapper)).at(-1)!.trigger('click')
    await flushPromises()
    useTerminalsStore().resuming.add(sid('e1'))
    await flushPromises()
    const row = wrapper.get('[data-key="s:e1"]')
    expect(row.text()).toContain('wird fortgesetzt …')
    expect(row.find('.spinner').exists()).toBe(true)
  })

  it('meldet Fehlschläge am Ende in einem Hinweis', async () => {
    const { wrapper } = await tree([session('e1'), session('e2'), session('e3')], (id) =>
      Promise.resolve(id === 'e2' ? { ok: false, failure: { message: 'gesperrt' } as Failure } : { ok: true })
    )
    await (await openFoldMenu(wrapper))[0]!.trigger('click')
    await flushPromises()
    expect(useNoticesStore().notice?.text).toBe('1 von 3 Sessions ließen sich nicht archivieren: gesperrt')
  })
})

describe('SessionTree: Sessions eines entfernten Worktrees (worktree-management/11, Q18)', () => {
  it('stehen unter „n beendet“ mit „Worktree entfernt“; „Fortsetzen“ ist gesperrt', async () => {
    const { wrapper } = await tree([session('weg', { worktreeRemoved: true })], () => Promise.resolve({ ok: true }))
    const fold = await openFoldMenu(wrapper)
    await fold.find((item) => item.text() === 'Aufklappen')!.trigger('click')
    await flushPromises()
    const row = wrapper.get('[data-key="s:weg"]')
    expect(row.text()).toContain('Worktree entfernt')
    await row.trigger('contextmenu')
    const resume = wrapper.findAll('[role="menuitem"]').find((item) => item.text().startsWith('Fortsetzen'))!
    expect(resume.attributes('aria-disabled')).toBe('true')
  })
})

describe('SessionTree: Sessions des Autopiloten (always-on-agents/06, Q17)', () => {
  it('tragen hinter dem Titel leise „automatisch“, auch im Namen der Zeile', async () => {
    const { wrapper } = await tree(
      [session('auto', { status: 'running', location: 'background', automatic: true })],
      () => Promise.resolve({ ok: true })
    )
    const row = wrapper.get('[data-key="s:auto"]')
    expect(row.get('.in-field-label').text()).toBe('· automatisch')
    expect(row.attributes('aria-label')).toContain('automatisch')
  })
})
