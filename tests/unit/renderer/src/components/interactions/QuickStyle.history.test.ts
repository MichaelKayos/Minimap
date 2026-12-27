// Ticket 48: Abweichungen, Stände, Rückkehr und Designregeln der Stilauswahl im App-Rahmen. Eine Änderung zeigt die
// Unterschiede zur Grundrichtung mit betroffenen Flächen, auch vor dem Senden; eine Wiederherstellung ergibt einen
// neuen Stand; eine weitere Variante lässt fixierte Eigenschaften stehen; der gemerkte Stand ist nach der Rückkehr
// und in einer neuen Fassung derselbe. Die Designregeln gehen erst nach Vorschau und „Übergeben“ hinaus; die
// Antworten des Hauptprozesses sind Fakes, keine Projektdatei.
import { flushPromises } from '@vue/test-utils'
import quick from '@fixtures/agent-driven-interactions/quick/style.json'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import QuickStyle from '@src/renderer/src/components/interactions/QuickStyle.vue'
import { useStyleMemoryStore } from '@src/renderer/src/stores/style-memory'
import { interactions } from '@src/shared/contract/interactions'
import { styleRules } from '@src/shared/contract/style-rules'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { styleFrameSchema } from '@src/shared/interactions/quick/style'
import { lineDiff } from '@src/shared/util/line-diff'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i48',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'style',
  title: quick.example.content.subject,
  question: { id: 'values', text: quick.example.content.subject, options: [] },
  style: v.parse(styleFrameSchema, quick.example.content)
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountFrame(item: FrameItem = base, pinia?: ReturnType<typeof mountWithApp>['pinia']) {
  const api = createFakeApi()
  let values: ComposeValues | undefined = item.values
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.select, (input) => {
    if ('values' in input) values = input.values
    return { ...item, ...(values && { values }), shownHere: true }
  })
  const mounted = mountWithApp(InteractionFrame, { props: { item }, attach: true, api, ...(pinia && { pinia }) })
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: { ...item, ...(values && { values }), shownHere: true } })
  }
  const click = async (test: string) => {
    await mounted.wrapper.get(`[data-test="${test}"]`).trigger('click')
    await sync()
  }
  return { ...mounted, sync, click, current: () => values }
}

type Mounted = ReturnType<typeof mountFrame>
const choose = async (mounted: Mounted, id: string) => {
  await mounted.wrapper.get<HTMLInputElement>(`[data-test="style-direction-${id}"] input`).setValue(true)
  await mounted.sync()
}
const property = (mounted: Mounted, name: string) => mounted.wrapper.get(`[data-test="style-property-${name}"]`)

