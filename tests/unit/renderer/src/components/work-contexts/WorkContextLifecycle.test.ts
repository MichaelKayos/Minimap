import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { WorkContext } from '@src/shared/work-contexts/model'
import { nextLifecycle, type Lifecycle } from '@src/shared/work-contexts/lifecycle'
import type { LinkView } from '@src/shared/work-contexts/links'
import WorkContextPage from '@src/renderer/src/components/work-contexts/WorkContextPage.vue'

const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const entry = '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const linkId = '9a1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const ticket: LinkView = {
  id: linkId,
  kind: 'ticket',
  ref: '.scratch/a/issues/01-x.md',
  version: 'h1',
  created: 1,
  status: 'changed',
  here: true
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Der Editor mit einem Stand, dessen Zustand die Fake-API wie der Bestand wechselt. */
async function editor(start: Lifecycle) {
  let lifecycle = start
  const context = (): WorkContext => ({
    id,
    projectId,
    title: 'Stand',
    revision: 1,
    created: 1,
    updated: 1,
    ...lifecycle,
    entries: [{ id: entry, section: 'notes', text: 'Text' }],
    conflicts: []
  })
  const { wrapper, api } = mountWithApp(WorkContextPage, {
    attach: true,
    props: { id },
    api: {
      workContexts: {
        read: () => Promise.resolve({ value: context() }),
        list: () => Promise.resolve({ value: [] }),
        drafts: () => Promise.resolve({ value: [] }),
        structure: () => Promise.resolve({ value: [] }),
        access: () => Promise.resolve({ value: { sections: [], grants: [] } }),
        links: () => Promise.resolve({ value: [ticket] }),
        setState: ({ action }) => {
          lifecycle = nextLifecycle(lifecycle, action) ?? lifecycle
          return Promise.resolve({ value: context() })
        }
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof editor>>['wrapper']
/** Die Einträge des Zustandsmenüs; es schließt danach wieder. */
const buttons = async (wrapper: Wrapper) => {
  await wrapper.get('.state-toggle').trigger('click')
  const items = wrapper.findAll('[role="menuitem"]').map((button) => button.text())
  await wrapper.get('.state-toggle').trigger('click')
  return items
}
/** Ob der Inhalt gesperrt ist: die Feldgruppe um die Einträge, wie der Browser sie sperrt. */
const locked = (wrapper: Wrapper) => wrapper.get<HTMLFieldSetElement>('.panel .plain').element.disabled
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

describe('Zustand eines Arbeitsstands im Editor (M15, Ticket 57)', () => {
  it('pausiert und setzt fort; pausiert bleibt der Inhalt bearbeitbar', async () => {
    const { wrapper, api } = await editor({ state: 'active' })
    expect(wrapper.get('.meta').text()).toBe('Aktiv · Bestätigt · Version 1')
    expect(await buttons(wrapper)).toEqual([
      'Pausieren',
      'Abschließen',
      'Archivieren',
      'Name und Verknüpfungen',
      'Endgültig löschen …'
    ])
    await click(wrapper, 'Pausieren')
    expect(api.workContexts.setState).toHaveBeenCalledWith({ id, action: 'pause' })
    expect(wrapper.get('.meta').text()).toBe('Pausiert · Automatik pausiert · Bestätigt · Version 1')
    expect(locked(wrapper)).toBe(false)
    await click(wrapper, 'Fortsetzen')
    expect(wrapper.get('.meta').text()).toContain('Aktiv')
  })

  it('schließt erst nach eigener Bestätigung ab, sperrt dann den Inhalt bis zur Wiederaufnahme', async () => {
    const { wrapper, api } = await editor({ state: 'active' })
    await click(wrapper, 'Abschließen')
    expect(api.workContexts.setState).not.toHaveBeenCalled()
    await click(wrapper, 'Weiterarbeiten')
    expect(wrapper.get('.meta').text()).toContain('Aktiv')
    await click(wrapper, 'Abschließen')
    expect(wrapper.text()).toContain('Arbeitsstand abschließen?')
    await click(wrapper, 'Abschließen')
    expect(api.workContexts.setState).toHaveBeenCalledWith({ id, action: 'complete' })
    expect(wrapper.get('.meta').text()).toBe('Abgeschlossen · Nur lesbar · Bestätigt · Version 1')
    expect(locked(wrapper)).toBe(true)
    expect(await buttons(wrapper)).toEqual([
      'Wiederaufnehmen',
      'Archivieren',
      'Name und Verknüpfungen',
      'Endgültig löschen …'
    ])
    await click(wrapper, 'Wiederaufnehmen')
    expect(locked(wrapper)).toBe(false)
  })

  it('stellt ein Archiv mit dem vorherigen Zustand wieder her', async () => {
    const { wrapper } = await editor({ state: 'archived', previous: 'paused' })
    expect(wrapper.get('.meta').text()).toContain('Archiviert · Nur lesbar')
    expect(await buttons(wrapper)).toEqual(['Wiederherstellen', 'Name und Verknüpfungen', 'Endgültig löschen …'])
    await click(wrapper, 'Wiederherstellen')
    expect(wrapper.get('.meta').text()).toContain('Pausiert')
  })

  it('zeigt Verknüpfungen mit ihrem Zustand als Wort und übernimmt eine geänderte Datei nur ausdrücklich', async () => {
    const { wrapper, api } = await editor({ state: 'completed' })
    // Die Zeile im Kopf nennt die Verknüpfung und klappt „Name und Verknüpfungen“ auf.
    expect(wrapper.get('.refs').text()).toContain('.scratch/a/issues/01-x.md')
    await wrapper.get('.refs button').trigger('click')
    const item = wrapper.get('.links .item')
    expect(item.text()).toContain('Ticket')
    expect(item.text()).toContain('Geändert')
    await click(wrapper, 'Fassung übernehmen')
    expect(api.workContexts.confirmLink).toHaveBeenCalledWith({ id, linkId })
  })
})
