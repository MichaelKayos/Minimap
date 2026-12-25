import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { INKS } from '@src/shared/whiteboard/board'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { mountWhiteboard } from './WhiteboardSurface.testutil'

enableAutoUnmount(afterEach)

describe('Whiteboard über der App (app-whiteboards/02)', () => {
  it('Fläche, Leiste und alle Knöpfe haben Namen, deutsch und englisch', () => {
    const names = (language: 'de' | 'en') => {
      const { wrapper, surface } = mountWhiteboard('pen', language)
      const all = [
        surface.attributes('aria-label'),
        wrapper.get('[role="toolbar"]').attributes('aria-label'),
        ...wrapper.findAll('button').map((button) => button.attributes('aria-label'))
      ]
      wrapper.unmount()
      return all
    }
    const colors = ['Weiß', 'Blau', 'Gelb', 'Rot']
    expect(names('de')).toEqual([
      'Auf der App zeichnen',
      'Whiteboard',
      'Laserpointer',
      'Stift',
      'Pfeil',
      ...colors,
      'Rückgängig',
      'Alles löschen',
      'Whiteboard schließen'
    ])
    expect(names('en')).toContain('Clear all')
    expect(names('en')).not.toContain('Alles löschen')
  })

  it('zeichnet Stift und Pfeil dort, wo gezogen wurde, in der gewählten Farbe', async () => {
    const { wrapper, button, drag, strokes } = mountWhiteboard()
    expect(button('Rot').attributes('aria-pressed')).toBe('true')
    await drag([10, 10], [20, 10], [30, 20])
    await button('Blau').trigger('click')
    await button('Pfeil').trigger('click')
    expect(button('Pfeil').attributes('aria-pressed')).toBe('true')
    await drag([0, 0], [50, 50], [100, 0])
    expect(strokes()[0]).toBe('M10,10 Q20,10 25,15 L30,20')
    expect(strokes()[1]).toContain('M0,0 L100,0 ')
    const colors = wrapper.findAll('.strokes path').map((path) => path.attributes('stroke'))
    expect(colors).toEqual([INKS.red, INKS.blue])
  })

  it('ein Klick und die rechte Maustaste hinterlassen nichts', async () => {
    const { surface, drag, strokes } = mountWhiteboard()
    await drag([10, 10], [12, 11])
    await surface.trigger('pointerdown', { button: 2, clientX: 0, clientY: 0 })
    await surface.trigger('pointermove', { clientX: 90, clientY: 90 })
    await surface.trigger('pointerup')
    expect(strokes()).toEqual([])
  })

  it('„Rückgängig“ und „Alles löschen“ wirken und sind sonst gesperrt', async () => {
    const { button, drag, strokes, press } = mountWhiteboard()
    expect(button('Rückgängig').attributes()).toHaveProperty('disabled')
    expect(button('Alles löschen').attributes()).toHaveProperty('disabled')
    await drag([0, 0], [50, 50])
    await drag([0, 0], [90, 90])
    await button('Alles löschen').trigger('click')
    expect(strokes()).toHaveLength(0)
    await button('Rückgängig').trigger('click')
    expect(strokes()).toHaveLength(2)
    await press('z', { ctrlKey: true })
    expect(strokes()).toHaveLength(1)
  })

  it('sperrt sich ein Knopf der Leiste mit seinem Klick, geht der Fokus in die Fläche', async () => {
    const { button, drag, surface } = mountWhiteboard()
    for (const name of ['Rückgängig', 'Alles löschen']) {
      await drag([0, 0], [50, 50])
      button(name).element.focus()
      await button(name).trigger('click')
      expect(button(name).attributes()).toHaveProperty('disabled')
      expect(document.activeElement).toBe(surface.element)
    }
  })

  it('jede Seite zeigt ihre eigene Zeichnung; „Rückgängig“ beginnt nach einem Wechsel neu', async () => {
    const { view, button, drag, strokes } = mountWhiteboard()
    await drag([0, 0], [50, 50])
    await view.navigate({ type: 'page', kind: 'archive' })
    expect(strokes()).toHaveLength(0)
    expect(button('Rückgängig').attributes()).toHaveProperty('disabled')
    await drag([0, 0], [10, 0])
    await view.navigate({ type: 'grid' })
    expect(strokes()).toEqual(['M0,0 L50,50'])
    await view.navigate({ type: 'page', kind: 'archive' })
    expect(strokes()).toEqual(['M0,0 L10,0'])
  })

  it('die Tasten wählen Werkzeuge und schließen; Esc bricht zuerst den Strich ab', async () => {
    const { store, surface, press, strokes } = mountWhiteboard()
    await press('a')
    expect(store.tool).toBe('arrow')
    await surface.trigger('pointerdown', { button: 0, clientX: 0, clientY: 0 })
    await surface.trigger('pointermove', { clientX: 90, clientY: 90 })
    expect(strokes()).toHaveLength(1)
    await press('Escape')
    expect([store.shown, strokes()]).toEqual([true, []])
    await press('Escape')
    expect(store.shown).toBe(false)
  })

  it('liegt ein Dialog darüber, gehören ihm die Tasten', async () => {
    const { store, press } = mountWhiteboard()
    useOverlaysStore().open('dialog')
    await press('Escape')
    expect(store.shown).toBe(true)
  })
})
