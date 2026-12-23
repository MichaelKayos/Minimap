// Ticket 47: Der Baustein style im App-Rahmen. Drei Richtungen an denselben Beispieldaten, Wechsel und Anpassung
// setzen nur den lokalen Entwurf (select, nie send), Fixierungen tragen ein Wort, ein gemerkter Stand lässt sich
// vergleichen, und die Vorschau im Fuß zeigt Eigenschaften, Fixierungen und den Kommentar mit Bezug vor dem Senden.
import { flushPromises } from '@vue/test-utils'
import quick from '@fixtures/agent-driven-interactions/quick/style.json'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { styleFrameSchema } from '@src/shared/interactions/quick/style'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i47',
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

function mountFrame(item: FrameItem = base) {
  const api = createFakeApi()
  let values: ComposeValues | undefined = item.values
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.select, (input) => {
    if ('values' in input) values = input.values
    return { ...item, ...(values && { values }), shownHere: true }
  })
  const mounted = mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: { ...item, ...(values && { values }), shownHere: true } })
  }
  return { ...mounted, sync, current: () => values }
}

type Mounted = ReturnType<typeof mountFrame>
const direction = (mounted: Mounted, id: string) =>
  mounted.wrapper.get<HTMLInputElement>(`[data-test="style-direction-${id}"] input`)
const property = (mounted: Mounted, name: string) => mounted.wrapper.get(`[data-test="style-property-${name}"]`)

