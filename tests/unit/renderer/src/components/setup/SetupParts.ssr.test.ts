import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { SetupPlanItem } from '../../../../../../src/shared/setup/model'
import CreatedPaths from '../../../../../../src/renderer/src/components/setup/CreatedPaths.vue'
import { rowsOf } from '../../../../../../src/renderer/src/components/setup/plan-groups'
import SetupActions from '../../../../../../src/renderer/src/components/setup/SetupActions.vue'
import SetupPlanList from '../../../../../../src/renderer/src/components/setup/SetupPlanList.vue'
import { renderHtml } from '../render.testutil'

const keys = { cancel: 'Esc', submit: 'Ctrl+Enter' }
const actions = { closeOnly: false, busy: false, canSubmit: true, showChoice: true, startSession: true, keys }
const item = (kind: string, path: string, action: string): SetupPlanItem => ({ kind, path, action }) as SetupPlanItem

// Haken und „Starten“ fragen den Stand von Claude Code (app-rahmen/32).
beforeEach(() => setActivePinia(createPinia()))

describe('Teile von „Projekt einrichten“', () => {
  it('listet angelegte Pfade', async () => {
    expect(await renderHtml(CreatedPaths, { paths: ['AGENTS.md', 'docs'] })).toBe(
      '<ul class="paths">\n<li>\n<code>AGENTS.md</code>\n</li>\n<li>\n<code>docs</code>\n</li>\n</ul>'
    )
  })

  it('zeigt Ordner im Plan mit Schrägstrich, trennt Ordner und Name und lässt eine leere Liste weg', async () => {
    const rows = rowsOf([item('folder', 'tickets', 'create'), item('content', 'docs/CLAUDE.md', 'skip')])
    const html = await renderHtml(SetupPlanList, { rows })
    expect(html).toMatch(
      /^<ul class="plan">\n<li class="action-create">\n<code>\n<span class="dir">\n<\/span>\n<span class="name">tickets\/<\/span>\n<\/code>\n<span class="visually-hidden action">[^<]+<\/span>\n<\/li>\n<li class="action-skip">\n<code>\n<span class="dir">docs\/<\/span>\n<span class="name">CLAUDE.md<\/span>\n<\/code>\n<span class="action">[^<]+<\/span>/
    )
    expect(await renderHtml(SetupPlanList, { rows: [] })).toBe('')
  })

  it('fasst neue Dateien eines Ordners in eine Zeile und klappt die Startvorlagen ein', async () => {
    const rows = rowsOf([item('content', 'docs/agents/a.md', 'create'), item('content', 'docs/agents/b.md', 'create')])
    const html = await renderHtml(SetupPlanList, {
      rows,
      templates: [item('template', '.minimap/templates/review.md', 'create')]
    })
    expect(html).toContain(
      '<li class="action-create folder-row">\n<code class="dir">docs/agents/</code>\n<ul class="names">'
    )
    expect(html).toMatch(
      /<li class="templates">\n<details>\n<summary>[\s\S]*<ul class="template-names">\n<li>\n<code>review<\/code>/
    )
  })

  it('bietet nach getaner Arbeit nur „Schließen“', async () => {
    const html = await renderHtml(SetupActions, { ...actions, closeOnly: true })
    expect(html).toBe('<button type="button" class="button primary">Schließen</button>')
  })

  it('sagt beim Einrichten ohne Session nur „Einrichten“, ohne Symbol', async () => {
    const html = await renderHtml(SetupActions, { ...actions, startSession: false })
    expect(html).toContain('<button type="submit" class="button primary"> Einrichten <kbd>Ctrl+Enter</kbd>\n</button>')
  })

  it('sperrt während des Schreibens Abbrechen und die Wahl und zeigt keinen Tastenhinweis am Knopf', async () => {
    const html = await renderHtml(SetupActions, { ...actions, busy: true, canSubmit: false })
    expect(html).toContain('<input checked type="checkbox" disabled aria-describedby="setup-session-hint">')
    expect(html).toContain('<button type="button" class="button quiet" disabled>Abbrechen <kbd>Esc</kbd>\n</button>')
    expect(html).toMatch(/<button type="submit" class="button primary" disabled>[^<]+<\/button>\n<\/div>$/)
  })

  it('lässt ohne Plan die Wahl der Session weg', async () => {
    const html = await renderHtml(SetupActions, { ...actions, showChoice: false })
    expect(html).toMatch(/^<div class="buttons">/)
  })
})
