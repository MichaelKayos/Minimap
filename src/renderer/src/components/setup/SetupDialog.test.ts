import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SetupDialog from './SetupDialog.vue'
import { renderHtml } from '../render.testutil'

vi.mock('../../app/api', () => ({ api: { host: { id: 'win32' } } }))

/**
 * Ohne DOM nur der Stand vor `onMounted`: Der Plan wird noch geprüft. Die Zustände
 * danach (eingerichtet, Fehler, Liste) prüfen die E2E-Tests unter „Projekt einrichten“.
 */
describe('SetupDialog', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('zeigt vor dem ersten Plan Feld, Wahl und „Wird geprüft“, Einrichten gesperrt', async () => {
    const html = await renderHtml(SetupDialog, { environmentName: 'Ostlicht' })
    expect(html).toMatch(/<div class="fields">\n<p class="intro">[^<]*Ostlicht[^<]*<\/p>\n<div class="field">/)
    expect(html).not.toContain('outcome')
    expect(html).toContain(
      '<input id="setup-root" value="" type="text" spellcheck="false" maxlength="400" required autofocus aria-invalid="false" aria-describedby="setup-root-state">\n' +
        '<small id="setup-root-state" class="root-state">Relativer Pfad im Ordner, etwa .scratch. Fehlt er, wird er angelegt.</small>'
    )
    expect(html).toContain('<input checked type="checkbox" aria-describedby="setup-session-hint"> Danach eine Einrichtungs-Session starten</label>')
    expect(html).toContain(
      '<section class="files" aria-labelledby="setup-files" aria-busy="true">\n<h2 id="setup-files" class="caption">Was geschieht</h2>\n' +
        '<p class="muted">Wird geprüft …</p>\n</section>'
    )
    expect(html).toMatch(
      /<div class="dialog-actions">\n<p class="dialog-note">[^<]+<\/p>\n<button type="button" class="button quiet">Abbrechen <kbd>Esc<\/kbd>\n<\/button>\n<button type="submit" class="button primary" disabled>\n<svg class="ui-icon"[^>]*>\n<path d="m7 4 8.5 6L7 16z">\n<\/path>\n<\/svg> Einrichten und Session starten <kbd>Ctrl\+Enter<\/kbd>\n<\/button>\n<\/div>/
    )
  })
})
