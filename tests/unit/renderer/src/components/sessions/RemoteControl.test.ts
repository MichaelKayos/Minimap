import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import type { MinimapApi } from '@src/shared/contract'
import type { RemoteInfo, RemoteSettings, RemoteUnsaved } from '@src/shared/remote'
import RemoteControl from '@src/renderer/src/components/sessions/RemoteControl.vue'

it('startet erst nach dem Klick und meldet das Handy unabhängig vom Chat ab', async () => {
  const remote = vi.fn().mockResolvedValue({ reason: 'off' })
  const { wrapper } = mountWithApp(RemoteControl, { attach: true, api: { native: { remote } } })
  try {
    await flushPromises()
    await wrapper.get('[title="Remote Control"]').trigger('click')
    await flushPromises()
    expect(remote.mock.calls.every(([request]) => request.inspect)).toBe(true)
    remote.mockResolvedValueOnce({ url: 'https://example.test', code: '123456', remembered: false })
    await wrapper.get('.remote button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('123 456')
    await wrapper.get('.remote button').trigger('click')
    await flushPromises()
    expect(remote).toHaveBeenLastCalledWith({ enabled: false })
    expect(wrapper.text()).not.toContain('123 456')
  } finally {
    wrapper.unmount()
  }
})

it('merkt sich, dass die Freigabe mit der App beginnt, und ändert dabei nichts an der von jetzt', async () => {
  const remote = vi.fn().mockResolvedValue({ reason: 'off' })
  const { wrapper, api } = mountWithApp(RemoteControl, { attach: true, api: { native: { remote } } })
  try {
    await flushPromises()
    await wrapper.get('[title="Remote Control"]').trigger('click')
    const choice = wrapper.get<HTMLInputElement>('.auto-start input')
    expect(choice.element.checked).toBe(false)
    await choice.setValue(true)
    await flushPromises()
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'remoteControlAutoStart', value: true })
    expect(remote.mock.calls.every(([request]) => request.inspect)).toBe(true)
  } finally {
    wrapper.unmount()
  }
})

