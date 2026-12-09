import { describe, expect, it } from 'vitest'
import { session } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import { useNoticesStore } from '../../../../../../src/renderer/src/stores/notices'
import StopButton from '../../../../../../src/renderer/src/components/sessions/StopButton.vue'

function mountButton(fields: Parameters<typeof session>[0]) {
  const mounted = mountWithApp(StopButton, { props: { session: session({ id: 's1', ...fields }) } })
  return { ...mounted, notices: useNoticesStore() }
}

describe('StopButton', () => {
  it('steht nur bei laufenden Sessions da', () => {
    expect(mountButton({ location: 'background' }).wrapper.find('button').exists()).toBe(true)
    expect(mountButton({ location: 'nowhere' }).wrapper.find('button').exists()).toBe(false)
    expect(mountButton({}).wrapper.find('button').exists()).toBe(false)
  })

  it('beendet die Session über die Rückfrage der Anfrage', async () => {
    const { wrapper, api } = mountButton({ location: 'background' })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Session beenden')
    expect(button.attributes('aria-disabled')).toBe('false')
    await button.trigger('click')
    expect(api.sessions.stop).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 's1' }))
  })

  it('ist in einem Terminal gesperrt, mit Grund, und beendet nichts', async () => {
    const { wrapper, api } = mountButton({ location: 'terminal' })
    const button = wrapper.get('button')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('title')).toBeTruthy()
    await button.trigger('click')
    expect(api.sessions.stop).not.toHaveBeenCalled()
  })

  it('ist gesperrt, solange das Beenden läuft', async () => {
    const { wrapper, notices } = mountButton({ location: 'background' })
    notices.pendingStops.set('s1', { requestId: 1, title: 'x', phase: 'checking' })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('button').attributes('aria-disabled')).toBe('true')
  })

  it('reicht den Klick nicht an die Kachel weiter', async () => {
    const { wrapper } = mountButton({ location: 'background' })
    let reached = false
    const outer = document.createElement('div')
    outer.addEventListener('click', () => (reached = true))
    outer.append(wrapper.element)
    await wrapper.get('button').trigger('click')
    expect(reached).toBe(false)
  })
})
