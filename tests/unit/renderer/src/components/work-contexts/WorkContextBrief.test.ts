import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { EntryChange, WorkContextEntry } from '@src/shared/work-contexts/entries'
import type { Grant } from '@src/shared/work-contexts/access'
import type { LifecycleState } from '@src/shared/work-contexts/lifecycle'
import { useWorkContextDraftsStore } from '@src/renderer/src/stores/work-context-drafts'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { useWorkContextStructureStore } from '@src/renderer/src/stores/work-context-structure'
import WorkContextBrief from '@src/renderer/src/components/work-contexts/WorkContextBrief.vue'
import WorkContextCreate from '@src/renderer/src/components/work-contexts/WorkContextCreate.vue'
import WorkContextGrants from '@src/renderer/src/components/work-contexts/WorkContextGrants.vue'
import WorkContextRights from '@src/renderer/src/components/work-contexts/WorkContextRights.vue'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const base = { id, projectId, title: 'Git-Leiste', revision: 1, created: 1, updated: 1, conflicts: [] }

/** Wendet Änderungen wie der Bestand an: Entfernen, Hinzufügen; jede Bestätigung eine neue Revision. */
function applied(entries: WorkContextEntry[], changes: EntryChange[]): WorkContextEntry[] {
  const removed = new Set(changes.flatMap((change) => (change.kind === 'remove' ? [change.id] : [])))
  const added = changes.flatMap((change) => (change.kind === 'add' ? [change.entry] : []))
  return [...entries.filter((entry) => !removed.has(entry.id)), ...added]
}

async function brief(entries: WorkContextEntry[] = [], state?: LifecycleState) {
  let current = { ...base, entries, ...(state && { state }) }
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mountWithApp(WorkContextBrief, {
    pinia,
    props: { id },
    api: {
      workContexts: {
        saveDraft: ({ draft }) => Promise.resolve({ value: { ...draft, saved: 9 } }),
        history: () =>
          Promise.resolve({ value: [{ revision: 1, generation: 1, origin: 'user' as const, created: Date.now() }] }),
        milestones: () => Promise.resolve({ value: [{ revision: 1, name: 'Start', created: 1 }] }),
        update: ({ changes }) => {
          current = { ...current, revision: current.revision + 1, entries: applied(current.entries, changes) }
          return Promise.resolve({ value: current })
        }
      }
    }
  })
  useWorkContextsStore().show(current)
  await flushPromises()
  return mounted
}

