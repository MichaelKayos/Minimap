import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import NewTicketImages, {
  type NewTicketImage
} from '../../../../../../src/renderer/src/components/workflow/NewTicketImages.vue'

const image = (key: number): NewTicketImage => ({
  key,
  url: `blob:bild-${key}`,
  image: { type: 'image/png', data: new Uint8Array([key]) }
})

function mountField(images: NewTicketImage[] = [], props: { disabled?: boolean } = {}) {
  const mounted = mountWithApp(NewTicketImages, {
    props: {
      hintId: 'hint',
      modelValue: images,
      'onUpdate:modelValue': (next: NewTicketImage[]) => void mounted.wrapper.setProps({ modelValue: next }),
      ...props
    },
    slots: { default: '<textarea class="actual"></textarea>' },
    attach: true
  })
  return mounted
}

const revoke = vi.fn()
beforeEach(() => {
  revoke.mockClear()
  URL.revokeObjectURL = revoke
})
afterEach(() => vi.restoreAllMocks())

describe('NewTicketImages', () => {
  it('zeigt den Slot, den Hinweis mit Tastenkürzel und „Bild auswählen …“', () => {
    const { wrapper } = mountField()
    expect(wrapper.find('textarea.actual').exists()).toBe(true)
    expect(wrapper.get('#hint').text()).toBe('Bild einfügen (Ctrl+V) oder hierher ziehen: PNG, JPEG, WebP oder GIF.')
    expect(wrapper.get('button.choose').text()).toBe('Bild auswählen …')
    expect(wrapper.get('input[type="file"]').attributes('accept')).toBe('image/png,image/jpeg,image/webp,image/gif')
    expect(wrapper.find('ul.thumbs').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt jedes Bild mit Nummer und Knopf zum Entfernen', () => {
    const { wrapper } = mountField([image(1), image(2)])
    expect(wrapper.findAll('.thumb img').map((img) => [img.attributes('src'), img.attributes('alt')])).toEqual([
      ['blob:bild-1', 'Bild 1'],
      ['blob:bild-2', 'Bild 2']
    ])
    expect(wrapper.findAll('.thumb-remove').map((b) => b.attributes('aria-label'))).toEqual([
      'Bild 1 entfernen',
      'Bild 2 entfernen'
    ])
    wrapper.unmount()
  })

  it('entfernt ein Bild, gibt seine Adresse frei, sagt es für Screenreader und lässt den Fokus in der Reihe', async () => {
    const { wrapper } = mountField([image(1), image(2), image(3)])
    await wrapper.findAll('.thumb-remove')[1]!.trigger('click')
    await new Promise((resolve) => setTimeout(resolve))
    expect(revoke).toHaveBeenCalledWith('blob:bild-2')
    expect(wrapper.emitted('update:modelValue')![0]![0]).toEqual([
      expect.objectContaining({ key: 1 }),
      expect.objectContaining({ key: 3 })
    ])
    expect(wrapper.get('[role="status"]').text()).toBe('Bild 2 entfernt.')
    expect(document.activeElement).toBe(wrapper.findAll('.thumb-remove')[1]!.element)
    await wrapper.findAll('.thumb-remove')[1]!.trigger('click')
    await new Promise((resolve) => setTimeout(resolve))
    expect(document.activeElement).toBe(wrapper.findAll('.thumb-remove')[0]!.element)
    await wrapper.findAll('.thumb-remove')[0]!.trigger('click')
    await new Promise((resolve) => setTimeout(resolve))
    expect(document.activeElement).toBe(wrapper.get('button.choose').element)
    wrapper.unmount()
  })

  it('gibt beim Schließen alle Adressen frei', () => {
    const { wrapper } = mountField([image(1), image(2)])
    wrapper.unmount()
    expect(revoke.mock.calls.map(([url]) => url)).toEqual(['blob:bild-1', 'blob:bild-2'])
  })

  it('sperrt Auswählen und Entfernen, solange geschrieben wird', () => {
    const { wrapper } = mountField([image(1)], { disabled: true })
    expect(wrapper.get('button.choose').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.thumb-remove').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('nimmt beim Einfügen ohne Text die Bilder und verhindert das normale Einfügen; mit Text nichts', () => {
    const { wrapper } = mountField()
    const file = new File([new Uint8Array([1])], 'a.png', { type: 'image/png' })
    const withText = {
      preventDefault: vi.fn(),
      clipboardData: { types: ['text/plain'], files: [file] }
    } as unknown as ClipboardEvent
    wrapper.vm.paste(withText)
    expect(withText.preventDefault).not.toHaveBeenCalled()
    const withoutFiles = {
      preventDefault: vi.fn(),
      clipboardData: { types: ['text/html'], files: [] }
    } as unknown as ClipboardEvent
    wrapper.vm.paste(withoutFiles)
    expect(withoutFiles.preventDefault).not.toHaveBeenCalled()
    const withImage = {
      preventDefault: vi.fn(),
      clipboardData: { types: ['Files'], files: [file] }
    } as unknown as ClipboardEvent
    wrapper.vm.paste(withImage)
    expect(withImage.preventDefault).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('hängt ein Bild an, das beim Einfügen kommt, und weist einen falschen Typ mit Grund ab', async () => {
    const { wrapper } = mountField()
    const create = vi.fn(() => 'blob:neu')
    URL.createObjectURL = create
    const png = new File([new Uint8Array([1, 2])], 'a.png', { type: 'image/png' })
    wrapper.vm.paste({
      preventDefault: vi.fn(),
      clipboardData: { types: ['Files'], files: [png] }
    } as unknown as ClipboardEvent)
    await new Promise((resolve) => setTimeout(resolve))
    expect(wrapper.emitted('update:modelValue')![0]![0]).toEqual([
      expect.objectContaining({ url: 'blob:neu', image: { type: 'image/png', data: new Uint8Array([1, 2]) } })
    ])
    const pdf = new File([new Uint8Array([1])], 'a.pdf', { type: 'application/pdf' })
    wrapper.vm.paste({
      preventDefault: vi.fn(),
      clipboardData: { types: ['Files'], files: [pdf] }
    } as unknown as ClipboardEvent)
    await new Promise((resolve) => setTimeout(resolve))
    expect(wrapper.get('.error').text()).toBe('Nur PNG, JPEG, WebP und GIF lassen sich anhängen.')
    wrapper.unmount()
  })

  it('zeigt beim Ziehen von Dateien „Loslassen …“, nicht beim Ziehen aus der App', async () => {
    const { wrapper } = mountField()
    const zone = wrapper.get('.image-drop')
    const files = { types: ['Files'], dropEffect: 'none' }
    const overEvent = new Event('dragover', { bubbles: true, cancelable: true }) as Event & { dataTransfer?: unknown }
    overEvent.dataTransfer = files
    zone.element.dispatchEvent(overEvent)
    await wrapper.vm.$nextTick()
    expect(overEvent.defaultPrevented).toBe(true)
    expect(files.dropEffect).toBe('copy')
    expect(zone.classes()).toContain('over')
    expect(wrapper.get('#hint').text()).toBe('Loslassen, um das Bild anzuhängen')

    const inner = new Event('dragover', { bubbles: true, cancelable: true }) as Event & { dataTransfer?: unknown }
    inner.dataTransfer = { types: ['application/x-minimap-card'] }
    zone.element.dispatchEvent(inner)
    expect(inner.defaultPrevented).toBe(false)
    wrapper.unmount()
  })
})
