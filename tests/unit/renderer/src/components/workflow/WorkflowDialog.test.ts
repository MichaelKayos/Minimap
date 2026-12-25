import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserFocus } from '@tests/unit/browser-focus'
import { mountWithApp } from '@tests/unit/mount'
import WorkflowDialog from '@src/renderer/src/components/workflow/WorkflowDialog.vue'

function mountDialog(props: { busy?: boolean; wide?: boolean; returnFocus?: boolean } = {}) {
  return mountWithApp(WorkflowDialog, {
    props: { title: 'Ein Dialog', ...props },
    slots: {
      default:
        '<input id="first" type="text" /><textarea id="notes"></textarea><select id="pick"><option>a</option></select>',
      actions:
        '<template #actions="{ keys }"><button type="button" class="other">Anders {{ keys.cancel }}</button><button type="submit" class="go">Los {{ keys.submit }}</button></template>'
    },
    attach: true
  })
}

const keydown = (wrapper: ReturnType<typeof mountDialog>['wrapper'], selector: string, init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  wrapper.get(selector).element.dispatchEvent(event)
  return event
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('WorkflowDialog', () => {
  it('öffnet sich modal mit Titel, Schließen-Knopf und den Slots, und fokussiert das erste Feld', () => {
    const { wrapper } = mountDialog()
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Ein Dialog')
    expect(wrapper.get('dialog').attributes('aria-labelledby')).toBe(wrapper.get('h1').attributes('id'))
    expect(wrapper.get('button.close').attributes('aria-label')).toBe('Dialog schließen')
    expect(document.activeElement?.id).toBe('first')
    expect(wrapper.get('.go').text()).toMatch(/^Los /)
    expect(wrapper.get('.other').text()).toBe('Anders Esc')
    wrapper.unmount()
  })

  it('trägt `wide` als Klasse', () => {
    const { wrapper } = mountDialog({ wide: true })
    expect(wrapper.get('dialog').classes()).toEqual(expect.arrayContaining(['workflow-dialog', 'wide']))
    wrapper.unmount()
  })

  it('schließt mit Esc (cancel, verhindert den Browser) und dem Knopf ×', async () => {
    const { wrapper } = mountDialog()
    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    expect(cancel.defaultPrevented).toBe(true)
    await wrapper.get('button.close').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(2)
    wrapper.unmount()
  })

  it('schließt beim Schreiben nicht scheinbar: Esc und × sind gesperrt, das Formular zeigt `aria-busy`', async () => {
    const { wrapper } = mountDialog({ busy: true })
    wrapper.get('dialog').element.dispatchEvent(new Event('cancel', { cancelable: true }))
    await wrapper.get('button.close').trigger('click')
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.get('button.close').attributes('disabled')).toBeDefined()
    expect(wrapper.get('form').attributes('aria-busy')).toBe('true')
    wrapper.unmount()
  })

  it('meldet das Abschicken des Formulars als `submit`', async () => {
    const { wrapper } = mountDialog()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
    wrapper.unmount()
  })

  it('bestätigt mit Strg+Enter aus jedem Feld über den Knopf zum Abschicken', () => {
    const { wrapper } = mountDialog()
    for (const selector of ['#first', '#notes', '#pick']) {
      const event = keydown(wrapper, selector, { key: 'Enter', ctrlKey: true })
      expect(event.defaultPrevented).toBe(true)
    }
    expect(wrapper.emitted('submit')).toHaveLength(3)
    wrapper.unmount()
  })

  it('bestätigt nicht mit wiederholtem Strg+Enter oder beim Schreiben, verschluckt es aber', () => {
    const repeated = mountDialog()
    expect(keydown(repeated.wrapper, '#first', { key: 'Enter', ctrlKey: true, repeat: true }).defaultPrevented).toBe(
      true
    )
    expect(repeated.wrapper.emitted('submit')).toBeUndefined()
    repeated.wrapper.unmount()
    const busy = mountDialog({ busy: true })
    expect(keydown(busy.wrapper, '#first', { key: 'Enter', ctrlKey: true }).defaultPrevented).toBe(true)
    expect(busy.wrapper.emitted('submit')).toBeUndefined()
    busy.wrapper.unmount()
  })

  it('bestätigt nie mit Enter allein im Textfeld oder in der Auswahl, lässt aber den Zeilenumbruch', () => {
    const { wrapper } = mountDialog()
    expect(keydown(wrapper, '#first', { key: 'Enter' }).defaultPrevented).toBe(true)
    expect(keydown(wrapper, '#pick', { key: 'Enter' }).defaultPrevented).toBe(true)
    expect(keydown(wrapper, '#notes', { key: 'Enter' }).defaultPrevented).toBe(false)
    expect(wrapper.emitted('submit')).toBeUndefined()
    wrapper.unmount()
  })

  it('lässt andere Tasten liegen', () => {
    const { wrapper } = mountDialog()
    expect(keydown(wrapper, '#first', { key: 'a' }).defaultPrevented).toBe(false)
    wrapper.unmount()
  })

  it('bestätigt nicht, wenn der Knopf zum Abschicken gesperrt ist', () => {
    const { wrapper } = mountDialog()
    ;(wrapper.get('.go').element as HTMLButtonElement).disabled = true
    keydown(wrapper, '#first', { key: 'Enter', ctrlKey: true })
    expect(wrapper.emitted('submit')).toBeUndefined()
    wrapper.unmount()
  })

  describe('Fokus nach dem Schließen (oberflaechen-architektur/74)', () => {
    function closedFrom(props?: { returnFocus?: boolean }) {
      browserFocus()
      const opener = document.createElement('button')
      document.body.append(opener)
      opener.focus()
      const { wrapper } = mountDialog(props)
      expect(document.activeElement?.id).toBe('first')
      wrapper.unmount()
      const focused = document.activeElement
      opener.remove()
      return { opener, focused }
    }

    it('geht ohne Angabe an den Auslöser zurück', () => {
      const { opener, focused } = closedFrom()
      expect(focused).toBe(opener)
    })

    it('geht mit `returnFocus: false` nicht zurück', () => {
      const { opener, focused } = closedFrom({ returnFocus: false })
      expect(focused).not.toBe(opener)
    })
  })
})
