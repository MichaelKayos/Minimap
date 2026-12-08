import { describe, expect, it, vi } from 'vitest'
import NewSessionDialog from '../../../../../src/renderer/src/components/NewSessionDialog.vue'
import { renderHtml } from './render.testutil'
import type { DialogPreset } from '../../../../../src/renderer/src/stores/terminals'

vi.mock('../../../../../src/renderer/src/app/api', () => ({ api: { host: { id: 'win32' } } }))

const ticket = (extra: Partial<NonNullable<DialogPreset['ticket']>> = {}): DialogPreset => ({
  name: 'Ticket 3',
  prompt: 'Lies das Ticket.',
  ticket: {
    path: '.scratch/x/03.md',
    label: '#03',
    moveTo: { id: 'doing', title: 'In Arbeit' },
    defaultMove: true,
    alreadyLinked: true,
    phase: { action: 'Triagieren', explain: 'Ordnet das Ticket ein.' },
    ...extra
  }
})

const icon = (path: string): string =>
  '<svg class="ui-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" ' +
  `stroke-linejoin="round" aria-hidden="true">\n<path d="${path}">\n</path>\n</svg>`

/** Ohne DOM nur der Stand vor `onMounted`: Die gemerkte Wahl ist noch nicht geladen, Starten gesperrt. */
describe('NewSessionDialog', () => {
  it('zeigt ohne Vorgabe alle Optionen, Name und Nachricht darunter', async () => {
    const html = await renderHtml(NewSessionDialog, {})
    expect(html).not.toContain('ticket-preset')
    expect(html).not.toContain('options-summary')
    expect(html).toContain('<div id="new-session-options" class="options" style="">')
    expect(html.match(/name="permission-mode"/g)).toHaveLength(7)
    expect(html).toContain(
      '<div class="modes">\n<label class="">\n<input checked type="radio" name="permission-mode" value="">\n' +
        '<span class="mode">\n<span class="mode-name">Standard </span>\n</span>\n</label>\n' +
        '<label class="">\n<input type="radio" name="permission-mode" value="manual">\n<span class="mode">\n' +
        '<span class="mode-name">Nachfragen <code>manual</code>\n</span>\n' +
        '<small class="mode-explanation">Fragt vor jeder Änderung an Dateien und vor Befehlen.</small>\n</span>\n</label>'
    )
    expect(html).toContain(
      '<label class="danger">\n<input type="radio" name="permission-mode" value="bypassPermissions">\n<span class="mode">\n' +
        '<span class="mode-name">Alles erlauben <code>bypassPermissions</code>\n<span>– ohne jede Rückfrage</span>\n</span>\n' +
        '<small class="mode-explanation">Tut alles ohne jede Rückfrage, auch Riskantes.</small>\n</span>\n</label>\n</div>\n</fieldset>\n</div>\n' +
        '<label class="field">\n<span class="caption">Name <small>(optional)</small>\n</span>'
    )
    expect(html).toContain('<textarea rows="3" autofocus>')
    expect(html).toContain(
      '<div class="actions">\n<button type="button" class="button quiet">Abbrechen <kbd>Esc</kbd>\n</button>\n' +
        '<button type="button" class="button primary start" disabled>Starten <kbd>Ctrl+Enter</kbd>\n</button>\n</div>\n</dialog>'
    )
  })

  it('zeigt aus einem Ticket den Auftrag oben und die Optionen eingeklappt', async () => {
    const html = await renderHtml(NewSessionDialog, { preset: ticket() })
    expect(html).toContain('<h1 id="new-session-title">Neue Session</h1>\n<p class="subtitle">Triagieren · #03</p>')
    expect(html).toContain(
      '<div class="fields">\n<div class="ticket-preset">\n<p class="phase-explain">Ordnet das Ticket ein.</p>\n<p class="ticket-path">\n' +
        icon('M5 2.5h6.5L15 6v11.5H5zM11 2.5V6h4M7.5 10h5m-5 3h5') +
        ' <span>Aus Ticket #03 · <code>.scratch/x/03.md</code>\n</span>\n</p>\n' +
        '<p class="linked-notice">Dieses Ticket hat bereits eine verknüpfte Session.</p>\n</div>\n<label class="field">'
    )
    expect(html).toContain('<textarea rows="9" autofocus>Lies das Ticket.</textarea>')
    expect(html).toContain('<label class="move-ticket">\n<input checked type="checkbox"> Ticket nach „In Arbeit“ verschieben</label>')
    expect(html).toContain(
      '<button type="button" class="options-summary" aria-controls="new-session-options" aria-expanded="false">\n' +
        '<span class="caption">Modell · Aufwand · Rechte</span>\n<span class="summary-values">Standard · Standard · Standard</span>\n' +
        '<span class="summary-toggle">– ändern</span>\n</button>\n<div id="new-session-options" class="options" style="display:none;">'
    )
    expect(html.match(/name="permission-mode"/g)).toHaveLength(7)
  })

  it('lässt ohne Phase, Verknüpfung und Zielspalte die Zeilen dazu weg', async () => {
    const html = await renderHtml(NewSessionDialog, {
      preset: ticket({ phase: undefined, alreadyLinked: false, moveTo: undefined })
    })
    expect(html).not.toContain('subtitle')
    expect(html).toContain('<div class="ticket-preset">\n<p class="ticket-path">')
    expect(html).toContain('</span>\n</p>\n</div>\n<label class="field">')
    expect(html).not.toContain('linked-notice')
    expect(html).not.toContain('move-ticket')
  })

  it('zeigt mit dem Prompt einer Vorlage ohne Ticket die Optionen offen', async () => {
    const html = await renderHtml(NewSessionDialog, { preset: { name: '', prompt: 'Vorlage' } })
    expect(html).not.toContain('ticket-preset')
    expect(html).not.toContain('options-summary')
    expect(html).toContain('<textarea rows="9" autofocus>Vorlage</textarea>')
    expect(html).toContain('<div id="new-session-options" class="options" style="">')
  })
})
