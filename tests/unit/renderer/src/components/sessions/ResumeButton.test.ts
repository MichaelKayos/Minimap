import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import ResumeButton from '@src/renderer/src/components/sessions/ResumeButton.vue'
import { sid } from '@tests/fakes/session-id'

describe('ResumeButton', () => {
  it('lässt native Sessions auch während der CLI-Prüfung mit lesbarem Knopfnamen fortsetzen', async () => {
    const { wrapper } = mountWithApp(ResumeButton, {
      props: { session: session({ kind: 'terminal', location: 'nowhere' }) }
    })
    useStartupStore().claude = { state: 'checking' }
    await wrapper.vm.$nextTick()
    const button = wrapper.get('button.resume')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('title')).toBeTruthy()
    await wrapper.setProps({ session: session({ kind: 'native', location: 'nowhere' }) })
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBeUndefined()
    expect(button.attributes('aria-label')).toBe('Fortsetzen')
  })

  it('steht nur bei einer Session da, die nirgends läuft', () => {
    const shown = (s?: ReturnType<typeof session>) =>
      mountWithApp(ResumeButton, { props: { session: s } })
        .wrapper.find('button')
        .exists()
    expect(shown(session({ location: 'nowhere' }))).toBe(true)
    expect(shown(session({ location: 'app' }))).toBe(false)
    expect(shown(undefined)).toBe(false)
  })

  it('setzt die Session fort', async () => {
    const { wrapper, api } = mountWithApp(ResumeButton, {
      props: { session: session({ id: 's1', location: 'nowhere' }) },
      api: { sessions: { resume: () => Promise.resolve({ outcome: 'elsewhere' as const }) } }
    })
    expect(wrapper.get('button').text()).toBe('Fortsetzen')
    await wrapper.get('button').trigger('click')
    expect(api.sessions.resume).toHaveBeenCalledWith('s1')
  })

  it('behält seinen Namen, wenn die schmale Kopfzeile nur das Zeichen zeigt', () => {
    const { wrapper } = mountWithApp(ResumeButton, { props: { session: session({ location: 'nowhere' }) } })
    const button = wrapper.get('button.resume')
    expect(button.attributes('aria-label')).toBe('Fortsetzen')
    expect(button.get('.resume-label').text()).toBe('Fortsetzen')
  })

  it('bleibt während des Fortsetzens gesperrt, auch wenn der Ort schon wechselt', async () => {
    const { wrapper } = mountWithApp(ResumeButton, { props: { session: session({ id: 's1', location: 'app' }) } })
    useTerminalsStore().resuming.add(sid('s1'))
    await wrapper.vm.$nextTick()
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.text()).not.toBe('Fortsetzen')
  })
})
