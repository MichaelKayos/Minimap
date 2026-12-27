import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { WorkContext } from '@src/shared/work-contexts/model'
import WorkContextPage from '@src/renderer/src/components/work-contexts/WorkContextPage.vue'
import compareSource from '@src/renderer/src/components/work-contexts/WorkContextCompare.vue?raw'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const ziel = '6e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
const unit = '7e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'

const item = (revision: number) => ({
  revision,
  generation: revision,
  origin: revision === 4 ? ('agent' as const) : ('user' as const),
  ...(revision === 4 && { author: 'Claude', sourceSession: 'session-b' }),
  created: Date.now()
})
const v3 = [
  { id: ziel, section: 'notes', text: 'Ziel' },
  { id: unit, section: 'tests', text: 'Unit grün' }
]
const v4 = [
  { id: ziel, section: 'notes', text: 'Ziel 4' },
  { id: unit, section: 'tests', text: 'Unit rot' }
]

/** Ein Bestand im Test mit vier Versionen; Wiederherstellen legt Version 5 an. */
function backend() {
  let state: WorkContext = {
    id,
    projectId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
    title: 'Stand',
    revision: 4,
    created: 1,
    updated: 4,
    entries: v4,
    conflicts: []
  }
  const history = [1, 2, 3, 4].map(item)
  const milestones = [{ revision: 3, name: 'Tests grün', created: 3 }]
  const at = (revision: number) => ({
    ...(history[revision - 1] ?? item(revision)),
    id,
    title: 'Stand',
    entries: revision >= 4 ? state.entries : v3
  })
  return {
    api: {
      read: () => Promise.resolve({ value: state }),
      list: () => Promise.resolve({ value: [] }),
      drafts: () => Promise.resolve({ value: [] }),
      history: () => Promise.resolve({ value: history }),
      milestones: () => Promise.resolve({ value: milestones }),
      mark: vi.fn(({ revision, name }: { revision: number; name: string }) =>
        Promise.resolve({ value: [...milestones, { revision, name, created: 9 }] })
      ),
      compare: vi.fn(({ from, to }: { from: number; to: number }) =>
        Promise.resolve({ value: { from: at(from), to: at(to) } })
      ),
      restore: vi.fn(() => {
        state = { ...state, revision: 5, entries: [v4[0]!, v3[1]!] }
        history.push(item(5))
        return Promise.resolve({ value: state })
      })
    }
  }
}

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function page(extra: Record<string, unknown> = {}) {
  const store = backend()
  const { wrapper } = mountWithApp(WorkContextPage, {
    attach: true,
    props: { id },
    api: { workContexts: { ...store.api, ...extra } as never }
  })
  mounted = wrapper
  await flushPromises()
  // Die Versionen sind ein eigener Reiter (Clickdummy).
  const tab = wrapper.findAll('.views button').find((button) => button.text() === 'Versionen')
  await tab!.trigger('click')
  await flushPromises()
  return { wrapper, store }
}
type Wrapper = Awaited<ReturnType<typeof page>>['wrapper']
const row = (wrapper: Wrapper, revision: number) => wrapper.get(`.versions [data-revision="${revision}"]`)

