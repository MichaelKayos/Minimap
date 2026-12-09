import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '../../../../mount'
import type { FilePreview as Preview } from '../../../../../../src/shared/explorer'
import { AUTO_SAVE_DELAY_MS } from '../../../../../../src/renderer/src/preview/auto-saver'
import { useEditingStore } from '../../../../../../src/renderer/src/stores/editing'
import { useOverlaysStore } from '../../../../../../src/renderer/src/stores/overlays'
import FilePreview from '../../../../../../src/renderer/src/components/explorer/FilePreview.vue'

// Der Arbeits-Thread färbt nur ein; ohne ihn zeigt der Editor den Text ungefärbt.
// Ein Test kann ihm ein Ergebnis vorgeben, dann antwortet er sofort.
const worker = vi.hoisted(() => ({ html: undefined as ((job: { kind: string }) => string) | undefined }))
vi.mock('../../../../../../src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: { kind: string }, result: { html?: string }) => void) => ({
    render: (job: { kind: string }) => {
      if (worker.html) done(job, { html: worker.html(job) })
    },
    close: vi.fn()
  })
}))

// Eine offene Ansicht hört auf Tasten des Fensters: Jeder Test räumt seine weg.
const views: { unmount(): void }[] = []
afterEach(() => {
  for (const view of views.splice(0)) view.unmount()
  worker.html = undefined
  vi.useRealTimers()
})

const text = (value: string, hash = 'h1', truncated = false): Preview => ({ kind: 'text', text: value, truncated, hash })

interface Options {
  path?: string
  props?: Record<string, unknown>
  attach?: boolean
}

async function open(preview: Preview, { path = 'docs/notiz.txt', props = {}, attach = false }: Options = {}) {
  const mounted = mountWithApp(FilePreview, {
    props: { path, ...props },
    stubs: { CanvasView: true, MarkdownView: true },
    attach
  })
  views.push(mounted.wrapper)
  const slot = (props['half'] as 'primary' | 'secondary' | undefined) ?? 'primary'
  const send = async (next: Preview) => {
    mounted.api.emit('preview.update', { slot, path, preview: next })
    await flushPromises()
  }
  await send(preview)
  const area = () => mounted.wrapper.get('textarea').element as HTMLTextAreaElement
  return { ...mounted, send, area }
}

const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))

