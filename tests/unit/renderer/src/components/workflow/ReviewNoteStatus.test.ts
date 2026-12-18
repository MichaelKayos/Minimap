import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ReviewNoteStatus from '@src/renderer/src/components/workflow/ReviewNoteStatus.vue'

it('zeigt den Stand und den veralteten Bezug unabhängig voneinander als Wort', async () => {
  const note = { kind: 'objection', status: 'ready' } as const
  const { wrapper } = mountWithApp(ReviewNoteStatus, { props: { note, stale: true } })
  expect(wrapper.text()).toContain('Bereit zur Prüfung')
  expect(wrapper.text()).toContain('veraltet')
  await wrapper.setProps({ stale: false })
  expect(wrapper.text()).toBe('Bereit zur Prüfung')
  await wrapper.setProps({ note: { kind: 'draft', status: 'open' } })
  expect(wrapper.text()).toBe('Entwurf')
  wrapper.unmount()
})
