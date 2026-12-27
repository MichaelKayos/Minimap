import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { WorkContext } from '@src/shared/work-contexts/model'
import type { DeletionScope } from '@src/shared/work-contexts/deletion'
import type { LifecycleState } from '@src/shared/work-contexts/lifecycle'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import WorkContextPage from '@src/renderer/src/components/work-contexts/WorkContextPage.vue'

const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const scope: DeletionScope = {
  revision: 3,
  revisions: 3,
  milestones: 1,
  suggestions: 2,
  conflicts: 0,
  drafts: 1,
  links: 0,
  grants: 0,
  sessions: 2,
  derivations: 0,
  dependents: 1
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function editor(
  state: LifecycleState,
  removal: () => Promise<{ value: true } | { reason: 'stale' }>,
  shown: DeletionScope = scope
) {
  const context: WorkContext = {
    id,
    projectId,
    title: 'Vertraulicher Plan',
    revision: 3,
    created: 1,
    updated: 1,
    state,
    entries: [],
    conflicts: []
  }
  const { wrapper, api } = mountWithApp(WorkContextPage, {
    attach: true,
    props: { id },
    api: {
      workContexts: {
        read: () => Promise.resolve({ value: context }),
        list: () => Promise.resolve({ value: [] }),
        drafts: () => Promise.resolve({ value: [] }),
        structure: () => Promise.resolve({ value: [] }),
        access: () => Promise.resolve({ value: { sections: [], grants: [] } }),
        links: () => Promise.resolve({ value: [] })
      },
      workContextDeletion: {
        scope: () => Promise.resolve({ value: shown }),
        remove: removal
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof editor>>['wrapper']
/** Klickt den Knopf mit dem Text; steht er nicht da, erst das Zustandsmenü öffnen. */
const click = async (wrapper: Wrapper, text: string) => {
  const find = () => wrapper.findAll('button').find((one) => one.text() === text)
  if (!find()) {
    await wrapper.get('.state-toggle').trigger('click')
    await flushPromises()
  }
  const button = find()
  if (!button) throw new Error(text)
  await button.trigger('click')
  await flushPromises()
}
const dialog = (wrapper: Wrapper) => wrapper.find('.work-context-deletion')

describe('Endgültiges Löschen im Editor (M15, Ticket 72)', () => {
  it('zeigt Name und Umfang vor der Bestätigung; Abbrechen ändert nichts', async () => {
    const { wrapper, api } = await editor('active', () => Promise.resolve({ value: true }))
    await click(wrapper, 'Endgültig löschen …')
    expect(api.workContextDeletion.scope).toHaveBeenCalledWith({ id })
    const text = dialog(wrapper).text()
    expect(text).toContain('Endgültig löschen?')
    expect(text).toContain('Vertraulicher Plan')
    expect(text).toContain(
      '3 Versionen · 1 Meilenstein · 2 offene Vorschläge · 0 Verknüpfungen · 1 Entwurf · 2 Sessions · 1 abhängige Ableitung'
    )
    expect(text).toContain('Chats, Tickets, externe Dateien und Git-Verlauf bleiben bestehen.')
    expect(text).toContain('Stattdessen archivieren')
    expect(dialog(wrapper).find('.files').exists()).toBe(false)
    await click(wrapper, 'Abbrechen')
    expect(dialog(wrapper).exists()).toBe(false)
    expect(api.workContextDeletion.remove).not.toHaveBeenCalled()
  })

  it('löscht genau den gezeigten Umfang und nennt den Namen nur in der kurzen Meldung', async () => {
    const { wrapper, api } = await editor('archived', () => Promise.resolve({ value: true }))
    await click(wrapper, 'Endgültig löschen …')
    expect(dialog(wrapper).text()).not.toContain('Stattdessen archivieren')
    await click(wrapper, 'Endgültig löschen')
    expect(api.workContextDeletion.remove).toHaveBeenCalledWith({ id, scope })
    expect(dialog(wrapper).exists()).toBe(false)
    expect(useWorkContextsStore().current).toBeNull()
    const notice = useNoticesStore().items.at(-1)
    expect(notice).toMatchObject({ tone: 'success', text: '„Vertraulicher Plan“ wurde endgültig gelöscht.' })
    expect(notice?.ttl).toBeGreaterThan(0)
  })

  it('liest bei geändertem Umfang neu und verlangt eine neue Bestätigung', async () => {
    const { wrapper, api } = await editor('active', () => Promise.resolve({ reason: 'stale' }))
    await click(wrapper, 'Endgültig löschen …')
    await click(wrapper, 'Endgültig löschen')
    expect(api.workContextDeletion.scope).toHaveBeenCalledTimes(2)
    expect(dialog(wrapper).text()).toContain('Inzwischen geändert · Umfang neu geprüft')
    expect(useNoticesStore().items).toEqual([])
  })
  it('nennt exportierte Dateien, die liegen bleiben, und löscht sie nicht mit', async () => {
    const files = ['/projekt/a/.minimap/contexts/plan.md', '/projekt/b/.minimap/contexts/plan.md']
    const { wrapper, api } = await editor('active', () => Promise.resolve({ value: true }), { ...scope, files })
    await click(wrapper, 'Endgültig löschen …')
    expect(dialog(wrapper).text()).toContain('Diese 2 exportierten Dateien bleiben bestehen:')
    expect(
      dialog(wrapper)
        .findAll('.files li')
        .map((item) => item.text())
    ).toEqual(files)
    await click(wrapper, 'Endgültig löschen')
    expect(api.workContextDeletion.remove).toHaveBeenCalledWith({ id, scope: { ...scope, files } })
  })
})
