import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import GitRequirement from '@src/renderer/src/components/setup/GitRequirement.vue'
import { mountWithApp } from '@tests/unit/mount'

const ready = { state: 'ready', file: '/bin/git', version: '2.45.0' } as const
it('erklärt die Mindestversion, prüft erneut und lässt das Projekt bei Erfolg frei', async () => {
  const requirement = vi
    .fn()
    .mockResolvedValueOnce({ installation: { ...ready, state: 'too-old', version: '2.44.0' }, repository: 'unchecked' })
    .mockResolvedValue({ installation: ready, repository: 'no-repo' })
  const { wrapper } = mountWithApp(GitRequirement, { props: { project: true }, api: { gitActions: { requirement } } })
  try {
    await flushPromises()
    expect(wrapper.text()).toContain('2.45')
    expect(wrapper.text()).toContain('2.44.0')
    expect(wrapper.text()).toContain('/bin/git')
    expect(wrapper.text()).toContain('git-scm.com')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(requirement).toHaveBeenLastCalledWith({ refresh: true })
    expect(wrapper.find('section').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})

it('nennt auf der Startseite Programm und Version, bei fremdem Eigentümer den Vertrauensfehler', async () => {
  const requirement = vi.fn().mockResolvedValue({ installation: ready, repository: 'untrusted' })
  const { wrapper } = mountWithApp(GitRequirement, { props: { project: false }, api: { gitActions: { requirement } } })
  try {
    await flushPromises()
    expect(wrapper.text()).toContain('Git bereit')
    expect(wrapper.text()).toContain('/bin/git')
    expect(wrapper.text()).toContain('vertraut diesem Repository nicht')
    expect(wrapper.text()).not.toContain('safe.directory')
  } finally {
    wrapper.unmount()
  }
})
