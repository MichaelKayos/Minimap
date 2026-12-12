import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import RenameDialog from '@src/renderer/src/components/dialogs/RenameDialog.vue'
import { sid } from '@tests/fakes/session-id'

const free = session({ id: 's1', title: 'Alt', location: 'app', status: 'free' })

function mountDialog(sessions = [free], api: FakeApiOverrides = {}) {
  const mounted = mountWithApp(RenameDialog, { props: { sessionId: sid('s1'), sessions }, attach: true, api })
  return { ...mounted, closed: () => mounted.wrapper.emitted('close') ?? [] }
}

const input = (wrapper: ReturnType<typeof mountDialog>['wrapper']) => wrapper.get('input')
const submitButton = (wrapper: ReturnType<typeof mountDialog>['wrapper']) => wrapper.get('button.confirm')

describe('RenameDialog', () => {
  it('öffnet sich modal mit dem Titel der Session im Feld', () => {
    const { wrapper } = mountDialog()
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Session umbenennen')
    expect((input(wrapper).element as HTMLInputElement).value).toBe('Alt')
    wrapper.unmount()
  })

  it('sperrt „Umbenennen“ bei leerem Namen', async () => {
    const { wrapper } = mountDialog()
    await input(wrapper).setValue('   ')
    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()
    await input(wrapper).setValue('Neu')
    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('benennt um mit dem eingegebenen Namen und schließt bei Erfolg', async () => {
    const { wrapper, api, closed } = mountDialog(undefined, {
      sessions: { rename: () => Promise.resolve({ ok: true }) } as never
    })
    await input(wrapper).setValue('Neu')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.sessions.rename).toHaveBeenCalledWith({ sessionId: 's1', name: 'Neu' })
    expect(closed()).toHaveLength(1)
    wrapper.unmount()
  })

  it('zeigt die Meldung bei Misserfolg und bleibt offen', async () => {
    const { wrapper, closed } = mountDialog(undefined, {
      sessions: { rename: () => Promise.resolve({ ok: false, failure: { message: 'Läuft gerade.' } }) } as never
    })
    await input(wrapper).setValue('Neu')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.failure').text()).toBe('Läuft gerade.')
    expect(wrapper.get('.failure').attributes('role')).toBe('alert')
    expect(closed()).toHaveLength(0)
    wrapper.unmount()
  })

  it('meldet auch eine unerwartete Ausnahme der Anfrage', async () => {
    const { wrapper } = mountDialog(undefined, {
      sessions: { rename: () => Promise.reject(new Error('kaputt')) } as never
    })
    await input(wrapper).setValue('Neu')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('.failure').exists()).toBe(true)
    wrapper.unmount()
  })

  it('schließt mit „Abbrechen“, ✕ und Esc', async () => {
    for (const how of ['cancel', 'close', 'esc']) {
      const { wrapper, closed } = mountDialog()
      if (how === 'esc') wrapper.get('dialog').element.dispatchEvent(new Event('cancel', { cancelable: true }))
      else await wrapper.get(how === 'cancel' ? 'button.quiet:not(.close)' : 'button.close').trigger('click')
      expect(closed()).toHaveLength(1)
      wrapper.unmount()
    }
  })

  it('bleibt während des Umbenennens offen und sperrt Eingabe und Knöpfe', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    const { wrapper, closed } = mountDialog(undefined, {
      sessions: { rename: () => new Promise<{ ok: true }>((resolve) => (finish = resolve)) } as never
    })
    await input(wrapper).setValue('Neu')
    await wrapper.get('form').trigger('submit')
    expect(input(wrapper).attributes('readonly')).toBeDefined()
    expect(wrapper.get('button.close').attributes('disabled')).toBeDefined()
    expect(submitButton(wrapper).text()).toBe('Wird umbenannt …')
    wrapper.get('dialog').element.dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(closed()).toHaveLength(0)
    finish({ ok: true })
    await flushPromises()
    expect(closed()).toHaveLength(1)
    wrapper.unmount()
  })

  it('nennt den Grund, wenn Umbenennen gerade nicht geht, und sperrt den Knopf', async () => {
    const { wrapper } = mountDialog([session({ id: 's1', title: 'Alt', location: 'terminal' })])
    expect(wrapper.get('.notice').text()).toBe('Im Terminal /rename tippen.')
    await input(wrapper).setValue('Neu')
    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('folgt der Session nach `/bg` unter ihrer neuen ID', () => {
    const moved = session({ id: 's2', title: 'Alt', location: 'app', status: 'free', replaces: ['s1'] })
    const { wrapper, closed } = mountDialog([moved])
    expect(wrapper.find('.notice').exists()).toBe(false)
    expect(closed()).toHaveLength(0)
    wrapper.unmount()
  })

  it('schließt sofort, wenn die Session schon verschwunden ist', () => {
    const { wrapper, closed } = mountDialog([])
    expect(closed()).toHaveLength(1)
    wrapper.unmount()
  })

  it('sagt, dass die Session weg ist, wenn sie während des Dialogs verschwindet', async () => {
    const { wrapper } = mountDialog()
    await wrapper.setProps({ sessions: [] })
    expect(wrapper.emitted('close')).toBeTruthy()
    wrapper.unmount()
  })
})