describe('Stilauswahl: Abweichungen und Stände', () => {
  it('zeigt die Unterschiede zur Grundrichtung mit betroffenen Flächen, auch in der Vorschau vor dem Senden', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await choose(mounted, 'studio')
    expect(mounted.wrapper.get('[data-test="style-changes"]').text()).toContain('Keine Abweichungen')
    await property(mounted, 'typeface').get('select').setValue('serif')
    await mounted.sync()
    const changes = mounted.wrapper.get('[data-test="style-changes"]')
    expect(changes.text()).toContain('Abweichungen von Studio')
    expect(changes.findAll('[data-test="style-change"]').map((row) => row.text())).toEqual([
      'Schrift: Sans Serif → Serif'
    ])
    expect(mounted.wrapper.get('[data-test="style-areas"]').text()).toBe('Betroffen: Überschrift, Zahlen')
    expect(mounted.wrapper.get('[data-test="draft"]').text()).toContain(
      'Abweichungen von Studio: Schrift: Sans Serif → Serif; Betroffen: Überschrift, Zahlen'
    )
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
  })

  it('merkt Varianten als Stände, lässt die fixierte Farbwelt stehen und stellt Stand 1 als neuen Stand 3 her', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await choose(mounted, 'studio')
    await property(mounted, 'layout').get('[data-test="style-lock"]').trigger('click')
    await mounted.sync()
    await mounted.click('style-variant')
    expect(mounted.current()).toMatchObject({ layout: 'dashboard', palette: 'paper', locked: ['layout'] })
    const rounds = () => mounted.wrapper.findAll('[data-test^="style-round-"]').map((row) => row.text())
    expect(rounds()).toHaveLength(2)
    expect(rounds()[1]).toContain('Aktuell')
    await mounted.wrapper.get('[data-test="style-round-1"] [data-test="style-restore"]').trigger('click')
    await mounted.sync()
    expect(mounted.current()).toMatchObject({ directionId: 'studio', palette: 'ink', locked: ['layout'] })
    expect(rounds()).toHaveLength(3)
    expect(rounds()[2]).toContain('Stand 3 · Studio')
    expect(rounds()[2]).toContain('aus Stand 1')
    expect(rounds()[2]).toContain('Aktuell')
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
  })

  it('zeigt nach der Rückkehr denselben gemerkten Stand und dieselben Stände, auch in einer neuen Fassung', async () => {
    const first = mountFrame()
    await flushPromises()
    await choose(first, 'journal')
    await first.click('style-pin')
    await first.click('style-variant')
    const store = useStyleMemoryStore(first.pinia)
    const before = structuredClone(store.memoryOf('i48', 1))
    expect(before.pinned).toMatchObject({ directionId: 'journal' })
    first.wrapper.unmount()
    // Rückkehr: dieselbe Frage neu gezeigt, derselbe Speicher der Oberfläche.
    const again = mountFrame({ ...base, values: first.current()! }, first.pinia)
    await flushPromises()
    expect(useStyleMemoryStore(again.pinia).memoryOf('i48', 1)).toEqual(before)
    expect(again.wrapper.get('[data-test="style-pinned"]').text()).toContain('Gemerkt · Journal')
    expect(again.wrapper.findAll('[data-test^="style-round-"]')).toHaveLength(2)
    // Eine neue Fassung (Vorschlag des Agenten oder Wiederherstellung) übernimmt das Gemerkte.
    expect(useStyleMemoryStore(again.pinia).memoryOf('i48', 2, base.style)).toEqual(before)
  })
})

describe('Stilauswahl: Vorschlag ohne die gewählte Richtung', () => {
  it('zeigt den umgesetzten Entwurf: erste Richtung, fixierte Farbwelt und „neu prüfen“ als Wort', async () => {
    const content = {
      ...quick.example.content,
      directions: quick.example.content.directions.filter((direction) => direction.id !== 'journal')
    }
    // Derselbe Übertrag wie im Hauptprozess (draft-carry), damit Hauptprozess und Oberfläche zusammen geprüft sind.
    const values = quickTypeOf('style')?.carryValues?.(content as never, quick.answer as ComposeValues)
    expect(values).toMatchObject({ directionId: 'studio', palette: 'ink', locked: ['palette'] })
    const second: FrameItem = {
      ...base,
      version: 2,
      style: v.parse(styleFrameSchema, content),
      values: values!,
      recheck: ['values']
    }
    const mounted = mountFrame(second)
    await flushPromises()
    expect(mounted.wrapper.get<HTMLInputElement>('[data-test="style-direction-studio"] input').element.checked).toBe(
      true
    )
    expect(mounted.wrapper.find('[data-test="style-direction-journal"]').exists()).toBe(false)
    expect(property(mounted, 'palette').get('[data-test="style-lock-state"]').text()).toBe('Fixiert')
    expect(mounted.wrapper.get('[data-test="recheck"]').text()).toMatch(/prüfen/i)
  })
})

