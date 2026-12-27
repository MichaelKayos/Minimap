import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { AUTO_SAVE_DELAY_MS } from '@src/renderer/src/preview/auto-saver'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useViewStore } from '@src/renderer/src/stores/view'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { worker } from './file-preview-worker.testutil'
import { open, text, sourceEditor } from './file-preview.testutil'

// Der Arbeits-Thread färbt nur ein; ohne ihn zeigt der Editor den Text ungefärbt (`file-preview-worker.testutil.ts`).
vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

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
    it('„Neu laden“ im Kopfmenü lässt die Datei sofort neu lesen und zeigt den neuen Stand', async () => {
      const { wrapper, api, area } = await open(text('eins'))
      const scope = effectScope()
      scope.run(() => useEntryMenuStore().follow())
      await wrapper.get('button.more').trigger('click')
      expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ reload: true }))
      api.preview.show.mockClear()
      api.emit('explorer.reloadChosen', 'docs/notiz.txt')
      expect(api.preview.show).toHaveBeenCalledWith({ slot: 'p1', path: 'docs/notiz.txt' })
      api.emit('preview.update', { slot: 'p1', path: 'docs/notiz.txt', preview: text('zwei', 'h2') })
      await flushPromises()
      expect(area().value).toBe('zwei')
      scope.stop()
    })

    it('verschiebt die Datei über das vorhandene Kopfmenü im selben Feld', async () => {
      const { wrapper, api } = await open(text('x'))
      const view = useViewStore()
      await view.navigate({ type: 'open', content: { kind: 'file', path: 'docs/notiz.txt' }, edge: 'right' })
      await view.navigate({ type: 'split', content: { kind: 'file', path: 'zweite.txt' }, edge: 'right' })
      const [source, target] = view.panes
      const scope = effectScope()
      scope.run(() => useEntryMenuStore().follow())
      await wrapper.get('button.more').trigger('click')
      expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ paneLayout: 'free' }))
      api.emit('explorer.paneLayoutChosen', { path: 'docs/notiz.txt', action: 'move' })
      await flushPromises()
      const dialog = wrapper.get('dialog.move-pane-dialog')
      const [destination, edge] = dialog.findAll('select')
      await destination!.setValue(target!.id)
      await edge!.setValue('right')
      await dialog.get('form').trigger('submit')
      expect(view.panes).toEqual([target, source])
      expect(view.activePane).toBe(source?.id)
      scope.stop()
    })

    it('zeigt Namen und Pfad der Datei', async () => {
      const { wrapper } = await open(text('x'), { path: 'docs/unter/notiz.txt' })
      expect(wrapper.get('h1.name').text()).toBe('notiz.txt')
      expect(wrapper.get('.path').text()).toBe('docs/unter/notiz.txt')
    })

    it('schaltet bei Markdown zwischen Gerendert und Quelltext um', async () => {
      worker.html = () => '<h1>Titel</h1>'
      const { wrapper } = await open(text('# Titel'), { path: 'docs/notiz.md' })
      const [rendered, , source] = wrapper.findAll('.modes button')
      expect(rendered!.text()).toBe('Lesen')
      expect(source!.text()).toBe('Quelltext')
      expect(rendered!.attributes('aria-pressed')).toBe('true')
      expect(wrapper.findComponent({ name: 'MarkdownView' }).exists()).toBe(true)
      expect(wrapper.find('textarea').exists()).toBe(false)

      await source!.trigger('click')
      expect(source!.attributes('aria-pressed')).toBe('true')
      expect(rendered!.attributes('aria-pressed')).toBe('false')
      expect((await sourceEditor(wrapper)).state.doc.toString()).toBe('# Titel')
    })

    it('zeigt den Speicherstand auch in der Leseansicht als Wort', async () => {
      const { wrapper } = await open(text('# Titel'), { path: 'docs/notiz.md' })
      const buttons = wrapper.findAll('.modes button')
      const status = wrapper.get('.preview-bar [role="status"]')
      expect(status.text()).toBe('gespeichert')
      await buttons[2]!.trigger('click')
      const source = await sourceEditor(wrapper)
      source.dispatch({ changes: { from: 0, to: source.state.doc.length, insert: 'Entwurf' } })
      await buttons[0]!.trigger('click')
      expect(status.text()).toBe('ungespeichert')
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
      await wrapper.get('[data-mode=source]').trigger('click')
      await sourceEditor(wrapper)
      expect(wrapper.get('.cm-lineNumbers').text()).toContain('123')
    })

    it('zeigt, solange Markdown dargestellt wird, einen Hinweis', async () => {
      const { wrapper } = await open(text('# Titel'), { path: 'docs/notiz.md' })
      expect(wrapper.get('.body [role="status"]').text()).toBe('Markdown wird dargestellt …')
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

    it('sperrt den Knopf mit „Wird geöffnet …“, solange das Standardprogramm startet', async () => {
      const { wrapper, api } = await open({ kind: 'none' })
      let finish: (reason: string | null) => void = () => undefined
      api.preview.openFile.mockReturnValue(new Promise<string | null>((resolve) => (finish = resolve)))
      const button = () => wrapper.get('.nothing button')
      await button().trigger('click')
      expect(button().attributes('disabled')).toBeDefined()
      expect(button().attributes('aria-busy')).toBe('true')
      expect(button().text()).toBe('Wird geöffnet …')
      await button().trigger('click')
      expect(api.preview.openFile).toHaveBeenCalledTimes(1)
      finish(null)
      await flushPromises()
      expect(button().attributes('disabled')).toBeUndefined()
      expect(button().attributes('aria-busy')).toBeUndefined()
      expect(button().text()).toBe('Im Standardprogramm öffnen')
    })

    it('sperrt auch den Knopf im Hinweis bei nur dem Anfang einer Datei', async () => {
      const { wrapper, api } = await open(text('Anfang', 'h1', true))
      api.preview.openFile.mockReturnValue(new Promise(() => undefined))
      await wrapper.get('p.banner button').trigger('click')
      expect(wrapper.get('p.banner button').attributes('disabled')).toBeDefined()
      expect(wrapper.get('p.banner button').text()).toBe('Wird geöffnet …')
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
      const { wrapper } = await open({ kind: 'image', url: 'minimap-image://bild/' }, { path: 'a.png' })
      expect(wrapper.get('.image img').attributes('src')).toBe('minimap-image://bild/')
      await wrapper.get('.image img').trigger('error')
      expect(wrapper.get('.nothing .notice').text()).toBe('Das Bild ließ sich nicht anzeigen.')
    })
  })

  describe('Bearbeiten', () => {
    it('bearbeitet gerendertes Markdown nicht, und der Entwurf bleibt beim Umschalten', async () => {
      worker.html = () => '<p>x</p>'
      const { wrapper } = await open(text('# Titel'), { path: 'docs/notiz.md' })
      expect(wrapper.find('textarea').exists()).toBe(false)

      const [rendered, , source] = wrapper.findAll('.modes button')
      await source!.trigger('click')
      const editor = await sourceEditor(wrapper)
      editor.dispatch({ changes: { from: editor.state.doc.length, insert: '\nmehr' } })
      await rendered!.trigger('click')
      expect(wrapper.find('textarea').exists()).toBe(false)
      expect(wrapper.find('.dirty').exists()).toBe(true)

      await source!.trigger('click')
      expect((await sourceEditor(wrapper)).state.doc.toString()).toBe('# Titel\nmehr')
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
