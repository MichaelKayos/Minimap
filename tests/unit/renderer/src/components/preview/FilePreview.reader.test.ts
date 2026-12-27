import { describe, expect, it, vi } from 'vitest'
import { settingDefaults } from '@src/shared/settings'
import { open, text } from './file-preview.testutil'
import { worker } from './file-preview-worker.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

describe('Aa in der Dateivorschau', () => {
  it('gibt Aa nach Escape den Fokus zurück, auch wenn der Klick den Schalter nicht fokussiert hat', async () => {
    worker.html = () => '<h1>Titel</h1>'
    const { wrapper } = await open(text('# Titel'), { path: 'Plan.md', attach: true })
    const trigger = wrapper.get('.reader-button')
    await trigger.trigger('click')
    wrapper.get<HTMLSelectElement>('dialog select').element.focus()
    await wrapper.get('dialog').trigger('cancel')
    expect(document.activeElement).toBe(trigger.element)
  })

  it('stellt die Leseschrift ein, setzt sie auf Workspace zurück und lässt den Text unberührt', async () => {
    worker.html = () => '<h1>Titel</h1>'
    const { wrapper, api } = await open(text('# Titel'), { path: 'docs/seite.md' })
    const button = wrapper.get('.preview-bar .reader-button')
    expect(button.text()).toBe('Aa')
    await button.trigger('click')
    const dialog = wrapper.get('dialog')
    await dialog.get('select[name=theme]').setValue('paper')
    expect(wrapper.get('.body').attributes('data-reader-theme')).toBe('paper')
    expect(wrapper.get('.preview-bar').attributes('data-reader-theme')).toBeUndefined()
    await dialog.get('select[name=font]').setValue('serif')
    await dialog.get('input[type=range]').setValue('22')
    await dialog.get('select[name=width]').setValue('normal')
    await dialog.get('select[name=leading]').setValue('relaxed')
    await dialog.get('input[type=checkbox]').setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'markdownReader',
      value: {
        ...settingDefaults().markdownReader,
        theme: 'paper',
        font: 'serif',
        size: 22,
        width: 'normal',
        leading: 'relaxed',
        metadata: true
      }
    })
    const style = wrapper.get('.body').attributes('style')
    expect(style).toContain('--reader-width: 780px')
    expect(style).toContain('--reader-size: 22px')
    expect(style).toContain('--reader-leading: 1.9')
    expect(style).toContain('--reader-font: var(--reader-serif)')
    expect(style).toContain('--reader-metadata: block')
    await dialog.get('select[name=markdown-mode]').setValue('split')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownMode', value: 'split' })
    await dialog.get('input[name=markdown-double-click]').setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'markdownDoubleClick', value: false })
    await dialog.get('button.reset').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'markdownReader',
      value: settingDefaults().markdownReader
    })
    expect(wrapper.get('.body').attributes('data-reader-theme')).toBe('minimap')
    expect(api.preview.save).not.toHaveBeenCalled()
    await dialog.get('button.primary').trigger('click')
    expect(wrapper.find('dialog').exists()).toBe(false)
    await wrapper.get('[data-mode=source]').trigger('click')
    expect(wrapper.find('.reader-button').exists()).toBe(false)
    expect(wrapper.get('.body').attributes('data-reader-theme')).toBeUndefined()
  })

  it('lässt die Kopfzeile anderer Dateien unverändert', async () => {
    const { wrapper } = await open(text('Text'))
    expect(wrapper.find('.reader-button').exists()).toBe(false)
  })
})
