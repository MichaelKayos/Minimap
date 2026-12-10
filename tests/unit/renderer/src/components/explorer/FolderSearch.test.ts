import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { FolderList } from '../../../../../../src/shared/new-session'
import FolderSearch from '../../../../../../src/renderer/src/components/explorer/FolderSearch.vue'

const LIST: FolderList = { folders: ['', 'docs', 'docs/alt', 'src', 'src/main'], truncated: false }

function mountSearch(options: { list?: FolderList | undefined; folder?: string } = {}) {
  const list = 'list' in options ? options.list : LIST
  const folder = options.folder ?? ''
  const mounted = mountWithApp(FolderSearch, {
    props: {
      list,
      environmentName: 'Beispielprojekt',
      modelValue: folder,
      'onUpdate:modelValue': (value: string) => mounted.wrapper.setProps({ modelValue: value })
    },
    attach: true
  })
  return { ...mounted, field: mounted.wrapper.get('input') }
}

type Mounted = ReturnType<typeof mountSearch>
const hits = ({ wrapper }: Mounted) => wrapper.findAll('[role="option"]').map((item) => item.text())
const type = async ({ field }: Mounted, text: string) => {
  await field.trigger('focus')
  await field.setValue(text)
}

describe('FolderSearch', () => {
  it('zeigt den gewählten Ordner, die Umgebung als „ganzer Ordner“', () => {
    const { field } = mountSearch()
    expect((field.element as HTMLInputElement).value).toBe('Beispielprojekt (ganzer Ordner)')
    expect(field.attributes('aria-label')).toBe('Startordner')
    expect(mountSearch({ folder: 'docs' }).field.element.value).toBe('docs')
  })

  it('öffnet die Liste mit Klick und zeigt alle Ordner', async () => {
    const mounted = mountSearch()
    expect(mounted.wrapper.find('[role="listbox"]').exists()).toBe(false)
    await mounted.field.trigger('focus')
    await mounted.field.trigger('click')
    expect(mounted.field.attributes('aria-expanded')).toBe('true')
    expect(hits(mounted)).toEqual(['Beispielprojekt (ganzer Ordner)', 'docs', 'docs/alt', 'src', 'src/main'])
    expect(mounted.field.attributes('placeholder')).toBe('Ordner suchen …')
  })

  it('filtert beim Tippen und wählt mit Enter den besten Treffer', async () => {
    const mounted = mountSearch()
    await type(mounted, 'alt')
    expect(hits(mounted)).toEqual(['docs/alt'])
    await mounted.field.trigger('keydown', { key: 'Enter' })
    expect(mounted.wrapper.emitted('update:modelValue')).toEqual([['docs/alt']])
    expect(mounted.wrapper.find('[role="listbox"]').exists()).toBe(false)
  })

  it('wählt mit den Pfeilen rundum und mit Klick', async () => {
    const mounted = mountSearch()
    await type(mounted, 'src')
    expect(hits(mounted)).toEqual(['src', 'src/main'])
    await mounted.field.trigger('keydown', { key: 'ArrowUp' })
    expect(mounted.wrapper.findAll('[role="option"]').map((item) => item.attributes('aria-selected'))).toEqual([
      'false',
      'true'
    ])
    expect(mounted.field.attributes('aria-activedescendant')).toBe('folder-hit-1')
    await mounted.field.trigger('keydown', { key: 'ArrowDown' })
    expect(mounted.field.attributes('aria-activedescendant')).toBe('folder-hit-0')
    await mounted.wrapper.findAll('[role="option"]')[1]!.trigger('click')
    expect(mounted.wrapper.emitted('update:modelValue')).toEqual([['src/main']])
  })

  it('öffnet die Liste mit einem Pfeil, wenn sie zu ist', async () => {
    const mounted = mountSearch()
    await mounted.field.trigger('focus')
    await mounted.field.trigger('keydown', { key: 'ArrowDown' })
    expect(mounted.field.attributes('aria-expanded')).toBe('true')
  })

  it('sagt „Kein Ordner passt.“ und verweist darauf im Feld', async () => {
    const mounted = mountSearch()
    await type(mounted, 'zzz')
    expect(mounted.wrapper.get('[role="status"]').text()).toBe('Kein Ordner passt.')
    expect(mounted.field.attributes('aria-describedby')).toBe('folder-search-hint')
  })

  it('schließt mit Esc nur die Liste und hält die Taste vom Dialog fern', async () => {
    const mounted = mountSearch()
    await type(mounted, 'src')
    const outer = vi.fn()
    document.body.addEventListener('keydown', outer)
    await mounted.field.trigger('keydown', { key: 'Escape' })
    expect(outer).not.toHaveBeenCalled()
    expect(mounted.wrapper.find('[role="listbox"]').exists()).toBe(false)
    // Ohne offene Liste kommt Esc beim Dialog an.
    await mounted.field.trigger('keydown', { key: 'Escape' })
    expect(outer).toHaveBeenCalledOnce()
    document.body.removeEventListener('keydown', outer)
  })

  it('zeigt „Ordner werden gelesen …“, bis die Liste da ist', async () => {
    const mounted = mountSearch({ list: undefined })
    await mounted.field.trigger('focus')
    await mounted.field.trigger('click')
    expect(mounted.wrapper.text()).toContain('Ordner werden gelesen …')
  })

  it('nennt, wenn die Liste gekürzt ist', async () => {
    const mounted = mountSearch({ list: { folders: ['a'], truncated: true } })
    await mounted.field.trigger('focus')
    await mounted.field.trigger('click')
    expect(mounted.wrapper.text()).toContain('Der Ordner hat zu viele Unterordner.')
  })

  it('nimmt beim Verlassen des Felds den markierten Treffer, wenn etwas getippt wurde', async () => {
    const mounted = mountSearch()
    await type(mounted, 'main')
    await mounted.field.trigger('blur')
    expect(mounted.wrapper.emitted('update:modelValue')).toEqual([['src/main']])
  })

  it('behält beim Verlassen ohne Eingabe den alten Ordner', async () => {
    const mounted = mountSearch({ folder: 'docs' })
    await mounted.field.trigger('focus')
    await mounted.field.trigger('click')
    await mounted.field.trigger('blur')
    expect(mounted.wrapper.emitted('update:modelValue')).toBeUndefined()
    expect((mounted.field.element as HTMLInputElement).value).toBe('docs')
  })

  it('meldet vor dem Start, ob die Eingabe einen Ordner meint, und markiert sonst das Feld', async () => {
    const mounted = mountSearch()
    const search = mounted.wrapper.vm as unknown as { settle: () => boolean }
    expect(search.settle()).toBe(true)
    await type(mounted, 'zzz')
    expect(search.settle()).toBe(false)
    await flushPromises()
    expect(mounted.field.attributes('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(mounted.field.element)
    // Neue Eingabe nimmt die Markierung wieder weg.
    await mounted.field.setValue('src')
    expect(mounted.field.attributes('aria-invalid')).toBe('false')
  })
})
