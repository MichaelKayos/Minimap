// Ticket 51: Der C4-Editor im Baustein architecture. Änderungen wirken auf einen Vorschlag gegen die gezeigte Fassung;
// der Baustein zeigt die Kandidatenfassung. Eine Umbenennung erscheint in der Sicht, eine ungültige Löschung, ein
// ungültiger JSON-Import und eine veraltete baseVersion stehen als Wort da, und der vorige Stand bleibt.
import { flushPromises } from '@vue/test-utils'
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import { describe, expect, it } from 'vitest'
import QuickBlock from '@src/renderer/src/components/interactions/QuickBlock.vue'
import { explorer } from '@src/shared/contract/explorer'
import { interactions } from '@src/shared/contract/interactions'
import { de } from '@src/shared/i18n/de'
import type { FrameItem } from '@src/shared/interactions/frame'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const t = de.interactions.c4Editor
const frame = quickFrameOf({ type: 'architecture', ...c4.model })!
const item: FrameItem = {
  interactionId: 'i51',
  version: 1,
  sessionId: sid('s1'),
  state: 'published',
  block: 'architecture',
  purpose: 'report',
  question: frame.question,
  architecture: frame.architecture!
}

type Revised = { version: number } | { reason: 'conflict'; path: string }

function mount(revise: (input: { expected: number }) => Revised | Promise<Revised>) {
  const api = createFakeApi()
  api.answer(explorer.existingFiles, (entries) => entries.map(() => null))
  const sent: unknown[] = []
  api.answer(interactions.reviseModel, (input) => {
    sent.push(input)
    return revise(input)
  })
  const mounted = mountWithApp(QuickBlock, { props: { item, block: 'architecture', locked: true }, attach: true, api })
  return { ...mounted, sent }
}

type Mounted = ReturnType<typeof mount>
const get = ({ wrapper }: Mounted, test: string) => wrapper.get(`[data-test="${test}"]`)

async function open(mounted: Mounted): Promise<void> {
  await get(mounted, 'c4-edit').trigger('click')
  await flushPromises()
}

async function rename(mounted: Mounted, id: string, label: string): Promise<void> {
  await get(mounted, 'c4-element-pick').setValue(id)
  await get(mounted, 'c4-element-label').setValue(label)
  await get(mounted, 'c4-element-form').trigger('submit')
  await flushPromises()
}