describe('FilePreview', () => {
  it('meldet sich beim Öffnen für seine Hälfte an und zeigt den Text im Editor', async () => {
    const { wrapper, api, area } = await open(text('eins\nzwei'))
    expect(api.preview.show).toHaveBeenCalledWith({ slot: 'primary', path: 'docs/notiz.txt' })
    expect(area().value).toBe('eins\nzwei')
    expect(wrapper.find('.dirty').exists()).toBe(false)
  })

  it('markiert Änderungen mit * und speichert auf Cmd+S mit dem gelesenen Hash', async () => {
    const { wrapper, api } = await open(text('eins'))
    api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
    await wrapper.get('textarea').setValue('eins und mehr')
    expect(wrapper.find('.dirty').exists()).toBe(true)

    api.emit('preview.saveRequested', undefined)
    await flushPromises()
    expect(api.preview.save).toHaveBeenCalledWith({
      path: 'docs/notiz.txt',
      text: 'eins und mehr',
      expectedHash: 'h1',
      overwrite: false
    })
    expect(wrapper.find('.dirty').exists()).toBe(false)
  })

  it('beachtet Vorschauen der anderen Hälfte nicht', async () => {
    const { api, area } = await open(text('eins'))
    api.emit('preview.update', { slot: 'secondary', path: 'docs/notiz.txt', preview: text('fremd', 'h9') })
    await flushPromises()
    expect(area().value).toBe('eins')
  })

  it('meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await open(text('eins'))
    expect(api.listeners('preview.update')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('preview.update')).toBe(0)
    expect(api.preview.show).toHaveBeenLastCalledWith({ slot: 'primary' })
  })

  describe('Kopfzeile und Umschalter', () => {
    it('zeigt Namen und Pfad der Datei', async () => {
      const { wrapper } = await open(text('x'), { path: 'docs/unter/notiz.txt' })
      expect(wrapper.get('h1.name').text()).toBe('notiz.txt')
      expect(wrapper.get('.path').text()).toBe('docs/unter/notiz.txt')
    })

    it('schaltet bei Markdown zwischen Gerendert und Quelltext um', async () => {
      worker.html = () => '<h1>Titel</h1>'
      const { wrapper } = await open(text('# Titel'), { path: 'docs/notiz.md' })
      const [rendered, source] = wrapper.findAll('.modes button')
      expect(rendered!.text()).toBe('Gerendert')
      expect(source!.text()).toBe('Quelltext')
      expect(rendered!.attributes('aria-pressed')).toBe('true')
      expect(wrapper.findComponent({ name: 'MarkdownView' }).exists()).toBe(true)
      expect(wrapper.find('textarea').exists()).toBe(false)

      await source!.trigger('click')
      expect(source!.attributes('aria-pressed')).toBe('true')
      expect(rendered!.attributes('aria-pressed')).toBe('false')
      expect(wrapper.find('textarea').exists()).toBe(true)
    })

    it('hat bei einer einfachen Textdatei keinen Umschalter', async () => {
      const { wrapper } = await open(text('x'))
      expect(wrapper.find('.modes').exists()).toBe(false)
    })

    it('emittiert mit Esc `back`, aber nicht unter einem Dialog oder in der inaktiven Hälfte', async () => {
      const { wrapper } = await open(text('x'))
      press('Escape')
      expect(wrapper.emitted('back')).toHaveLength(1)

      press('a')
      expect(wrapper.emitted('back')).toHaveLength(1)

      await wrapper.setProps({ active: false })
      press('Escape')
      expect(wrapper.emitted('back')).toHaveLength(1)
    })

    it('überlässt Esc einem offenen Dialog', async () => {
      const { wrapper, pinia } = await open(text('x'))
      useOverlaysStore(pinia).open('dialog')
      press('Escape')
      expect(wrapper.emitted('back')).toBeUndefined()
    })

    it('schließt in der geteilten Ansicht mit Esc und dem ✕ nur die Hälfte', async () => {
      const { wrapper } = await open(text('x'), { props: { split: true } })
      press('Escape')
      expect(wrapper.emitted('close')).toHaveLength(1)
      expect(wrapper.emitted('back')).toBeUndefined()
      await wrapper.get('button.close').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(2)
    })

    it('geht mit dem Knopf zurück, außer die gemeinsame Kopfzeile hat ihn', async () => {
      const { wrapper } = await open(text('x'))
      await wrapper.get('button.back').trigger('click')
      expect(wrapper.emitted('back')).toHaveLength(1)
      await wrapper.setProps({ sharedToolbar: true })
      expect(wrapper.find('button.back').exists()).toBe(false)
    })
  })

  describe('Zeilennummern', () => {
    it('nummeriert Text, auch beim Tippen', async () => {
      const { wrapper } = await open(text('a\nb\nc'))
      expect(wrapper.get('.gutter').text()).toBe('1\n2\n3')
      await wrapper.get('textarea').setValue('a\nb\nc\nd\n')
      expect(wrapper.get('.gutter').text()).toBe('1\n2\n3\n4')
    })

    it('nummeriert Code', async () => {
      worker.html = () => '<pre><code>const a = 1</code></pre>'
      const { wrapper } = await open(text('const a = 1\nconst b = 2\n'), { path: 'src/a.ts' })
      expect(wrapper.get('.gutter').text()).toBe('1\n2')
      expect(wrapper.get('.layer').html()).toContain('const a = 1')
    })

    it('nummeriert gerendertes Markdown nicht, den Quelltext aber schon', async () => {
      worker.html = (job) => (job.kind === 'markdown' ? '<h1>Titel</h1>' : '<pre>x</pre>')
      const { wrapper } = await open(text('# Titel\n\nText\n'), { path: 'docs/notiz.md' })
      expect(wrapper.find('.gutter').exists()).toBe(false)
      await wrapper.findAll('.modes button')[1]!.trigger('click')
      expect(wrapper.get('.gutter').text()).toBe('1\n2\n3')
    })

    it('zeigt, solange Markdown dargestellt wird, einen Hinweis', async () => {
      const { wrapper } = await open(text('# Titel'), { path: 'docs/notiz.md' })
      expect(wrapper.get('[role="status"]').text()).toBe('Markdown wird dargestellt …')
    })
  })

  describe('Hinweise statt Vorschau', () => {
    it('zeigt vor der ersten Antwort „Datei wird gelesen …“', () => {
      const { wrapper } = mountWithApp(FilePreview, { props: { path: 'a.txt' }, stubs: { CanvasView: true } })
      expect(wrapper.get('[role="status"]').text()).toBe('Datei wird gelesen …')
    })

    it.each([
      ['missing', 'Diese Datei gibt es nicht (mehr).'],
      ['outside', 'Der Verweis führt zu einem Ziel außerhalb des Ordners.'],
      ['unreadable', 'Die Datei ließ sich nicht lesen.']
    ] as const)('sagt bei „%s“ warum, und bietet das Standardprogramm nicht an', async (reason, message) => {
      const { wrapper } = await open({ kind: 'unavailable', reason })
      expect(wrapper.get('.nothing h2').text()).toBe('Keine Vorschau')
      expect(wrapper.get('.nothing .notice').text()).toBe(message)
      expect(wrapper.find('.nothing button').exists()).toBe(false)
      expect(wrapper.find('textarea').exists()).toBe(false)
    })

    it('öffnet bei „Keine Vorschau“ die Datei im Standardprogramm', async () => {
      const { wrapper, api } = await open({ kind: 'none' })
      expect(wrapper.get('.nothing h2').text()).toBe('Keine Vorschau')
      expect(wrapper.find('.nothing .notice').exists()).toBe(false)
      await wrapper.get('.nothing button').trigger('click')
      expect(api.preview.openFile).toHaveBeenCalledWith('docs/notiz.txt')
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    })

    it('nennt bei einem zu großen Bild die Grenze', async () => {
      const { wrapper } = await open({ kind: 'none', tooLarge: true })
      expect(wrapper.get('.nothing .notice').text()).toMatch(/^Das Bild ist größer als \d+ MB\.$/)
    })

    it('zeigt, wenn das Standardprogramm die Datei nicht öffnen kann, den Grund', async () => {
      const { wrapper, api } = await open({ kind: 'none' })
      api.preview.openFile.mockResolvedValue('Kein Programm')
      await wrapper.get('.nothing button').trigger('click')
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe('Ließ sich nicht öffnen: Kein Programm')
    })

    it('weist bei nur dem Anfang einer Datei darauf hin und bietet kein Textfeld', async () => {
      const { wrapper, api } = await open(text('Anfang', 'h1', true))
      expect(wrapper.get('p.banner').text()).toContain('nur der Anfang')
      expect(wrapper.get('p.banner').text()).toContain('lässt sich nicht bearbeiten')
      expect(wrapper.find('textarea').exists()).toBe(false)
      expect(wrapper.get('.code').text()).toBe('Anfang')
      await wrapper.get('p.banner button').trigger('click')
      expect(api.preview.openFile).toHaveBeenCalledWith('docs/notiz.txt')
    })

    it('zeigt ein Bild als <img>', async () => {
      URL.createObjectURL = vi.fn(() => 'blob:bild')
      URL.revokeObjectURL = vi.fn()
      const { wrapper } = await open({ kind: 'image', mimeType: 'image/png', data: new Uint8Array([1]) }, { path: 'a.png' })
      expect(wrapper.get('.image img').attributes('src')).toBe('blob:bild')
      await wrapper.get('.image img').trigger('error')
      expect(wrapper.get('.nothing .notice').text()).toBe('Das Bild ließ sich nicht anzeigen.')
    })
  })

  describe('Bearbeiten', () => {
    it('bearbeitet gerendertes Markdown nicht, und der Entwurf bleibt beim Umschalten', async () => {
      worker.html = () => '<p>x</p>'
      const { wrapper, area } = await open(text('# Titel'), { path: 'docs/notiz.md' })
      expect(wrapper.find('textarea').exists()).toBe(false)

      const [rendered, source] = wrapper.findAll('.modes button')
      await source!.trigger('click')
      await wrapper.get('textarea').setValue('# Titel\nmehr')
      await rendered!.trigger('click')
      expect(wrapper.find('textarea').exists()).toBe(false)
      expect(wrapper.find('.dirty').exists()).toBe(true)

      await source!.trigger('click')
      expect(area().value).toBe('# Titel\nmehr')
    })

    it('zeigt das Textfeld mit dem Namen „Text der Datei“', async () => {
      const { wrapper } = await open(text('x'))
      expect(wrapper.get('textarea').attributes('aria-label')).toBe('Text der Datei')
    })

    it('zeigt ein gescheitertes Speichern als Hinweis und behält * und Text', async () => {
      const { wrapper, api, area } = await open(text('alt'))
      api.preview.save.mockResolvedValue({ ok: false, reason: 'failed', message: 'Schreibgeschützt' })
      await wrapper.get('textarea').setValue('alt neu')
      api.emit('preview.saveRequested', undefined)
      await flushPromises()
      expect(wrapper.get('.banner.failure').attributes('role')).toBe('alert')
      expect(wrapper.get('.banner.failure').text()).toBe('Das Speichern ist fehlgeschlagen: Schreibgeschützt')
      expect(wrapper.find('.dirty').exists()).toBe(true)
      expect(area().value).toBe('alt neu')
    })

    it('zeigt auch einen Aufruf, der selbst scheitert, als Hinweis', async () => {
      const { wrapper, api } = await open(text('alt'))
      api.preview.save.mockRejectedValue(new Error('Verbindung weg'))
      await wrapper.get('textarea').setValue('alt neu')
      api.emit('preview.saveRequested', undefined)
      await flushPromises()
      expect(wrapper.get('.banner.failure').text()).toContain('Verbindung weg')
    })

    it('speichert nur in der aktiven Hälfte', async () => {
      const left = await open(text('links'), { path: 'l.txt', props: { half: 'primary', active: false } })
      const right = await open(text('rechts'), { path: 'r.txt', props: { half: 'secondary', active: true } })
      await left.wrapper.get('textarea').setValue('links L')
      await right.wrapper.get('textarea').setValue('rechts R')
      right.api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
      // Beide Fenster teilen die Meldung `saveRequested` nicht: jede Fake-API ist eigen.
      left.api.emit('preview.saveRequested', undefined)
      right.api.emit('preview.saveRequested', undefined)
      await flushPromises()
      expect(left.api.preview.save).not.toHaveBeenCalled()
      expect(right.api.preview.save).toHaveBeenCalledWith(expect.objectContaining({ path: 'r.txt', text: 'rechts R' }))
      expect(left.wrapper.find('.dirty').exists()).toBe(true)
      expect(right.wrapper.find('.dirty').exists()).toBe(false)
    })

    it('speichert nicht, was nicht bearbeitbar ist', async () => {
      const { api } = await open(text('Anfang', 'h1', true))
      api.emit('preview.saveRequested', undefined)
      await flushPromises()
      expect(api.preview.save).not.toHaveBeenCalled()
    })
  })

  describe('Änderung von außen', () => {
    it('lädt ohne Änderungen still nach und behält Auswahl und Schreibmarke im Text', async () => {
      const long = (marker: string) => Array.from({ length: 120 }, (_, n) => `Zeile ${n} ${marker}`).join('\n')
      const { wrapper, area, send } = await open(text(long('a')), { attach: true })
      area().focus()
      area().setSelectionRange(20, 25)

      await send(text(long('b'), 'h2'))
      await nextTick()
      expect(area().value).toBe(long('b'))
      expect([area().selectionStart, area().selectionEnd]).toEqual([20, 25])
      expect(wrapper.find('.dirty').exists()).toBe(false)
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)

      // Wird der Text kürzer, bleibt die Auswahl innerhalb.
      await send(text('kurz', 'h3'))
      await nextTick()
      expect(area().value).toBe('kurz')
      expect([area().selectionStart, area().selectionEnd]).toEqual([4, 4])
      wrapper.unmount()
    })

    it('lässt mit * die Wahl: „Meine Fassung behalten“ speichert danach ohne Rückfrage', async () => {
      const { wrapper, api, area, send } = await open(text('alt'))
      await wrapper.get('textarea').setValue('alt meine')
      await send(text('von außen', 'h9'))
      const banner = wrapper.get('p.banner[role="alert"]')
      expect(banner.text()).toContain('Die Datei wurde außerhalb geändert.')
      expect(area().value).toBe('alt meine')

      const keep = banner.findAll('button').find((button) => button.text() === 'Meine Fassung behalten')!
      await keep.trigger('click')
      expect(wrapper.find('p.banner[role="alert"]').exists()).toBe(false)
      expect(area().value).toBe('alt meine')
      expect(wrapper.find('.dirty').exists()).toBe(true)

      api.preview.save.mockResolvedValue({ ok: true, hash: 'h10' })
      api.emit('preview.saveRequested', undefined)
      await flushPromises()
      expect(api.preview.save).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'alt meine', expectedHash: 'h9', overwrite: false })
      )
      expect(wrapper.find('.dirty').exists()).toBe(false)
    })

    it('lädt mit „Neu laden“ den Stand der Datei und lässt die Änderungen fallen', async () => {
      const { wrapper, area, send } = await open(text('alt'))
      await wrapper.get('textarea').setValue('alt meine')
      await send(text('von außen', 'h9'))
      const reload = wrapper.findAll('p.banner button').find((button) => button.text() === 'Neu laden')!
      await reload.trigger('click')
      expect(area().value).toBe('von außen')
      expect(wrapper.find('.dirty').exists()).toBe(false)
      expect(wrapper.find('p.banner[role="alert"]').exists()).toBe(false)
    })

    it('weist darauf hin, dass die Datei gelöscht wurde', async () => {
      const { wrapper, send } = await open(text('alt'))
      await wrapper.get('textarea').setValue('alt meine')
      await send({ kind: 'unavailable', reason: 'missing' })
      expect(wrapper.get('p.banner[role="alert"]').text()).toContain('gelöscht oder umbenannt')
      expect(wrapper.find('textarea').exists()).toBe(true)
    })
  })

  describe('Automatisch speichern', () => {
    async function openAuto() {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      const mounted = await open(text('alt'))
      useEditingStore(mounted.pinia).autoSave = true
      await nextTick()
      mounted.api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
      return mounted
    }

    it('speichert kurz nach der letzten Eingabe, nicht währenddessen', async () => {
      const { wrapper, api } = await openAuto()
      await wrapper.get('textarea').setValue('alt n')
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS - 1)
      await wrapper.get('textarea').setValue('alt neu')
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS - 1)
      expect(api.preview.save).not.toHaveBeenCalled()
      expect(wrapper.find('.dirty').exists()).toBe(true)

      await vi.advanceTimersByTimeAsync(1)
      expect(api.preview.save).toHaveBeenCalledOnce()
      expect(api.preview.save).toHaveBeenCalledWith(expect.objectContaining({ text: 'alt neu', overwrite: false }))
      await nextTick()
      expect(wrapper.find('.dirty').exists()).toBe(false)
    })

    it('speichert mit Cmd+S weiter sofort', async () => {
      const { wrapper, api } = await openAuto()
      await wrapper.get('textarea').setValue('alt neu')
      api.emit('preview.saveRequested', undefined)
      await vi.advanceTimersByTimeAsync(0)
      expect(api.preview.save).toHaveBeenCalledOnce()
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
      expect(api.preview.save).toHaveBeenCalledOnce()
    })

    it('pausiert bei einer Änderung von außen, bis „Meine Fassung behalten“ gewählt ist', async () => {
      const { wrapper, api, send } = await openAuto()
      await wrapper.get('textarea').setValue('alt meine')
      await send(text('von außen', 'h9'))
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
      expect(api.preview.save).not.toHaveBeenCalled()
      expect(wrapper.find('.dirty').exists()).toBe(true)

      const keep = wrapper.findAll('p.banner button').find((button) => button.text() === 'Meine Fassung behalten')!
      await keep.trigger('click')
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS)
      expect(api.preview.save).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'alt meine', expectedHash: 'h9', overwrite: false })
      )
    })

    it('speichert beim Einschalten auch Änderungen, die schon da sind', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      const { wrapper, api, pinia } = await open(text('alt'))
      api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
      await wrapper.get('textarea').setValue('alt neu')
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
      expect(api.preview.save).not.toHaveBeenCalled()

      useEditingStore(pinia).autoSave = true
      await nextTick()
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS)
      expect(api.preview.save).toHaveBeenCalledOnce()
    })

    it('lässt beim Schließen eine laufende Frist verfallen', async () => {
      const { wrapper, api } = await openAuto()
      await wrapper.get('textarea').setValue('alt neu')
      wrapper.unmount()
      await vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS * 2)
      expect(api.preview.save).not.toHaveBeenCalled()
    })
  })

  describe('HTML', () => {
    const page = (fields: Partial<Extract<Preview, { kind: 'text' }>> = {}): Preview => ({
      ...(text('<p>Hallo</p>') as Extract<Preview, { kind: 'text' }>),
      frameUrl: 'minimap-preview://t/?v=1',
      ...fields
    })
    const tooLarge: Preview = { kind: 'text', text: '<p>Hallo</p>', truncated: true, hash: 'h1', tooLargeToRender: true }
    // Den Rahmen lädt die Vorschau erst bei Bedarf nach.
    const loaded = async () => {
      await vi.dynamicImportSettled()
      await flushPromises()
    }
    const frame = (wrapper: { find(selector: string): { exists(): boolean } }) => wrapper.find('iframe')
    const openPage = async (preview: Preview = page(), props: Record<string, unknown> = {}) => {
      const opened = await open(preview, { path: 'docs/seite.html', props })
      await loaded()
      return opened
    }
    const request = (address: string, slot: 'primary' | 'secondary' = 'primary', path = 'docs/seite.html') => ({ slot, path, address })

    it('zeigt die Datei gerendert in einem abgeschotteten Rahmen', async () => {
      const { wrapper } = await openPage()
      const iframe = wrapper.get('iframe')
      expect(iframe.attributes('src')).toBe('minimap-preview://t/?v=1')
      expect(iframe.attributes('sandbox')).toBe('allow-scripts allow-forms')
      expect(iframe.attributes('referrerpolicy')).toBe('no-referrer')
      expect(iframe.attributes('allow')).toBeUndefined()
      expect(iframe.attributes('title')).toBe('Gerenderte Seite seite.html')
      expect(wrapper.find('textarea').exists()).toBe(false)
    })

    it('wechselt zum Quelltext und zurück, auch bei .htm', async () => {
      const { wrapper } = await open(page(), { path: 'docs/seite.HTM' })
      await loaded()
      const [rendered, source] = wrapper.findAll('.modes button')
      await source!.trigger('click')
      expect(frame(wrapper).exists()).toBe(false)
      expect(wrapper.get('textarea').element.value).toBe('<p>Hallo</p>')
      await rendered!.trigger('click')
      await loaded()
      expect(frame(wrapper).exists()).toBe(true)
    })

    it('lädt mit jeder neuen Adresse neu', async () => {
      const { wrapper, send } = await openPage()
      await send(page({ text: '<p>Neu</p>', hash: 'h2', frameUrl: 'minimap-preview://t/?v=2' }))
      expect(wrapper.get('iframe').attributes('src')).toBe('minimap-preview://t/?v=2')
    })

    it('sagt im Rahmen nicht, dass nur der Anfang da ist', async () => {
      const { wrapper } = await openPage(page({ truncated: true }))
      expect(frame(wrapper).exists()).toBe(true)
      expect(wrapper.text()).not.toContain('nur der Anfang')
    })

    it('zeigt bei einer zu großen Datei „Keine Vorschau“ mit Grund; der Quelltext bleibt lesbar', async () => {
      const { wrapper, api } = await openPage(tooLarge)
      expect(frame(wrapper).exists()).toBe(false)
      expect(wrapper.get('.nothing h2').text()).toBe('Keine Vorschau')
      expect(wrapper.get('.nothing .notice').text()).toBe('Die Datei ist größer als 20 MB.')
      await wrapper.get('.nothing button').trigger('click')
      expect(api.preview.openFile).toHaveBeenCalledWith('docs/seite.html')

      await wrapper.findAll('.modes button')[1]!.trigger('click')
      expect(wrapper.find('.nothing').exists()).toBe(false)
      expect(wrapper.text()).toContain('nur der Anfang')
      expect(wrapper.get('pre.code').text()).toBe('<p>Hallo</p>')
    })

    it('zeigt einen Link nach außen erst als Leiste und öffnet ihn auf Knopfdruck', async () => {
      const { wrapper, api } = await openPage()
      api.emit('preview.linkRequested', request('https://example.org/a'))
      await flushPromises()
      const bar = wrapper.get('.link-request')
      expect(bar.text()).toContain('Die Seite möchte https://example.org/a öffnen.')
      expect(api.app.openExternal).not.toHaveBeenCalled()

      api.emit('preview.linkRequested', request('https://example.org/b'))
      await flushPromises()
      expect(wrapper.get('.link-request').text()).toContain('https://example.org/b')

      await wrapper.get('.link-request button.open').trigger('click')
      expect(api.app.openExternal).toHaveBeenCalledExactlyOnceWith({ url: 'https://example.org/b' })
      expect(wrapper.find('.link-request').exists()).toBe(false)
    })

    it('schließt die Leiste, ohne etwas zu öffnen', async () => {
      const { wrapper, api } = await openPage()
      api.emit('preview.linkRequested', request('https://example.org/a'))
      await flushPromises()
      await wrapper.get('.link-request button.dismiss').trigger('click')
      expect(wrapper.find('.link-request').exists()).toBe(false)
      expect(api.app.openExternal).not.toHaveBeenCalled()
    })

    it('beachtet Anfragen der anderen Hälfte und anderer Dateien nicht', async () => {
      const { wrapper, api } = await openPage(page(), { half: 'secondary' })
      api.emit('preview.linkRequested', request('https://example.org/a', 'primary'))
      api.emit('preview.linkRequested', request('https://example.org/a', 'secondary', 'docs/andere.html'))
      await flushPromises()
      expect(wrapper.find('.link-request').exists()).toBe(false)
      api.emit('preview.linkRequested', request('https://example.org/a', 'secondary'))
      await flushPromises()
      expect(wrapper.find('.link-request').exists()).toBe(true)
    })

    it('räumt die Leiste beim Wechsel zum Quelltext und meldet sich beim Schließen ab', async () => {
      const { wrapper, api } = await openPage()
      api.emit('preview.linkRequested', request('https://example.org/a'))
      await flushPromises()
      await wrapper.findAll('.modes button')[1]!.trigger('click')
      expect(wrapper.find('.link-request').exists()).toBe(false)
      await wrapper.findAll('.modes button')[0]!.trigger('click')
      await loaded()
      expect(frame(wrapper).exists()).toBe(true)
      expect(wrapper.find('.link-request').exists()).toBe(false)
      expect(api.listeners('preview.linkRequested')).toBe(1)
      wrapper.unmount()
      expect(api.listeners('preview.linkRequested')).toBe(0)
    })
  })
})
