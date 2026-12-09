import { describe, expect, it } from 'vitest'
import { session } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import { useDialogsStore } from '../../../../../../src/renderer/src/stores/dialogs'
import RenameButton from '../../../../../../src/renderer/src/components/sessions/RenameButton.vue'

function mountButton(fields: Parameters<typeof session>[0]) {
  const mounted = mountWithApp(RenameButton, { props: { session: session({ id: 's1', ...fields }) } })
  return { ...mounted, dialogs: useDialogsStore() }
}

describe('RenameButton', () => {
  it('öffnet den Dialog einer freien Session', async () => {
    const { wrapper, dialogs } = mountButton({ location: 'app', status: 'free' })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Umbenennen')
    expect(button.attributes('aria-disabled')).toBe('false')
    await button.trigger('click')
    expect(dialogs.renameId).toBe('s1')
  })

  it('ist in einem Terminal gesperrt und nennt den Grund im Hinweis', async () => {
    const { wrapper, dialogs } = mountButton({ location: 'terminal' })
    const button = wrapper.get('button')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBe('Im Terminal /rename tippen.')
    expect(button.attributes('aria-label')).toContain('Im Terminal /rename tippen.')
    await button.trigger('click')
    expect(dialogs.renameId).toBeUndefined()
  })

  it('sperrt eine Session, die gerade arbeitet', () => {
    const { wrapper } = mountButton({ location: 'app', status: 'running' })
    expect(wrapper.get('button').attributes('aria-disabled')).toBe('true')
  })

  it('reicht Klick und Tasten nicht an die Kachel weiter', async () => {
    const parent: string[] = []
    const { wrapper } = mountButton({ location: 'app', status: 'free' })
    const outer = document.createElement('div')
    for (const type of ['click', 'keydown']) outer.addEventListener(type, () => parent.push(type))
    outer.append(wrapper.element)
    await wrapper.get('button').trigger('click')
    await wrapper.get('button').trigger('keydown', { key: 'Enter' })
    await wrapper.get('button').trigger('keydown', { key: ' ' })
    expect(parent).toEqual([])
  })
})