describe('Kurzansicht im rechten Bereich (M15, Ticket 54)', () => {
  it('nennt Reviews als Zahl und die letzten Änderungen mit Meilenstein', async () => {
    const { wrapper } = await brief()
    const recent = wrapper.get('.recent')
    expect(recent.get('.counts').text()).toBe('Reviews 0')
    expect(recent.text()).toContain('Letzte Änderungen')
    expect(recent.findAll('li').map((row) => row.get('strong').text())).toEqual(['Version 1'])
    expect(recent.get('.milestone').text()).toBe('Start')
  })

  it('ohne Aufgaben „Noch keine Aufgaben“ ohne Balken; die erste Aufgabe mit Priorität stimmt danach im Zähler', async () => {
    const { wrapper, api } = await brief()
    expect(wrapper.text()).toContain('Noch keine Aufgaben')
    expect(wrapper.find('progress').exists()).toBe(false)
    await wrapper.get('button.add-task').trigger('click')
    await wrapper.get('form input[type="text"]').setValue('Tests ergänzen')
    await wrapper.get('form select').setValue('1')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.workContexts.update).toHaveBeenCalledWith(
      expect.objectContaining({
        id,
        base: 1,
        changes: [{ kind: 'add', entry: expect.objectContaining({ section: 'open-tasks', text: 'P1 Tests ergänzen' }) }]
      })
    )
    expect(wrapper.text()).toContain('0 von 1 erledigt')
    expect(wrapper.get('progress').attributes()).toMatchObject({ value: '0', max: '1' })
    expect(wrapper.get('.priority').text()).toBe('P1')
    expect(wrapper.text()).not.toContain('Noch keine Aufgaben')
  })

  it('erledigt eine Aufgabe über das Kästchen; der Zähler folgt dem bestätigten Inhalt', async () => {
    const open = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'open-tasks', text: 'P0 Doku' }
    const { wrapper, api } = await brief([open])
    expect(wrapper.text()).toContain('0 von 1 erledigt')
    await wrapper.get('input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(api.workContexts.update).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('1 von 1 erledigt')
  })

  it('zählt Aufgaben eines ungesicherten Entwurfs nicht mit', async () => {
    const { wrapper, api } = await brief()
    const draft = { kind: 'add' as const, entry: { id: crypto.randomUUID(), section: 'open-tasks', text: 'Entwurf' } }
    useWorkContextDraftsStore().change(id, 1, draft)
    // Der Entwurf wird gesichert, bleibt aber Entwurf.
    await vi.waitFor(() => expect(api.workContexts.saveDraft).toHaveBeenCalled())
    await flushPromises()
    expect(wrapper.text()).toContain('Noch keine Aufgaben')
    expect(wrapper.find('progress').exists()).toBe(false)
  })

  it.each(['completed', 'archived'] as const)(
    'bietet bei %s weder Anlegen noch Abhaken an und nennt „Nur lesbar“',
    async (state) => {
      const open = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'open-tasks', text: 'P0 Doku' }
      const { wrapper, api } = await brief([open], state)
      expect(wrapper.find('button.add-task').exists()).toBe(false)
      expect(wrapper.get('input[type="checkbox"]').attributes('disabled')).toBeDefined()
      expect(wrapper.get('.locked').text()).toBe('Nur lesbar')
      await wrapper.get('input[type="checkbox"]').trigger('change')
      await flushPromises()
      expect(api.workContexts.update).not.toHaveBeenCalled()
    }
  )

  it('lässt den Nutzer bei pausiertem Stand weiter Aufgaben anlegen und nennt eine Ablehnung als Wort', async () => {
    const { wrapper, api } = await brief([], 'paused')
    expect(wrapper.find('.locked').exists()).toBe(false)
    api.workContexts.update.mockResolvedValueOnce({ reason: 'denied', cause: 'closed' })
    await wrapper.get('button.add-task').trigger('click')
    await wrapper.get('form input[type="text"]').setValue('Tests ergänzen')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Kein Zugriff')
  })
})

describe('Anlegen mit Vorlage (M15, Ticket 54)', () => {
  it('schickt Vorlage und Ziel mit dem Namen', async () => {
    const { wrapper, api } = mountWithApp(WorkContextCreate, {
      api: { workContexts: { create: ({ title, entries }) => Promise.resolve({ value: { ...base, title, entries } }) } }
    })
    await wrapper.get('input[type="text"]').setValue('Fehler im Export')
    await wrapper.get('select').setValue('bugfix')
    await wrapper.get('textarea').setValue('Export bricht ab')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.workContexts.create).toHaveBeenCalledWith({
      operationId: expect.any(String),
      title: 'Fehler im Export',
      template: 'bugfix',
      entries: [{ id: expect.any(String), section: 'goal', text: 'Export bricht ab' }]
    })
    expect(wrapper.emitted('created')).toEqual([[id]])
  })
})

