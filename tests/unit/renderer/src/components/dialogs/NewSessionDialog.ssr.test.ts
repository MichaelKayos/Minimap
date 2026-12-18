import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import NewSessionDialog from '@src/renderer/src/components/dialogs/NewSessionDialog.vue'
import { renderHtml } from '../render.testutil'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'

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
// Haken und „Starten“ fragen den Stand von Claude Code (app-rahmen/32).
beforeEach(() => setActivePinia(createPinia()))

describe('NewSessionDialog', () => {
  it('zeigt ohne Vorgabe alle Optionen, Name und Nachricht darunter', async () => {
    const html = await renderHtml(NewSessionDialog, {})
    expect(html).not.toContain('ticket-preset')
    expect(html).not.toContain('options-summary')
    expect(html).toContain('<div id="new-session-options" class="options" style="">')
    expect(html).not.toContain('type="radio"')
    // Session-Art, Modell, Effort, Berechtigungsmodus und Worktree.
    expect(html).toContain('class="session-kind"')
    expect(html.match(/<select/g)).toHaveLength(5)
    expect(html).toContain('<option value="bypassPermissions">Alles erlauben</option>')
    expect(html).not.toContain('id="permission-mode-note"')
    expect(html).toContain('<textarea rows="4" autofocus>')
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
    expect(html).toContain(
      '<label class="move-ticket">\n<input checked type="checkbox"> Ticket nach „In Arbeit“ verschieben</label>'
    )
    expect(html).toContain(
      '<button type="button" class="options-summary" aria-controls="new-session-options" aria-expanded="false">\n' +
        '<span class="summary-item">\n<span class="caption">Anbieter</span> <span class="summary-value">Claude</span> </span>\n' +
        '<span class="summary-item">\n<span class="caption">Modell</span> <span class="summary-value">Standard</span> </span>\n' +
        '<span class="summary-item">\n<span class="caption">Aufwand</span> <span class="summary-value">Standard</span> </span>\n' +
        '<span class="summary-item">\n<span class="caption">Rechte</span> <span class="summary-value">Standard</span> </span>\n' +
        '<span class="summary-toggle">ändern</span>\n</button>\n<div id="new-session-options" class="options" style="display:none;">'
    )
    // Session-Art, Modell, Effort, Berechtigungsmodus und Worktree.
    expect(html).toContain('class="session-kind"')
    expect(html.match(/<select/g)).toHaveLength(5)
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
