import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { Failure } from '../../../../../../src/shared/failure'
import type { Session } from '../../../../../../src/shared/session'
import { useSessionsStore } from '../../../../../../src/renderer/src/stores/sessions'
import { useNoticesStore } from '../../../../../../src/renderer/src/stores/notices'
import SessionTree from '../../../../../../src/renderer/src/components/sessions/SessionTree.vue'

const NOW = Date.now()
const session = (id: string, extra: Partial<Session> = {}): Session =>
  ({
    id,
    title: `Titel ${id}`,
    status: 'ended',
    location: 'nowhere',
    lastActivity: NOW,
    archived: false,
    ...extra
  }) as Session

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
  it('archiviert jede Session der Gruppe, auch Nachkommen, eine nach der anderen', async () => {
    const { wrapper, api } = await tree(
      [
        session('live', { status: 'running', location: 'background' }),
        session('e1'),
        session('e2'),
        session('kind', { startedFrom: 'e1' })
      ],
      () => Promise.resolve({ ok: true })
    )
    const items = await openFoldMenu(wrapper)
    expect(items.map((item) => item.text())).toEqual(['Alle 3 archivieren', 'Aufklappen'])
    await items[0]!.trigger('click')
    await flushPromises()
    expect(api.sessions.archive).toHaveBeenCalledTimes(3)
    expect(new Set(api.sessions.archive.mock.calls.map(([id]) => id))).toEqual(new Set(['e1', 'kind', 'e2']))
    expect(useNoticesStore().notice).toBeUndefined()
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
