import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SessionSources from '@src/renderer/src/components/work-contexts/SessionSources.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import type { Session } from '@src/shared/session'
import { selected, sourceDigest, type SourcePreview, type SourcesView } from '@src/shared/work-contexts/sources'
import { mountWithApp } from '@tests/unit/mount'

// Wissensquellen einer Session (M15, Ticket 63; Clickdummy Weg 04).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const own = 'a0000000-0000-4000-8000-000000000001'
const other = 'a0000000-0000-4000-8000-000000000002'
const b = 'b0000000-0000-4000-8000-000000000001'
const c = 'c0000000-0000-4000-8000-000000000001'
const candidate = (id: string, projectId: string, title: string, state: 'active' | 'completed', revision: number) => ({
  id,
  projectId,
  project: projectId === own ? '/projekt/a' : '/projekt/c',
  foreign: projectId !== own,
  title,
  state,
  revision,
  milestones: id === c ? [{ revision: 1, name: 'Freigabe' }] : []
})
const view: SourcesView = {
  candidates: [candidate(b, own, 'B', 'active', 4), candidate(c, other, 'C', 'completed', 2)],
  sources: [
    {
      session: 's1',
      contextId: b,
      projectId: own,
      project: '/projekt/a',
      foreign: false,
      title: 'B',
      state: 'active',
      current: 4,
      mode: 'dynamic',
      grant: 'live',
      created: 1,
      updated: 1
    }
  ],
  uses: [
    { session: 's1', contextId: b, revision: 3, sections: ['requirements'], commandId: 'x', outcome: 'sent', at: 2 }
  ]
}
const preview: SourcePreview = {
  contextId: b,
  title: 'B',
  project: '/projekt/a',
  revision: 4,
  sections: [
    { section: 'requirements', kind: 'requirements', entries: ['Anforderung'] },
    { section: 'discarded', kind: 'discarded', entries: ['Verworfen'] }
  ]
}

async function sources(listed: SourcesView = view) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const done = () => Promise.resolve({ value: true as const })
  const { wrapper, api } = mountWithApp(SessionSources, {
    pinia,
    attach: true,
    api: {
      workContextSources: {
        list: () => Promise.resolve({ value: listed }),
        preview: () => Promise.resolve({ value: preview }),
        link: done,
        choose: done,
        unlink: done,
        revoke: done,
        prepare: done
      }
    }
  })
  mounted = wrapper
  useSessionsStore().sessions = [
    { id: 's1', kind: 'native', title: 'Umbau', status: 'running', location: 'background' } as unknown as Session,
    { id: 's2', kind: 'terminal', title: 'Terminal', status: 'running', location: 'background' } as unknown as Session
  ]
  await flushPromises()
  return { wrapper, api }
}

describe('Wissensquellen einer Session (Ticket 63)', () => {
  it('verlangt zuerst die ausdrückliche Wahl der Zielsession und zeigt Rolle, Projekt und Version', async () => {
    const { wrapper, api } = await sources()
    expect(wrapper.find('h2').text()).toBe('Zielsession wählen')
    expect(api.workContextSources.list).not.toHaveBeenCalled()
    const buttons = wrapper.findAll('button.full')
    expect(buttons.map((one) => one.text())).toEqual(['Umbau'])
    await buttons[0]!.trigger('click')
    await flushPromises()
    expect(api.workContextSources.list).toHaveBeenCalledWith({ session: 's1' })
    expect(wrapper.get('.target').text()).toBe('Ziel · Umbau · Nur lesen')
    expect(wrapper.findAll('h2').map((one) => one.text())).toEqual(['/projekt/a', '/projekt/c · Anderes Projekt'])
    const [linked, free] = wrapper.findAll('.row')
    expect(linked!.get('[role="status"]').text()).toBe('Verwendet · V3 · Neue Version verfügbar')
    // Jede verknüpfte Quelle sagt selbst, dass sie nur gelesen wird (S-32); ein bloßer Kandidat nicht.
    expect(linked!.get('.meta').text()).toBe('Aktiv · V4 · Nur lesen')
    expect(free!.get('.meta').text()).not.toContain('Nur lesen')
    expect(linked!.findAll('option').map((one) => one.text())).toEqual(['Dynamisch', 'Fest · V4'])
    await free!.get('button').trigger('click')
    await flushPromises()
    expect(api.workContextSources.link).toHaveBeenCalledWith({ session: 's1', contextId: c })
    await linked!.get('select').setValue('fixed:4')
    await flushPromises()
    expect(api.workContextSources.choose).toHaveBeenCalledWith({
      session: 's1',
      contextId: b,
      choice: { mode: 'fixed', revision: 4 }
    })
  })

  it('sagt an der Quelle „Zugriff widerrufen“, wenn ein übermittelter Abschnitt heute privat ist (S-37)', async () => {
    const { wrapper } = await sources({ ...view, sources: [{ ...view.sources[0]!, withdrawn: ['requirements'] }] })
    await wrapper.get('button.full').trigger('click')
    await flushPromises()
    const [linked, free] = wrapper.findAll('.row')
    expect(linked!.get('.withdrawn').text()).toBe('Zugriff widerrufen')
    expect(free!.find('.withdrawn').exists()).toBe(false)
    expect(linked!.text()).not.toContain('Anforderung')
  })

  it('lädt nur ausdrücklich gewählte Abschnitte nach und bindet die Bestätigung an die Vorschau', async () => {
    const { wrapper, api } = await sources()
    await wrapper.get('button.full').trigger('click')
    await flushPromises()
    await wrapper.get('.row .button.primary').trigger('click')
    await flushPromises()
    const load = wrapper.get('.source-load')
    expect(load.get('.meta').text()).toBe('B · V4 → Umbau')
    const boxes = load.findAll('input[type="checkbox"]')
    expect(boxes.map((box) => (box.element as HTMLInputElement).checked)).toEqual([false, false])
    const confirm = load.findAll('button').at(-1)!
    expect(confirm.attributes('disabled')).toBeDefined()
    await boxes[1]!.setValue(true)
    await confirm.trigger('click')
    await flushPromises()
    const digest = sourceDigest(4, selected(preview.sections, ['discarded']))
    expect(api.workContextSources.prepare).toHaveBeenCalledWith({
      session: 's1',
      contextId: b,
      selection: { revision: 4, sections: ['discarded'], digest }
    })
    await vi.waitFor(() => expect(wrapper.find('.source-load').exists()).toBe(false))
  })
})
