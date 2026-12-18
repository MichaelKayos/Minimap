import { it, expect } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import SessionComposer from '@src/renderer/src/components/start/SessionComposer.vue'
import { useComposerDraftsStore } from '@src/renderer/src/stores/composer-drafts'

const project = { name: 'Minimap', path: '/a' }
it('übernimmt den ersten Entwurf und trennt ihn von anderen Projekten und Übergaben', async () => {
  const { wrapper } = mountWithApp(SessionComposer, { props: { project: undefined } })
  const field = wrapper.get<HTMLTextAreaElement>('textarea')
  await field.setValue('Prüfen')
  await wrapper.setProps({ project })
  expect(field.element.value).toBe('Prüfen')
  await wrapper.setProps({ project: { ...project, path: '/b' } })
  expect(field.element.value).toBe('')
  const drafts = useComposerDraftsStore()
  expect(drafts.accept('/b', 'Test')).toBe(true)
  expect(drafts.accept('/a', 'Test')).toBe(false)
  drafts.clear('/a', 'anderer Auftrag')
  await wrapper.setProps({ project })
  expect(field.element.value).toBe('Prüfen')
  drafts.clear('/a', 'Prüfen')
  expect(drafts.read('/a')).toBe('')
  wrapper.unmount()
})
it('startet nur mit Auftrag, ohne Wiederholung, Komposition oder laufende Übergabe', async () => {
  const { wrapper, api } = mountWithApp(SessionComposer, { props: { project } })
  const field = wrapper.get('textarea')
  const key = { key: 'Enter', ctrlKey: api.host.id !== 'darwin', metaKey: api.host.id === 'darwin' }
  await field.setValue(' ')
  await field.trigger('keydown', key)
  await field.setValue('Plan')
  await field.trigger('keydown', { key: 'Enter' })
  await field.trigger('keydown', { ...key, repeat: true })
  await field.trigger('keydown', { ...key, isComposing: true })
  expect(wrapper.emitted('start')).toBeUndefined()
  await field.trigger('keydown', key)
  await wrapper.setProps({ busy: true })
  await field.trigger('keydown', key)
  expect(wrapper.emitted('start')).toEqual([['Plan']])
  wrapper.unmount()
})
