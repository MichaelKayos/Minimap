// Ticket 24 (Q35, Q40): „Exportieren“ nennt vor dem Export Versionen, Formate, aktiven Inhalt und die Grenzen ohne
// App; private Teile stehen nur da, wo es sie gibt, und sind nicht vorgewählt. Das Ergebnis steht als Wort da.
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InteractionExport from '@src/renderer/src/components/interactions/InteractionExport.vue'
import { useInteractionExportStore } from '@src/renderer/src/stores/interaction-export'
import { interactionExport } from '@src/shared/contract/interaction-export'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const T0 = Date.parse('2026-12-20T10:00:00Z')
const item: FrameItem = {
  interactionId: 'i1',
  version: 2,
  sessionId: sid('s1'),
  state: 'published',
  question: { id: 'quiz', text: 'Agentenwissen', options: [] }
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

function mountExport(outcome: () => object = () => ({ status: 'written' }), shown: FrameItem = item) {
  const api = createFakeApi()
  api.answer(interactions.versions, () => [
    { version: 2, savedAt: T0, current: true },
    { version: 1, savedAt: T0 - 60_000, current: false }
  ])
  const preview = vi.fn(({ version }: { version: number }) => ({
    offer: { answers: false, quizKey: true, quizAttempts: version === 2 },
    limits: ['static_view', 'no_script'],
    active: 'embedded_code' as const,
    formats: ['html', 'pdf', 'png', 'json']
  }))
  api.answer(interactionExport.preview, preview as never)
  const run = vi.fn(outcome)
  api.answer(interactionExport.export, run as never)
  const mounted = mountWithApp(InteractionExport, { props: { item: shown }, api, attach: true })
  return { ...mounted, preview, run }
}

const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((element) => element.textContent?.replace(/\s+/g, ' ').trim())

const labels = (name: string) =>
  [...document.querySelectorAll(`input[name="${name}"]`)].map((input) => input.parentElement?.textContent?.trim())

async function open(wrapper: ReturnType<typeof mountExport>['wrapper']) {
  await wrapper.get('[data-test="export-open"]').trigger('click')
  await flushPromises()
}

describe('Exportieren (Ticket 24)', () => {
  it('nennt Versionen, Formate, aktiven Inhalt und Grenzen vor dem Export; nichts Privates ist vorgewählt', async () => {
    const { wrapper } = mountExport()
    await open(wrapper)
    expect(labels('export-version')).toEqual(['Version 2 · gezeigt', 'Version 1'])
    expect(labels('export-format')).toEqual(['HTML', 'PDF', 'PNG', 'JSON'])
    expect(texts('[data-test="export-include"] label')).toEqual(['Lösungsschlüssel', 'Quizversuche'])
    const boxes = document.querySelectorAll<HTMLInputElement>('[data-test="export-include"] input')
    expect([...boxes].map((box) => box.checked)).toEqual([false, false])
    expect(texts('[data-test="export-active"]')).toEqual(['Aktiver Inhalt · Code nicht enthalten'])
    expect(texts('[data-test="export-limits"] li')).toEqual(['Statische Ansicht', 'Ohne Skripte'])
    wrapper.unmount()
  })

  it('exportiert nur mit dem, was ausdrücklich gewählt ist, und nennt das Ergebnis als Wort', async () => {
    const { wrapper, run } = mountExport()
    await open(wrapper)
    document.querySelectorAll<HTMLInputElement>('input[name="export-format"]')[1]?.click()
    document.querySelector<HTMLInputElement>('[data-test="export-quizKey"]')?.click()
    document.querySelector<HTMLFormElement>('.interaction-export form')?.requestSubmit()
    await flushPromises()
    expect(run).toHaveBeenCalledWith({
      interactionId: 'i1',
      version: 2,
      format: 'pdf',
      selection: { answers: false, quizKey: true, quizAttempts: false }
    })
    expect(texts('[data-test="export-outcome"]')).toEqual(['Exportiert'])
    wrapper.unmount()
  })

  it('zeigt Abbrechen im Dialog und einen Fehler als Wort', async () => {
    const cancelled = mountExport(() => ({ status: 'cancelled' }))
    await open(cancelled.wrapper)
    document.querySelector<HTMLFormElement>('.interaction-export form')?.requestSubmit()
    await flushPromises()
    expect(texts('[data-test="export-outcome"]')).toEqual(['Abgebrochen'])
    cancelled.wrapper.unmount()
    document.body.innerHTML = ''
    const failed = mountExport(() => ({ reason: 'unavailable' }))
    await open(failed.wrapper)
    document.querySelector<HTMLFormElement>('.interaction-export form')?.requestSubmit()
    await flushPromises()
    expect(texts('[data-test="export-outcome"]')).toEqual(['Nicht geschrieben'])
    failed.wrapper.unmount()
  })

  it('liest die Vorschau neu, wenn eine andere Version gewählt wird, und setzt die Auswahl zurück', async () => {
    const { wrapper, preview } = mountExport()
    await open(wrapper)
    document.querySelector<HTMLInputElement>('[data-test="export-quizAttempts"]')?.click()
    document.querySelectorAll<HTMLInputElement>('input[name="export-version"]')[1]?.click()
    await flushPromises()
    expect(preview).toHaveBeenLastCalledWith({ interactionId: 'i1', version: 1 })
    expect(texts('[data-test="export-include"] label')).toEqual(['Lösungsschlüssel'])
    wrapper.unmount()
  })
})

// I14 (Ticket 52): Bericht und SVG zeigen die Sicht, die der Baustein gerade zeigt, nicht immer die Ausgangssicht.
describe('Export einer Architekturansicht mit der aktiven Sicht (I14)', () => {
  const architecture: FrameItem = {
    ...item,
    architecture: { views: [{ id: 'context' }, { id: 'container' }] } as never
  }
  const submit = async () => {
    document.querySelector<HTMLFormElement>('.interaction-export form')?.requestSubmit()
    await flushPromises()
  }

  it('sendet die gezeigte Sicht der gezeigten Fassung mit', async () => {
    const { wrapper, run } = mountExport(undefined, architecture)
    useInteractionExportStore().showView('i1', 'container')
    await open(wrapper)
    await submit()
    expect(run).toHaveBeenLastCalledWith(expect.objectContaining({ version: 2, viewId: 'container' }))
    wrapper.unmount()
  })

  it('sendet keine Sicht für eine frühere Fassung und keine, die das Modell nicht kennt', async () => {
    const { wrapper, run } = mountExport(undefined, architecture)
    useInteractionExportStore().showView('i1', 'container')
    await open(wrapper)
    document.querySelectorAll<HTMLInputElement>('input[name="export-version"]')[1]?.click()
    await flushPromises()
    await submit()
    expect(run).toHaveBeenLastCalledWith(expect.not.objectContaining({ viewId: expect.anything() }))
    useInteractionExportStore().showView('i1', 'fremd')
    document.querySelectorAll<HTMLInputElement>('input[name="export-version"]')[0]?.click()
    await flushPromises()
    await submit()
    expect(run).toHaveBeenLastCalledWith(expect.not.objectContaining({ viewId: expect.anything() }))
    wrapper.unmount()
  })
})
