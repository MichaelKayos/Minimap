import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import NativeExcerpts from '@src/renderer/src/components/sessions/NativeExcerpts.vue'

// Arbeitsstand aus Gesprächsauszügen (M15, Ticket 59; D07, D09, Clickdummy „Aus Chat erstellen“).

const rows: NativeRow[] = [
  { kind: 'user', id: 'u1', text: 'Die Git-Leiste soll in den Seitenbereich.' },
  { kind: 'assistant', id: 'a1' },
  { kind: 'user', id: 'u2', text: 'Danke' }
]
const texts = new Map([['a1', 'Entscheidung: rechts, aufklappbar.']])
const open = { id: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11', projectId: 'p', title: 'Offen', revision: 2 }
const made = { id: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12', projectId: 'p', title: 'Git-Leiste', revision: 1 }

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})

function setup(
  create = vi.fn().mockResolvedValue({ value: { ...made, created: 1, updated: 1, entries: [], conflicts: [] } })
) {
  const { wrapper, api, pinia } = mountWithApp(NativeExcerpts, {
    attach: true,
    props: { rows, texts, title: 'Git-Leiste' },
    api: {
      workContexts: {
        create,
        saveDraft: vi.fn(),
        discardDraft: vi.fn(),
        attachSession: vi.fn(),
        grant: vi.fn()
      }
    }
  })
  mounted.push(wrapper)
  const contexts = useWorkContextsStore(pinia)
  contexts.current = { ...open, created: 1, updated: 1, entries: [], conflicts: [] }
  return { wrapper, api, contexts }
}

/** Nichts darf geschrieben, zugeordnet oder freigegeben worden sein. */
function untouched(api: ReturnType<typeof setup>['api']) {
  expect(api.workContexts.create).not.toHaveBeenCalled()
  expect(api.workContexts.saveDraft).not.toHaveBeenCalled()
  expect(api.workContexts.discardDraft).not.toHaveBeenCalled()
  expect(api.workContexts.attachSession).not.toHaveBeenCalled()
}

it('übernimmt nur ausdrücklich gewählte Auszüge in einen bearbeitbaren Entwurf', async () => {
  const { wrapper, api } = setup()
  const boxes = wrapper.findAll<HTMLInputElement>('.excerpt input')
  expect(boxes).toHaveLength(3)
  expect(boxes.every((box) => !box.element.checked)).toBe(true)
  expect(wrapper.get('.review').attributes('disabled')).toBeDefined()
  await boxes[1]!.setValue(true)
  await boxes[0]!.setValue(true)
  await wrapper.get('.review').trigger('click')
  const goal = wrapper.get<HTMLTextAreaElement>('.goal')
  expect(goal.element.value).toBe('Die Git-Leiste soll in den Seitenbereich.\n\nEntscheidung: rechts, aufklappbar.')
  untouched(api)
})

it('Abbrechen schreibt nichts, auch nach bearbeitetem Entwurf', async () => {
  const { wrapper, api, contexts } = setup()
  await wrapper.findAll('.excerpt input')[0]!.setValue(true)
  await wrapper.get('.review').trigger('click')
  await wrapper.get('.goal').setValue('Geändert')
  await wrapper.findAll('.buttons button')[0]!.trigger('click')
  await flushPromises()
  expect(wrapper.emitted('close')).toHaveLength(1)
  untouched(api)
  expect(contexts.current?.id).toBe(open.id)
})

it('legt mit dem bearbeiteten Entwurf an, ohne den geöffneten Stand zu wechseln', async () => {
  const { wrapper, api, contexts } = setup()
  await wrapper.findAll('.excerpt input')[2]!.setValue(true)
  await wrapper.get('.review').trigger('click')
  await wrapper.get('.goal').setValue('Ziel: Git-Leiste rechts')
  await wrapper.get('.create').trigger('click')
  await flushPromises()
  expect(api.workContexts.create).toHaveBeenCalledExactlyOnceWith({
    operationId: expect.any(String),
    title: 'Git-Leiste',
    template: 'feature',
    entries: [{ id: expect.any(String), section: 'goal', text: 'Ziel: Git-Leiste rechts' }]
  })
  expect(contexts.current?.id).toBe(open.id)
  expect(contexts.contexts.map((item) => item.id)).toContain(made.id)
  // Keine Zuordnung zur Quelle, keine Freigabe.
  expect(api.workContexts.attachSession).not.toHaveBeenCalled()
  expect(api.workContexts.grant).not.toHaveBeenCalled()
  expect(wrapper.get('[role=status]').text()).toBe('Git-Leiste angelegt')
  await wrapper.get('.handoff').trigger('click')
  expect(wrapper.emitted('handoff')).toEqual([[made.id]])
})

it('behält nach einem Fehler Auswahl und Entwurf', async () => {
  const { wrapper } = setup(vi.fn().mockResolvedValue({ reason: 'storage' }))
  await wrapper.findAll('.excerpt input')[0]!.setValue(true)
  await wrapper.get('.review').trigger('click')
  await wrapper.get('.goal').setValue('Mein Entwurf')
  await wrapper.get('.create').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toBe('Nicht angelegt. Auswahl und Entwurf bleiben erhalten.')
  expect(wrapper.get<HTMLTextAreaElement>('.goal').element.value).toBe('Mein Entwurf')
})