describe('Versionen im Editor (Ticket 56)', () => {
  it('zeigt die Historie neueste zuerst mit Meilenstein, Urheber und Zeitpunkt', async () => {
    const { wrapper } = await page()
    expect(wrapper.get('.views [aria-pressed="true"]').text()).toBe('Versionen')
    const rows = wrapper.findAll('.versions .row')
    expect(rows.map((item) => item.get('strong').text())).toEqual(['Version 4', 'Version 3', 'Version 2', 'Version 1'])
    expect(row(wrapper, 4).get('.state').text()).toBe('Aktuell')
    expect(row(wrapper, 4).get('.origin').text()).toMatch(/^Claude · .* · session-b$/)
    expect(row(wrapper, 3).get('.milestone').text()).toBe('Tests grün')
    expect(row(wrapper, 3).get('.origin').text()).toMatch(/^Du · /)
    expect(row(wrapper, 4).get<HTMLButtonElement>('.restore-open').element.disabled).toBe(true)
  })

  it('benennt einen Meilenstein per Tastatur; der Fokus kehrt zur Zeile zurück', async () => {
    const { wrapper, store } = await page()
    await row(wrapper, 2).get('.mark').trigger('click')
    await flushPromises()
    const input = row(wrapper, 2).get<HTMLInputElement>('.naming input')
    expect(document.activeElement).toBe(input.element)
    await input.setValue('Entwurf fertig')
    await row(wrapper, 2).get('.naming').trigger('submit')
    await flushPromises()
    expect(store.api.mark).toHaveBeenCalledWith({ id, revision: 2, name: 'Entwurf fertig' })
    expect(row(wrapper, 2).get('.milestone').text()).toBe('Entwurf fertig')
    expect(document.activeElement).toBe(row(wrapper, 2).get('.mark').element)
    // Escape bricht ab, ohne zu speichern.
    await row(wrapper, 1).get('.mark').trigger('click')
    await flushPromises()
    await row(wrapper, 1).get('.naming input').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(row(wrapper, 1).find('.naming').exists()).toBe(false)
    expect(store.api.mark).toHaveBeenCalledTimes(1)
  })

  it('vergleicht zwei Versionen je Abschnitt; im schmalen Feld stehen die Fassungen untereinander', async () => {
    const { wrapper, store } = await page()
    await row(wrapper, 3).get('.compare-open').trigger('click')
    await flushPromises()
    expect(store.api.compare).toHaveBeenCalledWith({ id, from: 3, to: 4 })
    const compare = wrapper.get('.compare')
    expect(document.activeElement).toBe(compare.get('h3').element)
    expect(compare.get('.state').text()).toBe('2 Unterschiede')
    expect(compare.findAll('.section h4').map((heading) => heading.text())).toEqual([
      'notes',
      'Tests und Prüfergebnisse'
    ])
    expect(compare.findAll('.picks .origin').map((origin) => origin.text())).toEqual([
      expect.stringMatching(/^Du · /),
      expect.stringMatching(/^Claude · /)
    ])
    expect(compareSource).toMatch(/\.compare \{[^}]*container-type: inline-size/)
    expect(compareSource).toMatch(
      /@container \(max-width: \d+px\) \{\s*\.pair \{\s*grid-template-columns: minmax\(0, 1fr\);/
    )
    // Eine andere erste Version wählen vergleicht neu.
    await compare.get('.picks select').setValue('1')
    await flushPromises()
    expect(store.api.compare).toHaveBeenLastCalledWith({ id, from: 1, to: 4 })
    await wrapper.get('.compare .close').trigger('click')
    await flushPromises()
    expect(wrapper.find('.compare').exists()).toBe(false)
    expect(document.activeElement).toBe(row(wrapper, 3).get('.compare-open').element)
  })

  it('zeigt einen heute privaten Abschnitt im Vergleich nur als „Privat“ ohne Text (S-37)', async () => {
    // Ohne Zeile in den Rechten ist ein Abschnitt privat (D34); „tests“ ist freigegeben.
    const sections = [{ section: 'tests', role: 'read', confirm: false, export: true }]
    const { wrapper } = await page({
      structure: () => Promise.resolve({ value: [] }),
      access: () => Promise.resolve({ value: { sections, grants: [] } })
    })
    await row(wrapper, 3).get('.compare-open').trigger('click')
    await flushPromises()
    const compare = wrapper.get('.compare')
    const [notes, tests] = compare.findAll('.section')
    expect(notes!.get('h4').text()).toBe('notes · Privat')
    expect(notes!.findAll('.difference')).toHaveLength(0)
    expect(notes!.text()).not.toContain('Ziel')
    expect(tests!.get('h4').text()).toBe('Tests und Prüfergebnisse')
    expect(tests!.text()).toContain('Unit grün')
  })

  it('stellt nur einen Abschnitt aus Version 3 her; es entsteht Version 5', async () => {
    const { wrapper, store } = await page()
    await row(wrapper, 3).get('.restore-open').trigger('click')
    await flushPromises()
    const scope = wrapper.get<HTMLSelectElement>('.compare .scope select')
    expect(document.activeElement).toBe(scope.element)
    expect(scope.findAll('option').map((option) => option.text())).toEqual([
      'Gesamter Inhalt',
      'notes',
      'Tests und Prüfergebnisse'
    ])
    await scope.setValue('tests')
    await wrapper.get('.compare .restore-scope').trigger('click')
    await flushPromises()
    expect(store.api.restore).toHaveBeenCalledWith({
      id,
      operationId: expect.any(String),
      base: 4,
      from: 3,
      selection: { sections: ['tests'] }
    })
    expect(wrapper.get('.versions .status').text()).toBe('Wiederhergestellt als Version 5')
    expect(wrapper.findAll('.versions .row strong')[0]!.text()).toBe('Version 5')
    expect(store.api.compare).toHaveBeenLastCalledWith({ id, from: 3, to: 5 })
  })
})
