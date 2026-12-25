import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import TicketImageView from '@src/renderer/src/components/workflow/TicketImageView.vue'

const ticketPath = '.scratch/alpha/issues/04-bildfehler.md'
const address = (number: number) => 'minimap-image://' + String(number).repeat(64) + '/'
const image = (number: number) => ({ kind: 'image', url: address(number) })

async function mountImage(
  props: { src?: string; alt?: string; index?: number; worktree?: string } = {},
  reply?: unknown
) {
  let urls = 0
  const mounted = mountWithApp(TicketImageView, {
    props: {
      ticketPath,
      src: props.src ?? 'assets/04-bildfehler-1.png',
      alt: props.alt ?? 'Screenshot 1',
      index: props.index ?? 1,
      worktree: props.worktree
    },
    api: { workflow: { ticketImage: () => Promise.resolve((reply ?? image(++urls)) as never) } }
  })
  await flushPromises()
  return mounted
}

describe('TicketImageView', () => {
  it('lädt das Bild über den Hauptprozess und zeigt es mit seinem Alt-Text', async () => {
    const { wrapper, api } = await mountImage()
    expect(api.workflow.ticketImage).toHaveBeenCalledWith({ ticket: ticketPath, src: 'assets/04-bildfehler-1.png' })
    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe(address(1))
    expect(img.attributes('alt')).toBe('Screenshot 1')
    expect(wrapper.get('button.image-button').attributes('aria-label')).toBe('Screenshot 1 groß in der Vorschau öffnen')
  })

  it('wechselt die geltende Fassung in einen Worktree, lädt es neu, mit demselben Pfad (worktree-management/12)', async () => {
    const { wrapper, api } = await mountImage()
    await wrapper.setProps({ worktree: '/repo.worktrees/alpha' })
    await flushPromises()
    expect(api.workflow.ticketImage).toHaveBeenCalledTimes(2)
    expect(api.workflow.ticketImage).toHaveBeenLastCalledWith({ ticket: ticketPath, src: 'assets/04-bildfehler-1.png' })
    expect(wrapper.get('img').attributes('src')).toBe(address(2))
  })

  it('ohne Alt-Text heißt es „Bild 2“', async () => {
    const { wrapper } = await mountImage({ alt: '', index: 2 })
    expect(wrapper.get('img').attributes('alt')).toBe('Bild 2')
  })

  it('ein Klick öffnet das Bild in der Vorschau, relativ zur Umgebung', async () => {
    const { wrapper } = await mountImage()
    const show = vi.spyOn(useViewOpenStore(), 'showFile').mockImplementation(() => undefined as never)
    await wrapper.get('button.image-button').trigger('click')
    expect(show).toHaveBeenCalledWith('.scratch/alpha/issues/assets/04-bildfehler-1.png')
  })

  it('ein Klick auf ein Bild der Fassung im Worktree öffnet es über den Hauptprozess (worktree-management/12)', async () => {
    const { wrapper, api } = await mountImage({ worktree: '/repo.worktrees/alpha' })
    const show = vi.spyOn(useViewOpenStore(), 'showFile').mockImplementation(() => undefined as never)
    api.workflow.openTicketImage.mockResolvedValue({ kind: 'opened' })
    const button = wrapper.get('button.image-button')
    expect(button.attributes('aria-label')).toBe('Screenshot 1 mit dem Programm des Systems öffnen')
    await button.trigger('click')
    await flushPromises()
    // Nur Ticket und `src`; welcher Ordner gilt, bestimmt der Hauptprozess.
    expect(api.workflow.openTicketImage).toHaveBeenCalledWith({ ticket: ticketPath, src: 'assets/04-bildfehler-1.png' })
    expect(show).not.toHaveBeenCalled()
  })

  it('öffnet das System das Bild nicht, sagt es ein Hinweis; gilt wieder der Hauptordner, zeigt es die Vorschau', async () => {
    const { wrapper, api } = await mountImage({ worktree: '/repo.worktrees/alpha' })
    const show = vi.spyOn(useViewOpenStore(), 'showFile').mockImplementation(() => undefined as never)
    const notice = vi.spyOn(useNoticesStore(), 'showNotice').mockImplementation(() => undefined)
    api.workflow.openTicketImage.mockResolvedValue({ kind: 'failed' })
    await wrapper.get('button.image-button').trigger('click')
    await flushPromises()
    expect(notice).toHaveBeenCalledWith('Das Bild ließ sich nicht öffnen.')
    expect(show).not.toHaveBeenCalled()
    api.workflow.openTicketImage.mockResolvedValue({ kind: 'main' })
    await wrapper.get('button.image-button').trigger('click')
    await flushPromises()
    expect(show).toHaveBeenCalledWith('.scratch/alpha/issues/assets/04-bildfehler-1.png')
  })

  it('ein Bild im Hauptordner fragt den Hauptprozess nicht', async () => {
    const { wrapper, api } = await mountImage()
    vi.spyOn(useViewOpenStore(), 'showFile').mockImplementation(() => undefined as never)
    await wrapper.get('button.image-button').trigger('click')
    expect(api.workflow.openTicketImage).not.toHaveBeenCalled()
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

  it('gibt ein beim Abruf abgewiesenes Bild frei und zeigt den Grund', async () => {
    const { wrapper, api } = await mountImage()
    await wrapper.get('img').trigger('error')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).not.toBe('')
    expect(api.workflow.releaseTicketImage).toHaveBeenCalledWith(address(1))
  })

  it('gibt auch die verspätete Antwort nach dem Ausblenden frei', async () => {
    let answer: (value: unknown) => void = () => undefined
    const { wrapper, api } = mountWithApp(TicketImageView, {
      props: { ticketPath, src: 'assets/weg.png', alt: '', index: 1 },
      api: { workflow: { ticketImage: () => new Promise((resolve) => (answer = resolve)) as never } }
    })
    wrapper.unmount()
    answer(image(1))
    await flushPromises()
    expect(api.workflow.releaseTicketImage).toHaveBeenCalledWith(address(1))
  })

  it('gibt die Adresse beim Wechsel und beim Ausblenden frei', async () => {
    const { wrapper, api } = await mountImage()
    await wrapper.setProps({ src: 'assets/04-bildfehler-2.png' })
    await flushPromises()
    expect(api.workflow.releaseTicketImage).toHaveBeenCalledWith(address(1))
    expect(wrapper.get('img').attributes('src')).toBe(address(2))
    wrapper.unmount()
    expect(api.workflow.releaseTicketImage).toHaveBeenCalledWith(address(2))
  })
})
