import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { EntryChange } from '@src/shared/work-contexts/entries'
import type { WorkContext } from '@src/shared/work-contexts/model'
import { useWorkContextDraftsStore } from '@src/renderer/src/stores/work-context-drafts'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import WorkContextPage from '@src/renderer/src/components/work-contexts/WorkContextPage.vue'
import conflictSource from '@src/renderer/src/components/work-contexts/WorkContextConflict.vue?raw'
import cardSource from '@src/renderer/src/components/work-contexts/WorkContextDecisionCard.vue?raw'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const notiz = '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const ziel = '6e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const plan = '7e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const first = 'c0000000-0000-4000-8000-000000000001'
const second = 'c0000000-0000-4000-8000-000000000002'

const conflictOn = (conflictId: string, entryId: string, text: string) => ({
  id: conflictId,
  entryId,
  base: 1,
  revision: 3,
  kept: 2,
  current: 2,
  proposal: { kind: 'edit' as const, text },
  origin: 'agent' as const,
  author: 'Claude',
  sourceSession: 'session-b',
  created: 3
})

/** Ein Bestand im Test: Er nimmt Entscheidungen an wie der echte und schreibt je eine neue Revision. */
function backend(conflicts: WorkContext['conflicts'] = [conflictOn(first, ziel, 'Ziel B')]) {
  let state: WorkContext = {
    id,
    projectId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
    title: 'Stand',
    revision: 3,
    created: 1,
    updated: 3,
    entries: [
      { id: notiz, section: 'notes', text: 'Notiz' },
      { id: ziel, section: 'notes', text: 'Ziel A' },
      { id: plan, section: 'notes', text: 'Plan A' }
    ],
    conflicts
  }
  const closed: WorkContext['conflicts'] = []
  const apply = (changes: EntryChange[]) =>
    state.entries.map((entry) => {
      const change = changes.find((item) => item.kind === 'edit' && item.id === entry.id)
      return change?.kind === 'edit' ? { ...entry, text: change.text } : entry
    })
  return {
    get state() {
      return state
    },
    set state(next: WorkContext) {
      state = next
    },
    api: {
      read: () => Promise.resolve({ value: state }),
      list: () => Promise.resolve({ value: [] }),
      drafts: () => Promise.resolve({ value: [] }),
      saveDraft: ({ draft }: { draft: object }) => Promise.resolve({ value: { ...draft, saved: 9 } }),
      history: () =>
        Promise.resolve({
          value: [1, 2, 3].map((revision) => ({
            revision,
            generation: revision,
            origin: 'user' as const,
            created: revision
          }))
        }),
      revision: () =>
        Promise.resolve({
          value: {
            ...state,
            revision: 1,
            generation: 1,
            origin: 'user' as const,
            entries: [{ id: ziel, section: 'notes', text: 'Ziel' }]
          }
        }),
      update: vi.fn(
        ({ changes, resolve = [], reopen = [] }: { changes: EntryChange[]; resolve?: string[]; reopen?: string[] }) => {
          const reopened = closed.filter((item) => reopen.includes(item.id))
          closed.push(...state.conflicts.filter((item) => resolve.includes(item.id)))
          state = {
            ...state,
            revision: state.revision + 1,
            entries: apply(changes),
            conflicts: [...state.conflicts.filter((item) => !resolve.includes(item.id)), ...reopened]
          }
          return Promise.resolve({ value: state })
        }
      )
    }
  }
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function page(store = backend()) {
  const { wrapper, api } = mountWithApp(WorkContextPage, {
    attach: true,
    props: { id },
    api: { workContexts: store.api as never }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api, store }
}
type Wrapper = Awaited<ReturnType<typeof page>>['wrapper']
const card = (wrapper: Wrapper, conflictId = first) => wrapper.get(`[data-conflict-id="${conflictId}"]`)
async function click(wrapper: Wrapper, selector: string, within = card(wrapper)) {
  const button = within.get<HTMLButtonElement>(selector)
  button.element.focus()
  await button.trigger('click')
  await flushPromises()
}

describe('Konkurrierende Fassungen im Editor entscheiden (Ticket 55)', () => {
  it('zeigt Basis und beide Fassungen mit Herkunft gleich gewichtet; im schmalen Feld untereinander', async () => {
    const { wrapper } = await page()
    const conflict = card(wrapper)
    expect(conflict.get('h3').text()).toBe('Notizen, Eintrag 2')
    expect(conflict.get('.state').text()).toBe('Offen')
    expect(conflict.get('.base').text()).toContain('Ziel')
    const versions = conflict.findAll('.version')
    expect(versions.map((version) => version.get('.caption').text())).toEqual(['Eigene Fassung', 'Andere Fassung'])
    expect(versions[0]!.get('.origin').text()).toMatch(/^Du · /)
    expect(versions[1]!.get('.origin').text()).toMatch(/^Claude · .* · session-b$/)
    expect(versions.map((version) => version.get('.copy').text())).toEqual(['Ziel A', 'Ziel B'])
    // Gleich gewichtet: gleiche Klassen, beide direkt wählbar.
    const choices = conflict.findAll<HTMLButtonElement>('.choice')
    expect(choices.map((choice) => choice.classes())).toEqual([choices[0]!.classes(), choices[0]!.classes()])
    expect(choices.map((choice) => choice.attributes('aria-label'))).toEqual([
      'Eigene Fassung wählen',
      'Andere Fassung wählen'
    ])
    expect(choices.every((choice) => !choice.element.disabled)).toBe(true)
    // Schmal: Der Konflikt ist Container, darin stehen die Fassungen untereinander.
    expect(conflict.classes()).toEqual(expect.arrayContaining(['conflict', 'decision']))
    expect(cardSource).toMatch(/\.decision \{[^}]*container-type: inline-size/)
    expect(conflictSource).toMatch(
      /@container \(max-width: \d+px\) \{\s*\.versions \{\s*grid-template-columns: minmax\(0, 1fr\);/
    )
  })

  it('„Übernehmen“ schreibt über den normalen Änderungsweg; der Fokus geht zum nächsten Konflikt', async () => {
    const { wrapper, store } = await page(
      backend([conflictOn(first, ziel, 'Ziel B'), conflictOn(second, plan, 'Plan B')])
    )
    await click(wrapper, '.version.other .choice')
    expect(store.api.update).toHaveBeenCalledWith(
      expect.objectContaining({
        id,
        operationId: expect.any(String),
        base: 3,
        changes: [{ kind: 'edit', id: ziel, text: 'Ziel B', base: 3 }],
        resolve: [first]
      })
    )
    expect(wrapper.find(`[data-conflict-id="${first}"]`).exists()).toBe(false)
    expect(document.activeElement).toBe(card(wrapper, second).get('.choice').element)
    // Der letzte Konflikt entschieden: Der Fokus geht zur Überschrift der Seite.
    await click(wrapper, '.version.other .choice', card(wrapper, second))
    expect(wrapper.find('.conflicts').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('h1').element)
  })

  it('Ablehnen lässt sich zurücknehmen; der Fokus folgt dem nächsten Prüfschritt', async () => {
    const { wrapper, store } = await page()
    await click(wrapper, '.version.kept .choice')
    expect(store.api.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ base: 3, changes: [], resolve: [first] })
    )
    expect(wrapper.find('.conflict').exists()).toBe(false)
    expect(wrapper.get('.rejected').text()).toContain('Abgelehnt · Notizen, Eintrag 2')
    expect(document.activeElement).toBe(wrapper.get('.undo').element)
    await click(wrapper, '.undo', wrapper.get('.conflicts'))
    expect(store.api.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ base: 4, changes: [], reopen: [first] })
    )
    expect(wrapper.find('.rejected').exists()).toBe(false)
    expect(
      card(wrapper)
        .findAll('.copy')
        .map((copy) => copy.text())
    ).toContain('Ziel B')
    expect(document.activeElement).toBe(card(wrapper).get('.choice').element)
  })

  it('Kombinieren öffnet beide Texte als Entwurf; Abbruch erhält beide Fassungen; andere Einträge bleiben bearbeitbar', async () => {
    const { wrapper, store } = await page()
    await click(wrapper, '.combine-open')
    const field = card(wrapper).get<HTMLTextAreaElement>('.combine textarea')
    expect(field.element.value).toBe('Ziel A\n\nZiel B')
    expect(document.activeElement).toBe(field.element)
    await click(wrapper, '.combine .cancel')
    expect(store.api.update).not.toHaveBeenCalled()
    expect(
      card(wrapper)
        .findAll('.version .copy')
        .map((copy) => copy.text())
    ).toEqual(['Ziel A', 'Ziel B'])
    expect(document.activeElement).toBe(card(wrapper).get('.combine-open').element)

    // Während des Konflikts: Ein unabhängiger Eintrag geht wie gewohnt in den Entwurf.
    await wrapper.get('button[aria-label="Notizen bearbeiten"]').trigger('click')
    const entries = wrapper.findAll<HTMLTextAreaElement>('.entry textarea')
    expect(entries.every((entry) => !entry.element.disabled && !entry.element.readOnly)).toBe(true)
    await entries[0]!.setValue('Notiz neu')
    expect(useWorkContextDraftsStore().drafts[id]?.changes).toEqual([
      { kind: 'edit', id: notiz, text: 'Notiz neu', base: 3 }
    ])

    await click(wrapper, '.combine-open')
    await card(wrapper).get('.combine textarea').setValue('Ziel A und B')
    await click(wrapper, '.combine .apply')
    expect(store.api.update).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: [{ kind: 'edit', id: ziel, text: 'Ziel A und B', base: 3 }],
        resolve: [first]
      })
    )
    // Die Entscheidung berührt den offenen Entwurf nicht.
    expect(store.api.update).not.toHaveBeenCalledWith(expect.objectContaining({ draftId: expect.anything() }))
    expect(useWorkContextDraftsStore().drafts[id]?.changes).toHaveLength(1)
  })

  it('eine dritte Änderung während der Entscheidung erzwingt einen neuen Vergleich; der Fokus bleibt im Konflikt', async () => {
    const { wrapper, store, api } = await page()
    useWorkContextsStore().follow()
    await click(wrapper, '.combine-open')
    await card(wrapper).get('.combine textarea').setValue('meine Kombination')
    card(wrapper).get<HTMLButtonElement>('.version.other .choice').element.focus()
    // Ein Agent ändert die behaltene Fassung.
    store.state = {
      ...store.state,
      revision: 4,
      entries: store.state.entries.map((entry) => (entry.id === ziel ? { ...entry, text: 'Ziel C' } : entry)),
      conflicts: [{ ...conflictOn(first, ziel, 'Ziel B'), current: 4 }]
    }
    api.emit('workContexts.changed', { id, revision: 4 })
    await flushPromises()
    expect(card(wrapper).get('.state').text()).toBe('Geändert')
    expect(card(wrapper).get('.version.kept .copy').text()).toBe('Ziel C')
    expect(
      card(wrapper)
        .findAll<HTMLButtonElement>('.choice')
        .every((choice) => choice.element.disabled)
    ).toBe(true)
    expect(card(wrapper).get<HTMLButtonElement>('.combine .apply').element.disabled).toBe(true)
    expect(document.activeElement).toBe(card(wrapper).get('.recompare').element)

    await click(wrapper, '.recompare')
    expect(card(wrapper).get('.state').text()).toBe('Offen')
    expect(card(wrapper).get<HTMLTextAreaElement>('.combine textarea').element.value).toBe('meine Kombination')
    expect(document.activeElement).toBe(card(wrapper).get('.choice').element)
    await click(wrapper, '.version.other .choice')
    expect(store.api.update).toHaveBeenCalledWith(
      expect.objectContaining({ base: 4, changes: [{ kind: 'edit', id: ziel, text: 'Ziel B', base: 4 }] })
    )
  })

  it('lehnt der Bestand eine veraltete Wahl ab, ist neu zu vergleichen; nichts wird still geschrieben', async () => {
    const store = backend()
    const { wrapper } = await page(store)
    store.api.update.mockImplementationOnce(() => {
      store.state = { ...store.state, revision: 4, conflicts: [{ ...conflictOn(first, ziel, 'Ziel B'), current: 4 }] }
      return Promise.resolve({ reason: 'stale' } as never)
    })
    await click(wrapper, '.version.other .choice')
    expect(card(wrapper).get('.state').text()).toBe('Geändert')
    expect(document.activeElement).toBe(card(wrapper).get('.recompare').element)
    expect(store.api.update).toHaveBeenCalledOnce()
  })

  it('ist der Konflikt anderswo entschieden oder nichts mehr zurückzunehmen, geht der Fokus zum nächsten Schritt', async () => {
    const store = backend([conflictOn(first, ziel, 'Ziel B'), conflictOn(second, plan, 'Plan B')])
    const { wrapper } = await page(store)
    store.api.update.mockImplementationOnce(() => {
      store.state = { ...store.state, revision: 4, conflicts: store.state.conflicts.slice(1) }
      return Promise.resolve({ reason: 'stale' } as never)
    })
    await click(wrapper, '.version.other .choice')
    expect(wrapper.find(`[data-conflict-id="${first}"]`).exists()).toBe(false)
    expect(document.activeElement).toBe(card(wrapper, second).get('.choice').element)

    await click(wrapper, '.version.kept .choice', card(wrapper, second))
    expect(document.activeElement).toBe(wrapper.get('.undo').element)
    store.api.update.mockImplementationOnce(() => Promise.resolve({ reason: 'stale' } as never))
    await click(wrapper, '.undo', wrapper.get('.conflicts'))
    expect(wrapper.find('.conflicts').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('h1').element)
  })

  it('kombiniert einen Konflikt am Namen in einem einzeiligen Feld', async () => {
    const rename = {
      ...conflictOn(first, ziel, ''),
      entryId: null,
      proposal: { kind: 'rename' as const, title: 'Neu' }
    }
    const { wrapper, store } = await page(backend([rename]))
    expect(card(wrapper).get('h3').text()).toBe('Name')
    await click(wrapper, '.combine-open')
    const field = card(wrapper).get<HTMLInputElement>('input.combined')
    expect(field.element.value).toBe('Stand Neu')
    expect(document.activeElement).toBe(field.element)
    await click(wrapper, '.combine .apply')
    expect(store.api.update).toHaveBeenCalledWith(
      expect.objectContaining({ changes: [], title: 'Stand Neu', titleBase: 3, resolve: [first] })
    )
  })
})