it('sagt, dass das Einschalten mit der App noch wartet oder woran es scheiterte', async () => {
  const remote = vi.fn().mockResolvedValue({ reason: 'off', launch: 'waiting' })
  const { wrapper } = mountWithApp(RemoteControl, { attach: true, api: { native: { remote } } })
  try {
    await flushPromises()
    await wrapper.get('[title="Remote Control"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe('Lokales Netzwerk wird geprüft …')
    remote.mockResolvedValue({ reason: 'off', launch: 'certificate' })
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('HTTPS konnte nicht eingerichtet werden')
  } finally {
    wrapper.unmount()
  }
})

describe('Entzug, der sich nicht speichern lässt', () => {
  const phone = { id: crypto.randomUUID(), name: 'iPhone', until: 0, control: true, start: false }
  const sharing = (...devices: (typeof phone)[]): RemoteInfo => ({
    url: 'https://example.test',
    code: '',
    remembered: devices.length > 0,
    details: { devices, fingerprint: '', custom: false, firewall: 'unknown', checked: true }
  })
  const device = phone.id
  type Answer = Awaited<ReturnType<MinimapApi['native']['remote']>>
  /**
   * Der Rechner: `state` ist, was er meldet, `answers` seine Antworten auf Änderungen. `unsaved` nennt er in jeder Antwort,
   * wie `remoteShares`; ein ungespeicherter Entzug setzt es, gespeichert hat erst der Test es wieder.
   */
  function newComputer() {
    const computer = {
      state: sharing(phone) as Answer,
      answers: [] as (Answer | Promise<Answer>)[],
      unsaved: undefined as RemoteUnsaved['reason'] | undefined
    }
    const changes: unknown[] = []
    async function answer({ inspect, ...change }: RemoteSettings): Promise<Answer> {
      if (inspect) return computer.state
      changes.push(change)
      return computer.answers.shift() ?? { reason: 'unavailable' }
    }
    const remote = vi.fn(async (settings: RemoteSettings): Promise<Answer> => {
      const reply = await answer(settings)
      if ('reason' in reply && (reply.reason === 'removal-unsaved' || reply.reason === 'right-unsaved'))
        computer.unsaved = reply.reason
      return computer.unsaved ? { ...reply, unsaved: computer.unsaved } : reply
    })
    return { computer, changes, remote }
  }
  /** Ein offener Dialog eines Fensters an diesem Rechner. */
  async function dialog({ computer, changes, remote } = newComputer()) {
    const { wrapper } = mountWithApp(RemoteControl, { attach: true, api: { native: { remote } } })
    await flushPromises()
    await wrapper.get('[title="Remote Control"]').trigger('click')
    await flushPromises()
    const press = async (name: string) => {
      await wrapper
        .findAll('.remote button')
        .find((button) => button.text() === name)!
        .trigger('click')
      await flushPromises()
    }
    return { wrapper, computer, changes, press, names: () => wrapper.findAll('.remote button').map((b) => b.text()) }
  }

  it('sagt, dass das Gerät getrennt ist, zeigt den Stand ohne das Gerät und versucht es auf Klick erneut', async () => {
    const { wrapper, computer, changes, press, names } = await dialog()
    try {
      computer.answers = [{ reason: 'removal-unsaved' }, sharing()]
      computer.state = sharing()
      await press('Entfernen')
      expect(wrapper.get('[role="alert"]').text()).toBe(
        'Getrennt, aber nicht gespeichert: Der Entzug gilt nur bis zum Neustart von Minimap.'
      )
      expect(wrapper.text()).not.toContain('iPhone')
      expect(wrapper.text()).toContain('https://example.test')
      computer.unsaved = undefined
      await press('Erneut versuchen')
      expect(changes).toEqual([
        { enabled: true, device },
        { enabled: true, save: true }
      ])
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(names()).not.toContain('Erneut versuchen')
    } finally {
      wrapper.unmount()
    }
  })

  it('nennt ein entzogenes Recht nicht „getrennt“', async () => {
    const { wrapper, computer } = await dialog()
    try {
      computer.answers = [{ reason: 'right-unsaved' }]
      computer.state = sharing({ ...phone, control: false })
      await wrapper.get('.device input').trigger('change')
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe(
        'Recht entzogen, aber nicht gespeichert: Der Entzug gilt nur bis zum Neustart von Minimap.'
      )
      expect(wrapper.get<HTMLInputElement>('.device input').element.checked).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it('bietet den erneuten Versuch auch nach „Alle Geräte entfernen und beenden“ an, bis wieder eine Freigabe läuft', async () => {
    const { wrapper, computer, changes, press, names } = await dialog()
    try {
      computer.answers = [{ reason: 'removal-unsaved' }, { reason: 'off' }]
      computer.state = { reason: 'off' }
      await press('Alle Geräte entfernen und beenden')
      expect(names()).toContain('Remote Control aktivieren')
      await press('Erneut versuchen')
      expect(changes).toEqual([
        { enabled: false, forget: true },
        // Nicht noch einmal „alle entfernen“: Das träfe Geräte, die inzwischen ein anderes Fenster gekoppelt hat.
        { enabled: false, save: true }
      ])
      expect(names()).toContain('Erneut versuchen')
      // Ein anderes Fenster beginnt wieder, und das Einschalten holt den Entzug nach.
      computer.unsaved = undefined
      computer.state = sharing(phone)
      window.dispatchEvent(new Event('focus'))
      await flushPromises()
      expect(names()).not.toContain('Erneut versuchen')
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it('nennt ein gescheitertes Erteilen nicht Entzug und bietet dafür keinen erneuten Versuch an', async () => {
    const { wrapper, computer, names } = await dialog()
    try {
      computer.answers = [Promise.reject(Error('Datenträger voll'))]
      await wrapper.findAll('.device input')[1]!.trigger('change')
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe('Remote Control ist nicht verfügbar.')
      expect(names()).not.toContain('Erneut versuchen')
    } finally {
      wrapper.unmount()
    }
  })

  it('nennt ein Recht, das sich nicht speichern ließ, nicht gegeben und zeigt es nicht als gegeben', async () => {
    const { wrapper, computer, names } = await dialog()
    try {
      computer.answers = [{ reason: 'right-not-granted' }]
      const start = wrapper.findAll<HTMLInputElement>('.device input')[1]!
      await start.setValue(true)
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe('Recht nicht gegeben: Es ließ sich nicht speichern.')
      expect(start.element.checked).toBe(false)
      expect(names()).not.toContain('Erneut versuchen')
    } finally {
      wrapper.unmount()
    }
  })

  it('hält den Hinweis über weitere Aktionen, bis etwas gespeichert ist', async () => {
    const { wrapper, computer, press, names } = await dialog()
    const hint = 'Getrennt, aber nicht gespeichert: Der Entzug gilt nur bis zum Neustart von Minimap.'
    const other = { ...phone, id: crypto.randomUUID(), name: 'Pixel' }
    const alerts = () => wrapper.findAll('[role="alert"]').map((alert) => alert.text())
    try {
      computer.answers = [{ reason: 'removal-unsaved' }]
      computer.state = sharing(other)
      await press('Entfernen')
      computer.answers = [sharing(other)]
      await press('Weiteres Gerät koppeln')
      expect(alerts()).toEqual([hint])
      // Ein weiterer Fehler steht daneben, nicht statt des Hinweises.
      computer.answers = [{ reason: 'right-not-granted' }]
      await wrapper.findAll('.device input')[1]!.trigger('change')
      await flushPromises()
      expect(alerts()).toEqual(['Recht nicht gegeben: Es ließ sich nicht speichern.', hint])
      computer.answers = [{ reason: 'off' }]
      await press('Remote Control beenden')
      expect(alerts()).toEqual([hint])
      // Der Rechner speichert den Entzug auch ohne Freigabe.
      expect(names()).toContain('Erneut versuchen')
      computer.answers = [sharing(other)]
      await press('Remote Control aktivieren')
      expect(alerts()).toEqual([hint])
      expect(names()).toContain('Erneut versuchen')
      // Eine andere Änderung am Bestand speichert den Entzug mit.
      computer.unsaved = undefined
      computer.answers = [sharing({ ...other, start: true })]
      await wrapper.findAll('.device input')[1]!.trigger('change')
      await flushPromises()
      expect(alerts()).toEqual([])
    } finally {
      wrapper.unmount()
    }
  })

  it('zeigt ihn auch nach „Remote Control aktivieren“ und in einem Dialog, der erst danach entsteht', async () => {
    const machine = newComputer()
    const { computer } = machine
    const hint = 'Getrennt, aber nicht gespeichert: Der Entzug gilt nur bis zum Neustart von Minimap.'
    const first = await dialog(machine)
    const alertsOf = ({ wrapper }: typeof first) => wrapper.findAll('[role="alert"]').map((alert) => alert.text())
    const opened = [first]
    try {
      computer.answers = [{ reason: 'removal-unsaved' }, sharing()]
      computer.state = { reason: 'off' }
      await first.press('Alle Geräte entfernen und beenden')
      // Ein zweites Fenster, während die Freigabe aus ist.
      const second = await dialog(machine)
      opened.push(second)
      expect(alertsOf(second)).toEqual([hint])
      expect(second.names()).toContain('Erneut versuchen')
      computer.state = sharing()
      await first.press('Remote Control aktivieren')
      expect(alertsOf(first)).toEqual([hint])
      const third = await dialog(machine)
      opened.push(third)
      expect(alertsOf(third)).toEqual([hint])
      // Eine neue Kopplung speichert ihn mit; kein Dialog behauptet ihn weiter.
      computer.unsaved = undefined
      computer.state = sharing(phone)
      window.dispatchEvent(new Event('focus'))
      await flushPromises()
      expect(opened.map(alertsOf)).toEqual([[], [], []])
    } finally {
      for (const { wrapper } of opened) wrapper.unmount()
    }
  })

  it('stellt „Erneut versuchen“ mit „Remote Control beenden“ in eine Zeile', async () => {
    const { wrapper, computer, press } = await dialog()
    try {
      computer.answers = [{ reason: 'removal-unsaved' }]
      await press('Entfernen')
      expect(wrapper.findAll('.remote .choices button').map((button) => button.text())).toEqual([
        'Erneut versuchen',
        'Remote Control beenden',
        'Schließen'
      ])
    } finally {
      wrapper.unmount()
    }
  })
})

describe('Fokus im Dialog', () => {
  const details = { fingerprint: '', custom: false, firewall: 'unknown', checked: true } as const
  const phone = { id: crypto.randomUUID(), name: 'iPhone', until: 0, control: false, start: false }
  const sharing = (...devices: (typeof phone)[]): RemoteInfo => ({
    url: 'https://example.test',
    code: '',
    remembered: devices.length > 0,
    details: { ...details, devices }
  })

  /** Ein offener Dialog, dessen nächste Änderung erst mit `answer` beantwortet wird. */
  async function waiting(state: RemoteInfo | { reason: 'off' }) {
    type Answer = Awaited<ReturnType<MinimapApi['native']['remote']>>
    let resolve!: (reply: Answer) => void
    const promise = new Promise<Answer>((settle) => (resolve = settle))
    const remote = vi.fn(async ({ inspect }: RemoteSettings) => (inspect ? state : promise))
    const { wrapper } = mountWithApp(RemoteControl, { attach: true, api: { native: { remote } } })
    await flushPromises()
    await wrapper.get('[title="Remote Control"]').trigger('click')
    await flushPromises()
    const button = (name: string) => wrapper.findAll('.remote button').find((one) => one.text() === name)!
    const changes = () => remote.mock.calls.filter(([request]) => !request.inspect).length
    const answer = async (reply: Answer) => {
      resolve(reply)
      await flushPromises()
    }
    return { wrapper, button, changes, answer }
  }

  it('bleibt auf dem Knopf, während der Rechner arbeitet und danach; ein zweiter Klick zählt nicht', async () => {
    const { wrapper, button, changes, answer } = await waiting({ reason: 'off' })
    try {
      const enable = button('Remote Control aktivieren')
      const element = enable.element as HTMLButtonElement
      element.focus()
      await enable.trigger('click')
      // Ein Browser nimmt einem Element mit `disabled` den Fokus, happy-dom nicht.
      expect(element.disabled).toBe(false)
      expect(element.getAttribute('aria-disabled')).toBe('true')
      await enable.trigger('click')
      expect(changes()).toBe(1)
      await answer(sharing(phone))
      expect(document.activeElement).toBe(element)
      expect(element.hasAttribute('aria-disabled')).toBe(false)
      expect(wrapper.findAll('.remote :disabled')).toEqual([])
    } finally {
      wrapper.unmount()
    }
  })

  it('geht auf den Dialog, wenn es den Knopf nicht mehr gibt, und Esc schließt', async () => {
    const { wrapper, button, answer } = await waiting(sharing(phone))
    try {
      const remove = button('Entfernen')
      ;(remove.element as HTMLButtonElement).focus()
      await remove.trigger('click')
      expect((remove.element as HTMLButtonElement).disabled).toBe(false)
      await answer(sharing())
      const panel = wrapper.get('.remote').element
      expect(document.activeElement).toBe(panel)
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await flushPromises()
      expect(wrapper.find('.remote').exists()).toBe(false)
      expect(document.activeElement).toBe(wrapper.get('[title="Remote Control"]').element)
    } finally {
      wrapper.unmount()
    }
  })

  it('geht nach „Schließen“ auf den Knopf in der Titelleiste', async () => {
    const { wrapper, button } = await waiting({ reason: 'off' })
    try {
      const close = button('Schließen')
      ;(close.element as HTMLButtonElement).focus()
      await close.trigger('click')
      expect(document.activeElement).toBe(wrapper.get('[title="Remote Control"]').element)
    } finally {
      wrapper.unmount()
    }
  })

  it('bleibt, wo der Nutzer ihn inzwischen hingesetzt hat', async () => {
    const { wrapper, button, answer } = await waiting(sharing(phone))
    try {
      await button('Entfernen').trigger('click')
      const close = button('Schließen').element as HTMLButtonElement
      close.focus()
      await answer(sharing())
      expect(document.activeElement).toBe(close)
    } finally {
      wrapper.unmount()
    }
  })
})
