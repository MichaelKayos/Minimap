import media from '@fixtures/native-agent-sessions/media.json'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import NativeBlockMedia from '@src/renderer/src/components/sessions/NativeBlockMedia.vue'
import NativeTranscript from '@src/renderer/src/components/sessions/NativeTranscript.vue'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'
import { nativeBlock } from '@src/shared/sessions/native-blocks'

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

function mount(raw: unknown, reply: object = { data: png, mimeType: 'image/png' }) {
  const api = createFakeApi()
  api.preview.documentImage.mockResolvedValue(reply as never)
  const { wrapper } = mountWithApp(NativeBlockMedia, {
    api,
    attach: true,
    props: { block: parse(nativeBlock, raw) as never }
  })
  return { api, wrapper }
}

describe('Medien im Verlauf', () => {
  it('lädt nichts von selbst und eine Webadresse auch auf Wunsch nicht', async () => {
    const local = mount(media.image)
    await flushPromises()
    expect(local.api.preview.documentImage).not.toHaveBeenCalled()
    const external = mount(media.external)
    await flushPromises()
    expect(external.wrapper.find('button').exists()).toBe(false)
    expect(external.wrapper.find('img').exists()).toBe(false)
    expect(external.wrapper.find('a').exists()).toBe(false)
    expect(external.wrapper.get('.reason').text()).toBe('Extern · nicht geladen')
    expect(external.wrapper.get('.address').text()).toContain('https://example.org/ausfall.png')
    expect(external.api.preview.documentImage).not.toHaveBeenCalled()
    expect(external.api.preview.externalImage).not.toHaveBeenCalled()
  })

  it('zeigt Quelle und Version und nennt das Bild erst nach dem geprüften Laden Original', async () => {
    const { api, wrapper } = mount(media.image)
    expect(wrapper.get('.meta').text()).toBe('Quelle: import-vorschau.png · Version c41a7e2 · Original nicht geprüft')
    await wrapper.get('button.load').trigger('click')
    await flushPromises()
    expect(api.preview.documentImage).toHaveBeenCalledWith('docs/belege/import-vorschau.png')
    expect(wrapper.get('.meta').text()).toBe('Quelle: import-vorschau.png · Version c41a7e2 · Original')
    expect(wrapper.get('img').attributes('alt')).toBe(media.image.alt)
  })

  it('erreicht Alternativtext und Vorschau mit der Tastatur und öffnet den Bildbetrachter', async () => {
    const { wrapper } = mount(media.pdfPage)
    const alt = wrapper.get('.alt')
    expect(alt.text()).toBe(media.pdfPage.alt)
    const load = wrapper.get('button.load')
    expect(load.attributes('aria-describedby')).toBe(alt.attributes('id'))
    await load.trigger('click')
    await flushPromises()
    const still = wrapper.get<HTMLButtonElement>('button.still')
    expect(document.activeElement).toBe(still.element)
    expect(still.attributes('aria-describedby')).toBe(alt.attributes('id'))
    await still.trigger('click')
    await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(true), { timeout: 3000 })
    // Ein Standbild belegt nicht das Original der PDF-Seite.
    expect(wrapper.get('.meta').text()).toBe('Quelle: pilotbericht.pdf · Version v2 · Auszug · Seite 3 von 12')
  })

  it('nennt den Grund des Lesepfads als Wort und lässt den Fokus am Knopf, wenn das Laden scheitert', async () => {
    const { wrapper } = mount(media.video, { reason: 'too-large' })
    const load = wrapper.get<HTMLButtonElement>('button.load')
    load.element.focus()
    await load.trigger('click')
    await flushPromises()
    const state = wrapper.get('.reason')
    expect(state.attributes('role')).toBe('status')
    expect(state.text()).toBe('Zu groß für die Vorschau')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('button.load').element)
  })

  it('zeigt bei ungültigem Format den Grund und bietet kein Laden an', () => {
    const { wrapper } = mount(media.wrongFormat)
    expect(wrapper.get('.reason').text()).toBe('Ungültiges Format')
    expect(wrapper.find('button.load').exists()).toBe(false)
  })

  it('fällt ohne Player auf Transkript und Zeitmarken zurück, die als Bezug in den Composer gehen', async () => {
    const { wrapper } = mount(media.audio)
    expect(wrapper.get('.reason').text()).toBe('Keine Wiedergabe in der App')
    expect(wrapper.find('audio').exists()).toBe(false)
    const marks = wrapper.findAll('.cues button')
    expect(marks.map((mark) => mark.text())).toEqual(['0:42', '0:51'])
    expect(marks[0]!.attributes('aria-label')).toBe('Ab 0:42 als Bezug übernehmen')
    await marks[0]!.trigger('click')
    expect(wrapper.emitted('quote')?.[0]?.[0]).toContain('[0:42] Nutzerin: Wenn das mittlere Feld leer ist')
  })

  it('zeigt das Transkript ohne Grund und lange Listen schrittweise', async () => {
    const cues = Array.from({ length: 60 }, (_, index) => ({ startMs: index * 1000, text: 'Satz ' + index }))
    const { wrapper } = mount({ ...media.transcript, excerpt: undefined, cues })
    expect(wrapper.get('.reason').text()).toBe('')
    expect(wrapper.findAll('.cues li')).toHaveLength(50)
    await wrapper.get('button.more').trigger('click')
    expect(wrapper.findAll('.cues li')).toHaveLength(60)
    expect(wrapper.find('button.more').exists()).toBe(false)
  })

  it('steht im Verlauf als Medium und reicht eine Zeitmarke als Zitat an den Composer weiter', async () => {
    const row: NativeRow = {
      id: 'b1',
      kind: 'block',
      sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
      runId: 'one',
      block: parse(nativeBlock, media.transcript)
    }
    const { wrapper } = mountWithApp(NativeTranscript, { props: { rows: [row], ready: true } })
    expect(wrapper.get('section.native-block').attributes('aria-label')).toBe('Medium')
    await wrapper.get('.cues button').trigger('click')
    expect((wrapper.emitted('quote')![0] as [string])[0]).toContain('[0:42] Nutzerin')
  })
})