describe('Freigaben und Rechte (M15, Ticket 54)', () => {
  const grant = (gid: string, scope: Grant['scope'], account: string): Grant => ({
    id: gid,
    scope,
    use: 'target',
    agent: 'codex',
    account,
    created: 1,
    ...(scope === 'session' && { session: 's1', instance: 'codex' })
  })
  const session = '11111111-1111-4111-8111-111111111111'
  const durable = '22222222-2222-4222-8222-222222222222'

  it('zeigt Sessionfreigaben und Dauerrechte je Konto und widerruft jede einzeln', async () => {
    const grants = [grant(session, 'session', 'konto-a'), grant(durable, 'durable', 'konto-a')]
    const { wrapper, api } = mountWithApp(WorkContextGrants, {
      props: { id },
      api: {
        workContexts: {
          revoke: ({ grantId }) =>
            Promise.resolve({ value: { ...grants.find((item) => item.id === grantId)!, revoked: 9 } }),
          access: () =>
            Promise.resolve({ value: { sections: [], grants: [{ ...grants[0]!, revoked: 9 }, grants[1]!] } })
        }
      }
    })
    useWorkContextStructureStore().access = { [id]: { sections: [], grants } }
    await flushPromises()
    expect(wrapper.get('[data-scope="session"]').text()).toContain('codex · konto-a')
    expect(wrapper.get('[data-scope="durable"]').text()).toContain('codex · konto-a')
    await wrapper.get('[data-scope="session"] button').trigger('click')
    await flushPromises()
    expect(api.workContexts.revoke).toHaveBeenCalledWith({ id, grantId: session })
    expect(wrapper.get('[data-scope="session"]').text()).toContain('Widerrufen')
    expect(wrapper.find('[data-scope="session"] button').exists()).toBe(false)
    expect(wrapper.get('[data-scope="durable"]').text()).toContain('Aktiv')
    expect(wrapper.find('[data-scope="durable"] button').exists()).toBe(true)
  })

  it('erteilt aus einer Sessionfreigabe ein Dauerrecht zum Lesen für Agent und Konto (51.2, 54.4)', async () => {
    const grants = [grant(session, 'session', 'konto-a')]
    const lasting = { ...grant(durable, 'durable', 'konto-a'), use: 'source' as const }
    const { wrapper, api } = mountWithApp(WorkContextGrants, {
      props: { id },
      api: {
        workContexts: {
          grant: () => Promise.resolve({ value: lasting }),
          access: () => Promise.resolve({ value: { sections: [], grants: [...grants, lasting] } })
        }
      }
    })
    useWorkContextStructureStore().access = { [id]: { sections: [], grants } }
    await flushPromises()
    const last = wrapper
      .findAll('[data-scope="session"] button')
      .find((item) => item.text() === 'Dauerhaft lesen erlauben')
    await last?.trigger('click')
    await flushPromises()
    expect(api.workContexts.grant).toHaveBeenCalledWith({ id, session: 's1', scope: 'durable', use: 'source' })
    expect(wrapper.get('[data-scope="durable"]').text()).toContain('codex · konto-a')
    // Mit aktivem Dauerrecht wird es nicht erneut angeboten.
    expect(wrapper.text()).not.toContain('Dauerhaft lesen erlauben')
  })

  it('„Bearbeiten“ wählen lässt die Bestätigung stehen; die Rechte bleiben getrennt von den Freigaben', async () => {
    const right = { section: 'goal', role: 'suggest' as const, confirm: true, export: true }
    const { wrapper, api } = mountWithApp(WorkContextRights, {
      props: { id, keys: [] },
      api: {
        workContexts: {
          setSectionRight: ({ right: next }) => Promise.resolve({ value: { sections: [next], grants: [] } })
        }
      }
    })
    const store = useWorkContextStructureStore()
    store.layouts = { [id]: [{ section: 'goal', kind: 'goal', hidden: false, base: true }] }
    store.access = { [id]: { sections: [right], grants: [] } }
    await flushPromises()
    await wrapper.get('select').setValue('edit')
    await flushPromises()
    expect(api.workContexts.setSectionRight).toHaveBeenCalledWith({ id, right: { ...right, role: 'edit' } })
    expect(api.workContexts.revoke).not.toHaveBeenCalled()
    const confirm = wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')[0]!
    expect(confirm.element.checked).toBe(true)
    expect(confirm.element.disabled).toBe(false)
  })
})
