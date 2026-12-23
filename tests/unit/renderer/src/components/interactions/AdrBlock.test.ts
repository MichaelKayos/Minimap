// Ticket 53: Der Baustein adr zeigt den Modellstand als Wort und die Varianten mit Nachteil. Erst nach dem Senden
// steht die Übernahme in die ADR-Datei bereit: „Abbrechen“ fragt den Hauptprozess nicht, ein veralteter Modellstand
// steht als eigenes Wort da und schließt die Vorschau, erst „Übernehmen“ schreibt.
import { flushPromises } from '@vue/test-utils'
import adr from '@fixtures/agent-driven-interactions/quick/adr.json'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AdrBlock from '@src/renderer/src/components/interactions/AdrBlock.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { lineDiff } from '@src/shared/util/line-diff'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const frame = quickFrameOf(adr.bound.content)!
const open: FrameItem = {
  interactionId: 'i53',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'adr',
  question: frame.question,
  compose: frame.compose!,
  adr: frame.adr!
}
const answered: FrameItem = {
  ...open,
  state: 'answered',
  sent: { kind: 'answer', values: adr.answer, delivery: 'stored' }
}
const PATH = adr.bound.content.document.path
const preview = {
  kind: 'adr' as const,
  path: PATH,
  version: 1,
  fileVersion: null,
  diff: lineDiff('', '## CSV-Import\nNachteil: Mehr Formate.\n'),
  adopted: false
}

afterEach(() => vi.restoreAllMocks())

function mountBlock(item: FrameItem) {
  const api = createFakeApi()
  api.answer(interactions.adoptionPreview, () => preview)
  api.answer(interactions.adopt, () => ({ written: true }))
  const mounted = mountWithApp(AdrBlock, { props: { item }, api })
  const click = async (test: string) => {
    await mounted.wrapper.get(`[data-test="${test}"]`).trigger('click')
    await flushPromises()
  }
  return { ...mounted, api, click }
}

describe('Baustein adr', () => {
  it('nennt den Modellstand und die Varianten mit Nachteil, ohne Übernahme vor dem Senden', () => {
    const { wrapper } = mountBlock(open)
    expect(wrapper.get('[data-test="adr-model"]').text()).toBe('Modell Version 1 · Stand a1b2c3d')
    expect(wrapper.text()).toContain('Sonderfälle bleiben bei uns.')
    expect(wrapper.text()).toContain('Begründung')
    expect(wrapper.find('[data-test="grilling-adoption"]').exists()).toBe(false)
  })

  it('Abbrechen nach der Vorschau schreibt nichts, Übernehmen schreibt einmal', async () => {
    const { wrapper, api, click } = mountBlock(answered)
    const head = wrapper.get('[data-test="grilling-adoption"]')
    expect(head.attributes('aria-label')).toBe('ADR')
    expect(head.text()).toContain(PATH)
    await click('adoption-review')
    expect(wrapper.text()).toContain('Nachteil: Mehr Formate.')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Abbrechen')
      ?.trigger('click')
    expect(api.interactions.adopt).not.toHaveBeenCalled()
    await click('adoption-review')
    await click('adoption-confirm')
    expect(api.interactions.adopt).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-test="adoption-status"]').text()).toBe('Übernommen')
  })

  it('zeigt einen veralteten Modellstand als Wort und schließt die Vorschau', async () => {
    const { wrapper, api, click } = mountBlock(answered)
    await click('adoption-review')
    api.answer(interactions.adopt, () => ({ reason: 'conflict', path: '/model' }))
    await click('adoption-confirm')
    expect(wrapper.get('[data-test="adoption-problem"]').text()).toBe('Modell geändert, Entscheidung erneut prüfen')
    expect(wrapper.find('[data-test="adoption-confirm"]').exists()).toBe(false)
    api.answer(interactions.adoptionPreview, () => ({ reason: 'conflict', path: '/model' }))
    await click('adoption-review')
    expect(wrapper.get('[data-test="adoption-problem"]').text()).toBe('Modell geändert, Entscheidung erneut prüfen')
  })
})
