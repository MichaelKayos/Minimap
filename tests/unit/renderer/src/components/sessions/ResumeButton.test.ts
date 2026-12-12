import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import ResumeButton from '@src/renderer/src/components/sessions/ResumeButton.vue'
import { sid } from '@tests/fakes/session-id'

describe('ResumeButton', () => {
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

  it('bleibt während des Fortsetzens gesperrt, auch wenn der Ort schon wechselt', async () => {
    const { wrapper } = mountWithApp(ResumeButton, { props: { session: session({ id: 's1', location: 'app' }) } })
    useTerminalsStore().resuming.add(sid('s1'))
    await wrapper.vm.$nextTick()
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.text()).not.toBe('Fortsetzen')
  })
})
