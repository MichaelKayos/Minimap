import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { FilePreview as Preview } from '@src/shared/explorer'
import { AUTO_SAVE_DELAY_MS } from '@src/renderer/src/preview/auto-saver'
import { lineTop } from '@src/renderer/src/preview/line-target'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'

// Der Arbeits-Thread färbt nur ein; ohne ihn zeigt der Editor den Text ungefärbt.
// Ein Test kann ihm ein Ergebnis vorgeben, dann antwortet er sofort.
const worker = vi.hoisted(() => ({ html: undefined as ((job: { kind: string }) => string) | undefined }))
vi.mock('@src/renderer/src/preview/renderer', () => ({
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

const text = (value: string, hash = 'h1', truncated = false): Preview => ({
  kind: 'text',
  text: value,
  truncated,
  hash
})

interface Options {
  path?: string
  props?: Record<string, unknown>
  attach?: boolean
  pinia?: Pinia
}

async function open(preview: Preview, { path = 'docs/notiz.txt', props = {}, attach = false, pinia }: Options = {}) {
  const mounted = mountWithApp(FilePreview, {
    props: { path, pane: 'p1', ...props },
    stubs: { CanvasView: true, MarkdownView: true },
    attach,
    ...(pinia ? { pinia } : {})
  })
  views.push(mounted.wrapper)
  const slot = (props['pane'] as string | undefined) ?? 'p1'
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
    expect(api.preview.show).toHaveBeenCalledWith({ slot: 'p1', path: 'docs/notiz.txt' })
    expect(area().value).toBe('eins\nzwei')
    expect(wrapper.find('.dirty').exists()).toBe(false)
  })

  it('markiert Änderungen mit * und speichert auf Cmd+S mit dem gelesenen Hash', async () => {
    const { wrapper, api } = await open(text('eins'))
    api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
    await wrapper.get('textarea').setValue('eins und mehr')
    expect(wrapper.find('.dirty').exists()).toBe(true)

    api.emit('app.commandRequested', 'save')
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
    api.emit('preview.update', { slot: 'p2', path: 'docs/notiz.txt', preview: text('fremd', 'h9') })
    await flushPromises()
    expect(area().value).toBe('eins')
  })

  it('meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await open(text('eins'))
    expect(api.listeners('preview.update')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('preview.update')).toBe(0)
    expect(api.preview.show).toHaveBeenLastCalledWith({ slot: 'p1' })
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

    it('Esc führt auch in der geteilten Ansicht zurück und schließt nie das Feld; nur das ✕ schließt es (app-rahmen/41)', async () => {
      const { wrapper } = await open(text('x'), { props: { split: true } })
      press('Escape')
      expect(wrapper.emitted('back')).toHaveLength(1)
      expect(wrapper.emitted('close')).toBeUndefined()
      await wrapper.get('button.close').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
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
      const { wrapper } = mountWithApp(FilePreview, {
        props: { path: 'a.txt', pane: 'p1' },
        stubs: { CanvasView: true }
      })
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
      const { wrapper } = await open(
        { kind: 'image', mimeType: 'image/png', data: new Uint8Array([1]) },
        { path: 'a.png' }
      )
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
      api.emit('app.commandRequested', 'save')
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
      api.emit('app.commandRequested', 'save')
      await flushPromises()
      expect(wrapper.get('.banner.failure').text()).toContain('Verbindung weg')
    })

    it('speichert nur in der aktiven Hälfte', async () => {
      const left = await open(text('links'), { path: 'l.txt', props: { pane: 'p1', active: false } })
      const right = await open(text('rechts'), { path: 'r.txt', props: { pane: 'p2', active: true } })
      await left.wrapper.get('textarea').setValue('links L')
      await right.wrapper.get('textarea').setValue('rechts R')
      right.api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
      // Beide Fenster teilen den Befehl `save` nicht: jede Fake-API ist eigen.
      left.api.emit('app.commandRequested', 'save')
      right.api.emit('app.commandRequested', 'save')
      await flushPromises()
      expect(left.api.preview.save).not.toHaveBeenCalled()
      expect(right.api.preview.save).toHaveBeenCalledWith(expect.objectContaining({ path: 'r.txt', text: 'rechts R' }))
      expect(left.wrapper.find('.dirty').exists()).toBe(true)
      expect(right.wrapper.find('.dirty').exists()).toBe(false)
    })

    it('speichert nicht, was nicht bearbeitbar ist', async () => {
      const { api } = await open(text('Anfang', 'h1', true))
      api.emit('app.commandRequested', 'save')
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
      api.emit('app.commandRequested', 'save')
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
      useSettingsStore(mounted.pinia).set('autoSave', true)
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
      api.emit('app.commandRequested', 'save')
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

      useSettingsStore(pinia).set('autoSave', true)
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
})

describe('FilePreview: zur Zeile springen (terminal/56)', () => {
  const lines = Array.from({ length: 100 }, (_, index) => `zeile ${index + 1}`).join('\n') + '\n'
  const startOf = (value: string, line: number): number =>
    value
      .split('\n')
      .slice(0, line - 1)
      .join('\n').length + 1
  /** Der sichtbare Ausschnitt der Vorschau ist 400 Pixel hoch. */
  const viewportOf400 = () => vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  afterEach(() => vi.restoreAllMocks())

  /** Die Datei steht im Feld `p1`, wie nach `showFile` aus dem Raster. */
  async function withJump(path: string, target: { line: number; column?: number }) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const view = useViewStore(pinia)
    await view.showFile(path, target)
    expect(view.paneOfFile(path)).toBe('p1')
    return { pinia, view }
  }

  it('öffnet an der Zeile: Schreibmarke am Zeilenanfang, Zeile im oberen Drittel', async () => {
    viewportOf400()
    const { pinia, view } = await withJump('docs/notiz.txt', { line: 42 })
    const { wrapper, area } = await open(text(lines), { pinia, attach: true })
    expect(area().selectionStart).toBe(startOf(lines, 42))
    const body = wrapper.get('.body').element
    expect(body.scrollTop).toBe(lineTop(42) - 100)
    expect(lineTop(42) - body.scrollTop).toBeLessThan(400 / 3)
    expect(view.jumpOf('p1')).toBeUndefined()
  })

  it('setzt die Schreibmarke bei Zeile und Spalte an die Spalte', async () => {
    const { pinia } = await withJump('docs/notiz.txt', { line: 42, column: 7 })
    const { area } = await open(text(lines), { pinia, attach: true })
    expect(area().selectionStart).toBe(startOf(lines, 42) + 6)
  })

  it('geht bei einer Zeile hinter dem Ende zur letzten Zeile', async () => {
    const { pinia } = await withJump('docs/notiz.txt', { line: 4000 })
    const { area } = await open(text(lines), { pinia, attach: true })
    expect(area().selectionStart).toBe(startOf(lines, 100))
  })

  it('springt im schon offenen Feld bei jedem Klick zur neuen Zeile; Ungespeichertes bleibt', async () => {
    const { wrapper, area, pinia } = await open(text(lines), { attach: true })
    await wrapper.get('textarea').setValue('neu\n' + lines)
    const view = useViewStore(pinia)

    await view.showFile('docs/notiz.txt', { line: 3 })
    await flushPromises()
    expect(area().selectionStart).toBe(startOf('neu\n' + lines, 3))
    await view.showFile('docs/notiz.txt', { line: 10, column: 2 })
    await flushPromises()
    expect(area().selectionStart).toBe(startOf('neu\n' + lines, 10) + 1)
    expect(area().value).toBe('neu\n' + lines)
    expect(wrapper.find('.dirty').exists()).toBe(true)
  })

  it('gilt nur einmal: Ein Neuladen springt nicht zurück', async () => {
    const { pinia } = await withJump('docs/notiz.txt', { line: 42 })
    const { area, send } = await open(text(lines), { pinia, attach: true })
    area().setSelectionRange(3, 3)
    await send(text('anders\n' + lines, 'h2'))
    expect(area().value).toBe('anders\n' + lines)
    expect(area().selectionStart).toBe(3)
  })

  it('übergeht die Zeile in der Leseansicht von Markdown, ohne Meldung', async () => {
    worker.html = () => '<h1>Titel</h1>'
    const { pinia, view } = await withJump('docs/notiz.md', { line: 3 })
    const { wrapper } = await open(text('# Titel\n\nText\n'), { path: 'docs/notiz.md', pinia })
    expect(wrapper.findComponent({ name: 'MarkdownView' }).exists()).toBe(true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(view.jumpOf('p1')).toBeUndefined()

    // Auch der Quelltext springt danach nicht mehr.
    await wrapper.findAll('.modes button')[1]!.trigger('click')
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).selectionStart).not.toBe('# Titel\n\n'.length)
  })

  it('übergeht die Zeile bei einem Bild, ohne Meldung', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:bild')
    URL.revokeObjectURL = vi.fn()
    const { pinia, view } = await withJump('a.png', { line: 3 })
    const { wrapper } = await open(
      { kind: 'image', mimeType: 'image/png', data: new Uint8Array([1]) },
      { path: 'a.png', pinia }
    )
    expect(wrapper.find('.image img').exists()).toBe(true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(view.jumpOf('p1')).toBeUndefined()
  })
})
