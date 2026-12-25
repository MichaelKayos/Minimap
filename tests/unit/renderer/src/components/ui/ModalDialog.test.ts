import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { browserFocus } from '@tests/unit/browser-focus'
import { mountWithApp } from '@tests/unit/mount'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'

const views: { unmount(): void }[] = []
afterEach(() => {
  vi.restoreAllMocks()
  for (const view of views.splice(0)) view.unmount()
})

type Slot = { close: () => void; answer: (run: () => void) => void }

function open(props: Record<string, unknown> = {}, onAnswer = vi.fn()) {
  // Über die Eigenschaft statt `emitted`: Auch was beim Abbauen kommt, zählt.
  const onClose = vi.fn()
  const mounted = mountWithApp(ModalDialog, {
    props: { ...props, onClose },
    attach: true,
    slots: {
      default: ({ close, answer }: Slot) => [
        h('button', { class: 'cancel', onClick: close }),
        h('button', { class: 'confirm', onClick: () => answer(() => onAnswer()) })
      ]
    }
  })
  views.push(mounted.wrapper)
  const dialog = mounted.wrapper.get('dialog').element as HTMLDialogElement
  const closes = (): number => onClose.mock.calls.length
  return { ...mounted, dialog, closes, onAnswer }
}

const cancel = (dialog: HTMLDialogElement): void => void dialog.dispatchEvent(new Event('cancel', { cancelable: true }))

describe('ModalDialog, die Basis jedes <dialog> (user-interface/03)', () => {
  it('öffnet modal und liegt im Stapel, solange er da ist', () => {
    const { dialog, wrapper, pinia } = open({ class: 'probe' })
    expect(dialog.open).toBe(true)
    expect(dialog.classList).toContain('probe')
    expect(useOverlaysStore(pinia).stack.map(({ kind }) => kind)).toEqual(['dialog'])
    wrapper.unmount()
    expect(useOverlaysStore(pinia).covered).toBe(false)
  })

  it('meldet sich als Suche an, wenn er die Dateisuche ist', () => {
    const { pinia } = open({ kind: 'search' })
    expect(useOverlaysStore(pinia).has('search')).toBe(true)
  })

  it('Esc und das Schließen durch den Browser melden `close`', () => {
    const { dialog, closes } = open()
    const event = new Event('cancel', { cancelable: true })
    dialog.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(closes()).toBe(1)
    dialog.dispatchEvent(new Event('close'))
    expect(closes()).toBe(2)
  })

  it('bleibt, solange etwas läuft: Esc schließt nicht, und schließt der Browser ihn, geht er wieder auf', () => {
    const { dialog, closes } = open({ busy: true })
    cancel(dialog)
    dialog.close()
    dialog.dispatchEvent(new Event('close'))
    expect(closes()).toBe(0)
    expect(dialog.open).toBe(true)
  })

  it('eine Rückfrage (`once`) zählt nur die erste Antwort', async () => {
    const { dialog, wrapper, closes, onAnswer } = open({ once: true })
    await wrapper.get('button.confirm').trigger('click')
    await wrapper.get('button.cancel').trigger('click')
    cancel(dialog)
    expect(onAnswer).toHaveBeenCalledTimes(1)
    expect(closes()).toBe(0)
  })

  it('mit `required` zählt das Verschwinden ohne Antwort als `close`, genau einmal', () => {
    const answered = open({ once: true, required: true })
    cancel(answered.dialog)
    answered.wrapper.unmount()
    expect(answered.closes()).toBe(1)

    const silent = open({ once: true, required: true })
    silent.wrapper.unmount()
    expect(silent.closes()).toBe(1)
  })

  it('ohne `required` meldet das Verschwinden nichts, auch kein spätes `close`', () => {
    const { dialog, wrapper, closes } = open({ returnFocus: true })
    const close = vi.spyOn(dialog, 'close')
    wrapper.unmount()
    // `returnFocus`: Schließen gibt den Fokus dorthin zurück, wo er vorher war.
    expect(close).toHaveBeenCalled()
    dialog.dispatchEvent(new Event('close'))
    expect(closes()).toBe(0)
  })

  describe('Fokus nach dem Schließen (oberflaechen-architektur/74)', () => {
    function openFrom(props?: Record<string, unknown>) {
      browserFocus()
      const opener = document.createElement('button')
      document.body.append(opener)
      views.push({ unmount: () => opener.remove() })
      opener.focus()
      const { wrapper, dialog } = open(props)
      expect(dialog.contains(document.activeElement)).toBe(true)
      wrapper.unmount()
      return opener
    }

    it('geht ohne Angabe an den Auslöser zurück', () => {
      const opener = openFrom()
      expect(document.activeElement).toBe(opener)
    })

    it('geht mit `returnFocus` an den Auslöser zurück', () => {
      const opener = openFrom({ returnFocus: true })
      expect(document.activeElement).toBe(opener)
    })

    it('bleibt mit `returnFocus: false` dem Aufrufer überlassen', () => {
      const opener = openFrom({ returnFocus: false })
      expect(document.activeElement).not.toBe(opener)
    })
  })
})
