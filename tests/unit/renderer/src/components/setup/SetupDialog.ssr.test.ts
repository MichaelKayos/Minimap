import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import SetupDialog from '@src/renderer/src/components/setup/SetupDialog.vue'
import { renderHtml } from '../render.testutil'

/**
 * Ohne DOM nur der Stand vor `onMounted`: Der Plan wird noch geprüft. Die Zustände
 * danach (eingerichtet, Fehler, Liste) prüfen die E2E-Tests unter „Projekt einrichten“.
 */
describe('SetupDialog', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('zeigt vor dem ersten Plan Feld, Sprache, Wahl und „Wird geprüft“, Einrichten gesperrt', async () => {
    const html = await renderHtml(SetupDialog, { environmentName: 'Ostlicht' })
    expect(html).toMatch(
      /<div class="fields">\n<p class="intro">[^<]*Ostlicht[^<]*<\/p>\n<div class="choices">\n<div class="field root-field">/
    )
    expect(html).not.toContain('outcome')
    expect(html).toContain(
      '<input id="setup-root" value="" type="text" spellcheck="false" maxlength="400" required autofocus aria-invalid="false" aria-describedby="setup-root-state">\n' +
        '<small id="setup-root-state" class="root-state">Relativer Pfad im Ordner, etwa .scratch. Fehlt er, wird er angelegt.</small>'
    )
    expect(html).toContain(
      '<div class="segmented" role="group" aria-labelledby="setup-language" aria-describedby="setup-language-hint">\n' +
        '<button type="button" lang="de" aria-pressed="true">Deutsch</button>\n<button type="button" lang="en" aria-pressed="false">English</button>\n</div>'
    )
    expect(html).toContain(
      '<section class="files" aria-label="Was geschieht" aria-busy="true">\n<p class="muted">Wird geprüft …</p>\n</section>\n<section class="tickets-skill group">'
    )
    // Der Haken für den Standard-Skill ist nicht vorbelegt und zeigt ohne ihn keine Ordner (setup-onboarding/07).
    expect(html).toContain(
      '<section class="tickets-skill group">\n<header class="group-heading">\n<label class="toggle check-toggle">\n<input type="checkbox"> Skill minimap-tickets für Agenten anlegen</label>\n</header>\n</section>\n<p class="later">'
    )
    expect(html).toMatch(
      /<div class="dialog-actions">\n<div class="session-choice in-footer">\n<label class="toggle check-toggle">\n<input checked type="checkbox" aria-describedby="setup-session-hint"> Danach eine Einrichtungs-Session starten<\/label>\n<small id="setup-session-hint" class="toggle-hint check-hint">[^<]+<\/small>\n<\/div>\n<div class="provider-picker compact setup-provider">[\s\S]*?<\/div>\n<\/div>\n<div class="buttons">\n<button type="button" class="button quiet">Abbrechen <kbd>Esc<\/kbd>\n<\/button>\n<button type="submit" class="button primary" disabled>\n<svg class="ui-icon"[^>]*>\n<path d="m7 4 8.5 6L7 16z">\n<\/path>\n<\/svg> Einrichten und Session starten <kbd>Ctrl\+Enter<\/kbd>\n<\/button>\n<\/div>\n<\/div>/
    )
  })
})
