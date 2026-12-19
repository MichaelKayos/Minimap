import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { WorkContext } from '@src/shared/work-contexts/model'
import type { Contributions, Suggestion } from '@src/shared/work-contexts/suggestions'
import WorkContextPage from '@src/renderer/src/components/work-contexts/WorkContextPage.vue'
import suggestionSource from '@src/renderer/src/components/work-contexts/WorkContextSuggestion.vue?raw'
import cardSource from '@src/renderer/src/components/work-contexts/WorkContextDecisionCard.vue?raw'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const sqlite = '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const green = '6e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const first = 'c0000000-0000-4000-8000-000000000001'
const second = 'c0000000-0000-4000-8000-000000000002'
const added = 'd0000000-0000-4000-8000-000000000003'

const edit: Suggestion = {
  id: first,
  entryId: sqlite,
  section: 'decisions',
  change: { kind: 'edit', id: sqlite, text: 'Postgres', base: 3 },
  base: 3,
  author: 'codex',
  sourceSession: 'session-a',
  created: 3
}
const addition: Suggestion = {
  ...edit,
  id: second,
  entryId: added,
  change: { kind: 'add', entry: { id: added, section: 'decisions', text: 'Worker' } },
  author: 'claude',
  sourceSession: 'session-b'
}

/** Ein Bestand im Test: Er nimmt an, lehnt ab und meldet einen veralteten Vorschlag wie der echte. */
function backend(state: WorkContext['state'] = 'active') {
  let context: WorkContext = {
    id,
    projectId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
    title: 'Stand',
    revision: 3,
    created: 1,
    updated: 3,
    state,
    entries: [
      { id: sqlite, section: 'decisions', text: 'SQLite' },
      { id: green, section: 'tests', text: '42 Tests grün' }
    ],
    conflicts: []
  }
  let open = [edit, addition]
  const stale = new Set<string>()
  const contributions = (): Contributions => ({
    suggestions: open,
    origins: [{ entry: green, origin: 'agent', author: 'codex', revision: 2 }]
  })
  return {
    stale,
    api: {
      read: () => Promise.resolve({ value: context }),
      list: () => Promise.resolve({ value: [] }),
      drafts: () => Promise.resolve({ value: [] }),
      contributions: () => Promise.resolve({ value: contributions() }),
      acceptSuggestion: vi.fn(
        ({ suggestionId, combined }: { suggestionId: string; combined?: { text: string; base: number } }) => {
          if (stale.has(suggestionId) && !combined) return Promise.resolve({ reason: 'stale' })
          const taken = open.find((item) => item.id === suggestionId)!
          open = open.filter((item) => item.id !== suggestionId)
          const text = combined?.text ?? (taken.change.kind === 'edit' ? taken.change.text : 'Worker')
          context = {
            ...context,
            revision: context.revision + 1,
            entries: context.entries.map((entry) => (entry.id === taken.entryId ? { ...entry, text } : entry))
          }
          return Promise.resolve({ value: context })
        }
      ),
      rejectSuggestion: vi.fn(({ suggestionId }: { suggestionId: string }) => {
        open = open.filter((item) => item.id !== suggestionId)
        return Promise.resolve({ value: true })
      }),
      reopenSuggestion: vi.fn(({ suggestionId }: { suggestionId: string }) => {
        open = [...open, [edit, addition].find((item) => item.id === suggestionId)!]
        return Promise.resolve({ value: true })
      })
    }
  }
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function page(store = backend()) {
  const { wrapper } = mountWithApp(WorkContextPage, {
    attach: true,
    props: { id },
    api: { workContexts: store.api as never }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, store }
}
type Wrapper = Awaited<ReturnType<typeof page>>['wrapper']
const card = (wrapper: Wrapper, suggestionId = first) => wrapper.get(`[data-suggestion-id="${suggestionId}"]`)
async function click(wrapper: Wrapper, selector: string, within = card(wrapper)) {
  const button = within.get<HTMLButtonElement>(selector)
  button.element.focus()
  await button.trigger('click')
  await flushPromises()
}

describe('Vorschläge der Agenten im Editor (Ticket 61)', () => {
  it('zeigt aktuelle Fassung und Vorschlag mit Herkunft; im schmalen Feld untereinander', async () => {
    const { wrapper } = await page()
    const suggestion = card(wrapper)
    expect(suggestion.get('.state').text()).toBe('Offen')
    expect(suggestion.get('.origin').text()).toMatch(/^Änderung · Vorschlag · codex · .* · session-a$/)
    expect(suggestion.findAll('.version').map((version) => version.get('.caption').text())).toEqual([
      'Aktuelle Fassung',
      'codex'
    ])
    expect(suggestion.findAll('.copy').map((copy) => copy.text())).toEqual(['SQLite', 'Postgres'])
    expect(suggestion.findAll('button').map((button) => button.text())).toEqual(['Ablehnen', 'Kombinieren', 'Annehmen'])
    expect(
      card(wrapper, second)
        .findAll('.copy')
        .map((copy) => copy.text())
    ).toEqual(['Leer', 'Worker'])
    // Der Rahmen ist Container, darin stehen die Fassungen im schmalen Feld untereinander.
    expect(wrapper.get('.suggestion').classes()).toContain('decision')
    expect(cardSource).toMatch(/\.decision \{[^}]*container-type: inline-size/)
    expect(suggestionSource).toMatch(
      /@container \(max-width: \d+px\) \{\s*\.versions \{\s*grid-template-columns: minmax\(0, 1fr\);/
    )
  })

  it('kennzeichnet die Angabe eines Agenten am Eintrag', async () => {
    const { wrapper } = await page()
    expect(wrapper.findAll('.section .origin').map((origin) => origin.text())).toEqual(['Angabe von codex'])
  })

  it('Annehmen übernimmt, der Fokus geht zum nächsten Vorschlag', async () => {
    const { wrapper, store } = await page()
    await click(wrapper, '.accept')
    expect(store.api.acceptSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({ id, suggestionId: first, operationId: expect.any(String) })
    )
    expect(wrapper.find(`[data-suggestion-id="${first}"]`).exists()).toBe(false)
    expect(document.activeElement?.closest('[data-suggestion-id]')?.getAttribute('data-suggestion-id')).toBe(second)
  })

  it('Ablehnen lässt den Inhalt; „Rückgängig“ holt den Vorschlag zurück', async () => {
    const { wrapper, store } = await page()
    await click(wrapper, '.choice')
    expect(store.api.rejectSuggestion).toHaveBeenCalledWith({ id, suggestionId: first })
    expect(wrapper.get('.rejected').text()).toContain('Abgelehnt')
    expect(document.activeElement?.classList.contains('undo')).toBe(true)
    await click(wrapper, '.undo', wrapper.get('.suggestions'))
    expect(store.api.reopenSuggestion).toHaveBeenCalledWith({ id, suggestionId: first })
    expect(wrapper.find(`[data-suggestion-id="${first}"]`).exists()).toBe(true)
  })

  it('geändert seit dem Vorschlag: Annehmen gesperrt, Kombinieren schreibt auf der heutigen Fassung', async () => {
    const store = backend()
    store.stale.add(first)
    const { wrapper } = await page(store)
    await click(wrapper, '.accept')
    expect(card(wrapper).get('.state').text()).toBe('Geändert')
    expect(card(wrapper).get<HTMLButtonElement>('.accept').element.disabled).toBe(true)
    expect(document.activeElement?.classList.contains('combine-open')).toBe(true)
    await click(wrapper, '.combine-open')
    await card(wrapper).get('textarea.combined').setValue('SQLite, später Postgres')
    await click(wrapper, '.apply')
    expect(store.api.acceptSuggestion).toHaveBeenLastCalledWith(
      expect.objectContaining({ suggestionId: first, combined: { text: 'SQLite, später Postgres', base: 3 } })
    )
  })

  it('eine von der Prüfung abgewiesene Annahme nennt den Grund am Vorschlag, der Vorschlag bleibt', async () => {
    const store = backend()
    store.api.acceptSuggestion.mockImplementationOnce(() =>
      Promise.resolve({ reason: 'denied', cause: 'revoked' } as never)
    )
    const { wrapper } = await page(store)
    await click(wrapper, '.accept')
    expect(card(wrapper).get('.state').text()).toBe('Freigabe widerrufen')
    expect(
      card(wrapper)
        .findAll('.copy')
        .map((copy) => copy.text())
    ).toEqual(['SQLite', 'Postgres'])
  })

  it('außer im aktiven Zustand bleiben alle Entscheidungen gesperrt', async () => {
    const { wrapper } = await page(backend('paused'))
    const buttons = card(wrapper).findAll<HTMLButtonElement>('button')
    expect(buttons.every((button) => button.element.disabled)).toBe(true)
  })
})
