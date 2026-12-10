import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { useTerminalsStore } from '../../../../../../src/renderer/src/stores/terminals'
import TicketImageView from '../../../../../../src/renderer/src/components/workflow/TicketImageView.vue'

const ticketPath = '.scratch/alpha/issues/04-bildfehler.md'
const image = { kind: 'image', data: new Uint8Array([137, 80, 78, 71]), mimeType: 'image/png' }

let urls = 0
beforeEach(() => {
  urls = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:bild-${++urls}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
})
afterEach(() => vi.restoreAllMocks())

async function mountImage(props: { src?: string; alt?: string; index?: number } = {}, reply: unknown = image) {
  const mounted = mountWithApp(TicketImageView, {
    props: {
      ticketPath,
      src: props.src ?? 'assets/04-bildfehler-1.png',
      alt: props.alt ?? 'Screenshot 1',
      index: props.index ?? 1
    },
    api: { workflow: { ticketImage: () => Promise.resolve(reply as never) } }
  })
  await flushPromises()
  return mounted
}

describe('TicketImageView', () => {
  it('lädt das Bild über den Hauptprozess und zeigt es mit seinem Alt-Text', async () => {
    const { wrapper, api } = await mountImage()
    expect(api.workflow.ticketImage).toHaveBeenCalledWith({ ticket: ticketPath, src: 'assets/04-bildfehler-1.png' })
    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe('blob:bild-1')
    expect(img.attributes('alt')).toBe('Screenshot 1')
    expect(wrapper.get('button.image-button').attributes('aria-label')).toBe('Screenshot 1 groß in der Vorschau öffnen')
  })

  it('wechselt die geltende Fassung in einen Worktree, lädt es neu, mit demselben Pfad (worktree-management/12)', async () => {
    const { wrapper, api } = await mountImage()
    await wrapper.setProps({ worktree: '/repo.worktrees/alpha' })
    await flushPromises()
    expect(api.workflow.ticketImage).toHaveBeenCalledTimes(2)
    expect(api.workflow.ticketImage).toHaveBeenLastCalledWith({ ticket: ticketPath, src: 'assets/04-bildfehler-1.png' })
    expect(wrapper.get('img').attributes('src')).toBe('blob:bild-2')
  })

  it('ohne Alt-Text heißt es „Bild 2“', async () => {
    const { wrapper } = await mountImage({ alt: '', index: 2 })
    expect(wrapper.get('img').attributes('alt')).toBe('Bild 2')
  })

  it('ein Klick öffnet das Bild in der Vorschau, relativ zur Umgebung', async () => {
    const { wrapper } = await mountImage()
    const show = vi.spyOn(useTerminalsStore(), 'showFile').mockImplementation(() => undefined as never)
    await wrapper.get('button.image-button').trigger('click')
    expect(show).toHaveBeenCalledWith('.scratch/alpha/issues/assets/04-bildfehler-1.png')
  })

  it('zeigt erst „wird geladen“, dann den Grund, wenn es fehlt', async () => {
    let answer: (value: unknown) => void = () => undefined
    const mounted = mountWithApp(TicketImageView, {
      props: { ticketPath, src: 'assets/weg.png', alt: '', index: 1 },
      api: { workflow: { ticketImage: () => new Promise((resolve) => (answer = resolve)) as never } }
    })
    expect(mounted.wrapper.get('.placeholder').text()).toBe('Bild wird geladen …')
    answer({ kind: 'missing' })
    await flushPromises()
    expect(mounted.wrapper.find('img').exists()).toBe(false)
    expect(mounted.wrapper.get('.placeholder').attributes('role')).toBe('status')
    expect(mounted.wrapper.get('.placeholder').text()).toBe('Das Bild fehlt.')
  })

  it('gibt die Adresse beim Wechsel und beim Ausblenden frei', async () => {
    const { wrapper } = await mountImage()
    await wrapper.setProps({ src: 'assets/04-bildfehler-2.png' })
    await flushPromises()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:bild-1')
    expect(wrapper.get('img').attributes('src')).toBe('blob:bild-2')
    wrapper.unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:bild-2')
  })
})