describe('Baustein style im App-Rahmen', () => {
  it('zeigt jede Richtung an denselben Beispieldaten, ohne Vorauswahl und ohne Versand', async () => {
    const mounted = mountFrame()
    await flushPromises()
    const specimens = mounted.wrapper.findAll('[data-test="style-directions"] [data-test="style-specimen"]')
    expect(specimens).toHaveLength(3)
    // Gleicher Inhalt, verschiedene Gestaltung.
    expect(new Set(specimens.map((specimen) => specimen.text())).size).toBe(1)
    expect(new Set(specimens.map((specimen) => specimen.classes().join(' '))).size).toBe(3)
    expect(mounted.wrapper.findAll('[data-test="style-directions"] input:checked')).toHaveLength(0)
    expect(mounted.wrapper.get('[data-test="style-current"]').text()).toContain('Vorschau · Studio')
    expect(mounted.wrapper.get('[data-test="send"]').attributes('disabled')).toBeDefined()
  })

  it('wechselt die Richtung als ganzen lokalen Entwurf und sendet dabei nichts', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await direction(mounted, 'journal').setValue(true)
    await mounted.sync()
    expect(mounted.api.interactions.select).toHaveBeenCalledTimes(1)
    expect(mounted.api.interactions.select).toHaveBeenCalledWith({
      interactionId: 'i47',
      version: 1,
      values: {
        directionId: 'journal',
        layout: 'editorial',
        palette: 'paper',
        typeface: 'serif',
        density: 'airy',
        locked: [],
        target: 'page'
      }
    })
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
    expect(mounted.wrapper.get('[data-test="style-current"]').text()).toContain('Entwurf · Journal')
  })

  it('behält die fixierte Farbwelt beim Richtungswechsel und nennt die Fixierung als Wort', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await direction(mounted, 'studio').setValue(true)
    await mounted.sync()
    await property(mounted, 'palette').get('[data-test="style-lock"]').trigger('click')
    await mounted.sync()
    expect(property(mounted, 'palette').get('[data-test="style-lock-state"]').text()).toBe('Fixiert')
    expect(property(mounted, 'palette').get('select').attributes('disabled')).toBeDefined()
    await direction(mounted, 'grid').setValue(true)
    await mounted.sync()
    expect(mounted.current()).toMatchObject({
      directionId: 'grid',
      palette: 'ink',
      layout: 'ledger',
      locked: ['palette']
    })
    await property(mounted, 'palette').get('[data-test="style-lock"]').trigger('click')
    await mounted.sync()
    expect(property(mounted, 'palette').get('[data-test="style-lock-state"]').text()).toBe('Frei')
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
  })

  it('vergleicht einen gemerkten Stand mit dem aktuellen Entwurf', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await direction(mounted, 'studio').setValue(true)
    await mounted.sync()
    await mounted.wrapper.get('[data-test="style-pin"]').trigger('click')
    await property(mounted, 'typeface').get('select').setValue('mono')
    await mounted.sync()
    expect(mounted.wrapper.get('[data-test="style-pinned"]').text()).toContain('Gemerkt · Studio')
    expect(mounted.wrapper.get('[data-test="style-difference"]').text()).toBe('Anders: Schrift')
    expect(mounted.wrapper.get('[data-test="style-pin"]').attributes('aria-pressed')).toBe('true')
  })

  it('zeigt Eigenschaften, Fixierungen und den Kommentar mit Bezug vor dem Senden', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await direction(mounted, 'journal').setValue(true)
    await mounted.sync()
    await property(mounted, 'palette').get('[data-test="style-lock"]').trigger('click')
    await mounted.sync()
    await mounted.wrapper.get('[data-test="style-target"]').setValue('heading')
    await mounted.sync()
    const comment = mounted.wrapper.get('[data-test="style-comment"]')
    await comment.setValue('<b>ruhiger</b>')
    await mounted.sync()
    expect(mounted.wrapper.get('[data-test="draft"]').text()).toBe(
      'Richtung: Journal · Aufbau: Magazin · Farbwelt: Papier (fixiert) · Schrift: Serif · Abstände: Luftig · ' +
        'Keine Abweichungen · Kommentar zu Überschrift: <b>ruhiger</b>'
    )
    // Markup bleibt Text: kein Element aus dem Kommentar.
    expect(mounted.wrapper.find('[data-test="draft"] b').exists()).toBe(false)
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
    await mounted.wrapper.get('[data-test="send"]').trigger('click')
    await flushPromises()
    expect(mounted.api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'send',
        values: expect.objectContaining({ locked: ['palette'], target: 'heading' })
      })
    )
  })

  it('sendet einen eben getippten Kommentar mit Strg+Enter, ohne das Feld zu verlassen', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await direction(mounted, 'studio').setValue(true)
    await mounted.sync()
    const comment = mounted.wrapper.get('[data-test="style-comment"]')
    await comment.setValue('Mehr Luft')
    await mounted.sync()
    await comment.trigger('keydown', { key: 'Enter', ctrlKey: true })
    await flushPromises()
    expect(mounted.api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'send', values: expect.objectContaining({ comment: 'Mehr Luft' }) })
    )
  })

  it('bleibt mit der Tastatur bedienbar: native Optionsfelder einer Gruppe und Auswahllisten', async () => {
    const mounted = mountFrame()
    await flushPromises()
    const radio = direction(mounted, 'studio')
    expect(radio.attributes('type')).toBe('radio')
    expect(mounted.wrapper.findAll('[data-test="style-directions"] input[type="radio"]')).toHaveLength(3)
    expect(
      new Set(mounted.wrapper.findAll('[data-test="style-directions"] input').map((input) => input.attributes('name')))
        .size
    ).toBe(1)
    expect(mounted.wrapper.findAll('[data-test="style-controls"] select')).toHaveLength(4)
  })

  it('unterscheidet die drei Richtungen in jeder der vier Eigenschaften', async () => {
    const mounted = mountFrame()
    await flushPromises()
    const specimens = mounted.wrapper.findAll('[data-test="style-directions"] [data-test="style-specimen"]')
    for (const prefix of ['layout-', 'palette-', 'face-', 'density-']) {
      const keys = specimens.map((specimen) => specimen.classes().filter((name) => name.startsWith(prefix)))
      expect(keys.every((each) => each.length === 1)).toBe(true)
      expect(new Set(keys.flat()).size).toBe(3)
    }
  })

  it('bleibt in der schmalen Ansicht bedienbar und zeigt dieselben Daten', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await direction(mounted, 'journal').setValue(true)
    await mounted.sync()
    const wide = mounted.wrapper.get('[data-test="style-current"] [data-test="style-specimen"]').text()
    await mounted.wrapper.get('[data-test="style-width-narrow"]').trigger('click')
    const viewport = mounted.wrapper.get('[data-test="style-current"] .viewport')
    expect(viewport.attributes('data-width')).toBe('narrow')
    expect(viewport.attributes('style')).toContain('width: 320px')
    expect(mounted.wrapper.get('[data-test="style-width-narrow"]').attributes('aria-pressed')).toBe('true')
    expect(mounted.wrapper.get('[data-test="style-current"] [data-test="style-specimen"]').text()).toBe(wide)
    await property(mounted, 'density').get('select').setValue('compact')
    await mounted.sync()
    expect(mounted.current()).toMatchObject({ directionId: 'journal', density: 'compact' })
  })

  it('nennt ohne Kommentar den Bezug, der mit der Antwort geht', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await direction(mounted, 'studio').setValue(true)
    await mounted.sync()
    await mounted.wrapper.get('[data-test="style-target"]').setValue('figures')
    await mounted.sync()
    expect(mounted.current()).toMatchObject({ target: 'figures' })
    expect(mounted.wrapper.get('[data-test="draft"]').text()).toContain('Bezug: Zahlen')
  })
})