describe('Stilauswahl: Designregeln', () => {
  const answered: FrameItem = {
    ...base,
    state: 'answered',
    sent: { kind: 'answer', values: quick.answer, delivery: 'stored' }
  }
  const before = '# Gestaltung\n'

  function mountRules() {
    const api = createFakeApi()
    api.answer(interactions.adoptionPreview, () => ({
      kind: 'spec',
      path: 'DESIGN.md',
      version: 1,
      fileVersion: 'v1',
      diff: lineDiff(before, `${before}\n## Designregeln\n`),
      adopted: false
    }))
    api.answer(interactions.adopt, () => ({ written: true }))
    api.answer(styleRules.preview, () => ({
      path: '.minimap/studio/imports/',
      diff: lineDiff('', '## Designregeln\n')
    }))
    api.answer(styleRules.toStudio, () => ({ prototypeId: 'pr-1' }))
    const mounted = mountWithApp(QuickStyle, { props: { item: answered }, api })
    const click = async (test: string) => {
      await mounted.wrapper.get(`[data-test="${test}"]`).trigger('click')
      await flushPromises()
    }
    return { ...mounted, api, click }
  }

  it('zeigt den Entwurf als Text ohne Anfrage an den Hauptprozess', async () => {
    const { wrapper, api, click } = mountRules()
    await click('style-rules-toggle')
    const text = wrapper.get('[data-test="style-rules-text"]').text()
    expect(text).toContain('## Designregeln: Wochenbericht des Pilotteams')
    expect(text).toContain('- Farbwelt: Tinte (fixiert)')
    expect(api.interactions.adoptionPreview).not.toHaveBeenCalled()
  })

  it('schreibt ins Projekt erst nach Vorschau und „Übergeben“; Abbrechen schreibt nichts', async () => {
    const { wrapper, api, click } = mountRules()
    await click('style-rules-review')
    expect(api.interactions.adoptionPreview).toHaveBeenCalledWith({ interactionId: 'i48', version: 1 })
    expect(wrapper.html()).toContain('Geplante Änderung an DESIGN.md')
    await wrapper.findAll('[data-test="style-rules"] .actions button')[0]!.trigger('click')
    await flushPromises()
    expect(api.interactions.adopt).not.toHaveBeenCalled()
    await click('style-rules-review')
    await click('style-rules-confirm')
    expect(api.interactions.adopt).toHaveBeenCalledWith({ interactionId: 'i48', version: 1, fileVersion: 'v1' })
    expect(wrapper.get('[data-test="style-rules-status"]').text()).toBe('Übergeben')
  })

  it('legt im Studio erst nach Vorschau und „Übergeben“ einen Prototyp an', async () => {
    const { wrapper, api, click } = mountRules()
    await click('style-rules-target-studio')
    await click('style-rules-review')
    expect(api.styleRules.preview).toHaveBeenCalledWith({ interactionId: 'i48', version: 1 })
    expect(wrapper.text()).toContain('Neuer Prototyp ohne Quelle')
    expect(api.styleRules.toStudio).not.toHaveBeenCalled()
    await click('style-rules-confirm')
    expect(api.styleRules.toStudio).toHaveBeenCalledWith({ interactionId: 'i48', version: 1, confirmed: true })
    expect(wrapper.get('[data-test="style-rules-location"]').text()).toBe('.minimap/studio/imports/pr-1/DESIGN.md')
    expect(api.interactions.adopt).not.toHaveBeenCalled()
  })

  it('bricht die Übergabe ans Studio ab, ohne etwas anzulegen oder zu schreiben', async () => {
    const { wrapper, api, click } = mountRules()
    await click('style-rules-target-studio')
    await click('style-rules-review')
    expect(wrapper.find('[data-test="style-rules-preview"]').exists()).toBe(true)
    await click('style-rules-cancel')
    expect(wrapper.find('[data-test="style-rules-preview"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="style-rules-status"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="style-rules-location"]').exists()).toBe(false)
    // Auch ein Zielwechsel während der Vorschau verwirft sie nur.
    await click('style-rules-review')
    await click('style-rules-target-project')
    expect(wrapper.find('[data-test="style-rules-preview"]').exists()).toBe(false)
    expect(api.styleRules.preview).toHaveBeenCalledTimes(2)
    expect(api.styleRules.toStudio).not.toHaveBeenCalled()
    expect(api.interactions.adopt).not.toHaveBeenCalled()
    expect(api.interactions.adoptionPreview).not.toHaveBeenCalled()
  })

  it('bietet die Übergabe vor dem Senden nicht an', () => {
    const api = createFakeApi()
    const { wrapper } = mountWithApp(QuickStyle, {
      props: { item: { ...base, values: { ...quick.answer } } },
      api
    })
    expect(wrapper.find('[data-test="style-rules"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="style-rules-review"]').exists()).toBe(false)
  })
})
