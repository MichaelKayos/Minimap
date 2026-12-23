// Ticket 52: Im Baustein architecture wählt der Nutzer Hinweise, kommentiert sie, schreibt den Auftrag und prüft ihn
// in der Vorschau. Ohne Vorschau geht nichts hinaus; „Abbrechen“ fragt nichts mehr an; „Auftrag senden“ schickt genau
// die gezeigte Auswahl mit der gezeigten Sicht. Eine geänderte Auswahl schließt die Vorschau. Die Erreichbarkeit des
// gewählten Elements steht in beiden Richtungen mit dem Wort „laut Modell“, Belege und Status als Wort.
import { flushPromises } from '@vue/test-utils'
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import { afterEach, describe, expect, it, vi } from 'vitest'
import QuickBlock from '@src/renderer/src/components/interactions/QuickBlock.vue'
import { explorer } from '@src/shared/contract/explorer'
import type { FrameItem } from '@src/shared/interactions/frame'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const frame = quickFrameOf({ type: 'architecture', ...c4.model })!
const item: FrameItem = {
  interactionId: 'i52',
  version: 1,
  sessionId: sid('s1'),
  state: 'published',
  block: 'architecture',
  purpose: 'report',
  question: frame.question,
  architecture: frame.architecture!
}

const review = {
  version: 1,
  evidence: {
    modelRevision: c4.model.revision,
    elements: [
      { id: 'user', state: 'assumption' as const },
      {
        id: 'chat',
        state: 'unchecked' as const,
        path: 'src/renderer/src/components/sessions/NativeDecision.vue',
        line: 85
      }
    ]
  },
  findings: [
    { id: 'assumption.mini', kind: 'assumption' as const, target: 'mini' },
    { id: 'unchecked_path.chat', kind: 'unchecked_path' as const, target: 'chat' }
  ]
}

afterEach(() => vi.restoreAllMocks())

function mount() {
  const api = createFakeApi()
  api.answer(explorer.existingFiles, (entries) => entries.map(() => null))
  api.interactionArchitecture.review.mockResolvedValue(review)
  api.interactionArchitecture.orderPreview.mockImplementation(async (input) => ({
    order: {
      revision: c4.model.revision,
      version: 1,
      viewId: input.viewId,
      findings: input.picks.map((pick) => ({ ...pick, kind: 'assumption' as const, target: 'mini' })),
      text: input.text
    },
    sessionId: sid('s1'),
    repeated: false
  }))
  api.interactionArchitecture.order.mockResolvedValue({ eventId: 'e1', sent: true })
  return mountWithApp(QuickBlock, { props: { item, block: 'architecture', locked: true }, attach: true, api })
}

type Wrapper = ReturnType<typeof mount>['wrapper']

async function openReview(wrapper: Wrapper) {
  await wrapper.get('[data-test="c4-review-open"]').trigger('click')
  await flushPromises()
}

async function prepared(wrapper: Wrapper) {
  await openReview(wrapper)
  await wrapper.get('[data-test="c4-finding"][data-id="assumption.mini"] [data-test="c4-finding-pick"]').setValue(true)
  await wrapper.get('[data-test="c4-finding-note"]').setValue('Quelle nachtragen')
  await wrapper.get('[data-test="c4-order-text"]').setValue('Bitte prüfen')
  await wrapper.get('[data-test="c4-order-prepare"]').trigger('click')
  await flushPromises()
}

describe('Prüfung und Auftrag im Baustein architecture', () => {
  it('zeigt Revision, Belege nach Zustand als Wort und die Hinweise mit stabiler ID', async () => {
    const { wrapper, api } = mount()
    await openReview(wrapper)
    expect(api.interactionArchitecture.review).toHaveBeenCalledWith({ interactionId: 'i52' })
    expect(wrapper.get('[data-test="c4-review-revisions"]').text()).toBe('Modell 144876501 · ohne Kopie')
    const evidence = wrapper.get('[data-test="c4-evidence"]').text()
    expect(evidence).toContain('Annahme')
    expect(evidence).toContain('Ungeprüft')
    expect(wrapper.findAll('[data-test="c4-finding"]').map((one) => one.attributes('data-id'))).toEqual([
      'assumption.mini',
      'unchecked_path.chat'
    ])
  })

  it('sendet erst nach der Vorschau genau die gezeigte Auswahl mit Sicht, Anmerkung und Text', async () => {
    const { wrapper, api } = mount()
    await prepared(wrapper)
    expect(api.interactionArchitecture.order).not.toHaveBeenCalled()
    const preview = wrapper.get('[data-test="c4-order-preview"]').text()
    expect(preview).toContain('assumption.mini')
    expect(preview).toContain('Quelle nachtragen')
    expect(preview).toContain('Bitte prüfen')
    await wrapper.get('[data-test="c4-order-send"]').trigger('click')
    await flushPromises()
    const sent = api.interactionArchitecture.order.mock.calls[0]?.[0]
    const shown = api.interactionArchitecture.orderPreview.mock.calls[0]?.[0]
    expect(sent).toEqual(shown)
    expect(sent).toMatchObject({
      interactionId: 'i52',
      version: 1,
      viewId: 'context',
      picks: [{ id: 'assumption.mini', note: 'Quelle nachtragen' }],
      text: 'Bitte prüfen'
    })
    expect(wrapper.get('[data-test="c4-order-status"]').text()).toBe('Gesendet')
  })

  it('„Abbrechen“ verwirft die Vorschau ohne Anfrage; eine geänderte Auswahl schließt sie', async () => {
    const { wrapper, api } = mount()
    await prepared(wrapper)
    await wrapper.get('[data-test="c4-order-cancel"]').trigger('click')
    expect(wrapper.find('[data-test="c4-order-preview"]').exists()).toBe(false)
    await wrapper.get('[data-test="c4-order-prepare"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="c4-order-preview"]').exists()).toBe(true)
    await wrapper
      .get('[data-test="c4-finding"][data-id="unchecked_path.chat"] [data-test="c4-finding-pick"]')
      .setValue(true)
    await flushPromises()
    expect(wrapper.find('[data-test="c4-order-preview"]').exists()).toBe(false)
    expect(api.interactionArchitecture.order).not.toHaveBeenCalled()
  })

  it('ohne Auswahl oder ohne Text lässt sich kein Auftrag prüfen', async () => {
    const { wrapper } = mount()
    await openReview(wrapper)
    expect(wrapper.get('[data-test="c4-order-prepare"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-test="c4-finding-pick"]').setValue(true)
    expect(wrapper.get('[data-test="c4-order-prepare"]').attributes('disabled')).toBeDefined()
  })

  it('nennt die Erreichbarkeit des gewählten Elements in beiden Richtungen laut Modell', async () => {
    const { wrapper } = mount()
    await wrapper.get('[data-test="c4-element"][data-c4-element="mini"]').trigger('click')
    const reach = wrapper.get('[data-test="c4-reach"]')
    expect(reach.text()).toContain('Erreichbarkeit laut Modell')
    expect(wrapper.get('[data-test="c4-reach-downstream"]').text()).toContain('(1 Schritt)')
    expect(wrapper.get('[data-test="c4-reach-upstream"]').text()).toContain('(1 Schritt)')
  })
})