describe('C4-Editor', () => {
  it('zeigt eine Umbenennung sofort in der Sicht und nennt die betroffenen Sichten', async () => {
    const mounted = mount(() => ({ version: 2 }))
    await open(mounted)
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.unchanged)
    await rename(mounted, 'mini', 'Minimap-App')
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.draft)
    expect(mounted.wrapper.get('[data-c4-element="mini"]').text()).toContain('Minimap-App')
    expect(get(mounted, 'c4-affected').text()).toContain(de.interactions.architecture.viewKind.context)
    mounted.wrapper.unmount()
  })

  it('weist das Entfernen eines verwendeten Elements mit Wort und Stelle ab', async () => {
    const mounted = mount(() => ({ version: 2 }))
    await open(mounted)
    await get(mounted, 'c4-element-pick').setValue('mini')
    await flushPromises()
    await get(mounted, 'c4-element-remove').trigger('click')
    await flushPromises()
    expect(get(mounted, 'c4-edit-refusal').text()).toBe(t.refusal(t.rules.referenced, '/elements/4/parent'))
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.unchanged)
    mounted.wrapper.unmount()
  })

  it('prüft einen JSON-Import mit Form und Fachregeln und behält bei Fehlern das Modell', async () => {
    const mounted = mount(() => ({ version: 2 }))
    await open(mounted)
    await get(mounted, 'c4-tab-json').trigger('click')
    await get(mounted, 'c4-json-text').setValue('{"title": "x"}')
    await get(mounted, 'c4-json-import').trigger('click')
    await flushPromises()
    expect(get(mounted, 'c4-edit-refusal').text()).toContain(t.rules.form)
    const broken = {
      ...c4.model,
      relations: [{ ...c4.model.relations[0], to: 'fehlt' }, ...c4.model.relations.slice(1)]
    }
    await get(mounted, 'c4-json-text').setValue(JSON.stringify(broken))
    await get(mounted, 'c4-json-import').trigger('click')
    await flushPromises()
    expect(get(mounted, 'c4-edit-refusal').text()).toBe(t.refusal(t.rules.unknown_endpoint, '/relations/0/to'))
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.unchanged)
    mounted.wrapper.unmount()
  })

  it('übernimmt den Vorschlag gegen die gebundene Fassung', async () => {
    const mounted = mount(() => ({ version: 2 }))
    await open(mounted)
    await rename(mounted, 'mini', 'Minimap-App')
    await get(mounted, 'c4-adopt').trigger('click')
    await flushPromises()
    expect(mounted.sent).toMatchObject([{ interactionId: 'i51', expected: 1, model: { title: c4.model.title } }])
    expect(get(mounted, 'c4-outcome').text()).toBe(t.adopted(2))
    mounted.wrapper.unmount()
  })

  it('behält nach dem Übernehmen die Formulare, auch wenn die neue Fassung vor der Antwort kommt', async () => {
    const adopted = quickFrameOf({ type: 'architecture', ...c4.model, title: 'Übernommen' })!
    // Der Hauptprozess meldet die neue Fassung (`changed`) vor der Antwort auf die Übernahme.
    const mounted: Mounted = mount(async () => {
      await mounted.wrapper.setProps({ item: { ...item, version: 2, architecture: adopted.architecture! } })
      await flushPromises()
      return { version: 2 }
    })
    await open(mounted)
    await rename(mounted, 'mini', 'Minimap-App')
    await get(mounted, 'c4-adopt').trigger('click')
    await flushPromises()
    expect(get(mounted, 'c4-outcome').text()).toBe(t.adopted(2))
    expect(mounted.wrapper.find('[data-test="c4-element-form"]').exists()).toBe(true)
    expect(get(mounted, 'c4-proposal-base').text()).toBe(t.against(2))
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.unchanged)
    mounted.wrapper.unmount()
  })

  it('verwirft den Vorschlag ohne Übernahme und zeigt wieder die gezeigte Fassung', async () => {
    const mounted = mount(() => ({ version: 2 }))
    await open(mounted)
    expect(get(mounted, 'c4-discard').attributes('disabled')).toBeDefined()
    await rename(mounted, 'mini', 'Minimap-App')
    await get(mounted, 'c4-discard').trigger('click')
    await flushPromises()
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.unchanged)
    expect(mounted.wrapper.get('[data-c4-element="mini"]').text()).not.toContain('Minimap-App')
    expect(mounted.wrapper.find('[data-test="c4-element-form"]').exists()).toBe(true)
    expect(mounted.sent).toEqual([])
    mounted.wrapper.unmount()
  })

  it('zeigt eine veraltete baseVersion als Wort und lässt den Vorschlag stehen', async () => {
    const mounted = mount(() => ({ reason: 'conflict', path: '/baseVersion' }))
    await open(mounted)
    await rename(mounted, 'mini', 'Minimap-App')
    await get(mounted, 'c4-adopt').trigger('click')
    await flushPromises()
    expect(get(mounted, 'c4-outcome').text()).toBe(t.reasons.conflict)
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.draft)
    expect(mounted.wrapper.get('[data-c4-element="mini"]').text()).toContain('Minimap-App')
    mounted.wrapper.unmount()
  })

  it('ist veraltet, sobald eine neuere Fassung kommt, und übernimmt erst nach dem Abgleich', async () => {
    const mounted = mount(() => ({ version: 3 }))
    await open(mounted)
    await rename(mounted, 'mini', 'Minimap-App')
    const newer = quickFrameOf({ type: 'architecture', ...c4.model, title: 'Neue Fassung' })!
    await mounted.wrapper.setProps({ item: { ...item, version: 2, architecture: newer.architecture! } })
    await flushPromises()
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.stale)
    expect(get(mounted, 'c4-adopt').attributes('disabled')).toBeDefined()
    await get(mounted, 'c4-rebase').trigger('click')
    await flushPromises()
    expect(get(mounted, 'c4-proposal-base').text()).toBe(t.against(2))
    await get(mounted, 'c4-adopt').trigger('click')
    await flushPromises()
    expect(mounted.sent).toMatchObject([{ expected: 2, model: { title: 'Neue Fassung' } }])
    mounted.wrapper.unmount()
  })

  it('importiert gültiges JSON als Entwurf und übernimmt es', async () => {
    const mounted = mount(() => ({ version: 2 }))
    await open(mounted)
    await get(mounted, 'c4-tab-json').trigger('click')
    await get(mounted, 'c4-json-text').setValue(JSON.stringify({ ...c4.model, title: 'Importiert' }))
    await get(mounted, 'c4-json-import').trigger('click')
    await flushPromises()
    expect(mounted.wrapper.find('[data-test="c4-edit-refusal"]').exists()).toBe(false)
    expect(get(mounted, 'c4-proposal-status').text()).toBe(t.status.draft)
    await get(mounted, 'c4-adopt').trigger('click')
    await flushPromises()
    expect(mounted.sent).toMatchObject([{ expected: 1, model: { title: 'Importiert' } }])
    mounted.wrapper.unmount()
  })

  it('ändert die Reihenfolge des Ablaufs in der Schrittliste', async () => {
    const mounted = mount(() => ({ version: 2 }))
    await open(mounted)
    await get(mounted, 'c4-tab-view').trigger('click')
    await get(mounted, 'c4-view-pick').setValue('dynamic')
    await flushPromises()
    await get(mounted, 'c4-step-down-0').trigger('click')
    await get(mounted, 'c4-view-form').trigger('submit')
    await flushPromises()
    await get(mounted, 'c4-adopt').trigger('click')
    await flushPromises()
    const sent = mounted.sent[0] as { model: { views: { id: string; links: string[] }[] } }
    expect(sent.model.views.find((view) => view.id === 'dynamic')?.links).toEqual([
      'bind',
      'invoke',
      'deliver',
      'write'
    ])
    mounted.wrapper.unmount()
  })
})
