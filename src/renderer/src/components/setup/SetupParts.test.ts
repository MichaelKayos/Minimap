import { describe, expect, it } from 'vitest'
import type { SetupPlanItem } from '../../../../shared/setup/model'
import CreatedPaths from './CreatedPaths.vue'
import SetupActions from './SetupActions.vue'
import SetupPlanList from './SetupPlanList.vue'
import { renderHtml } from '../render.testutil'

const keys = { cancel: 'Esc', submit: 'Ctrl+Enter' }
const actions = { closeOnly: false, busy: false, canSubmit: true, startSession: true, keys }

describe('Teile von „Projekt einrichten“', () => {
  it('listet angelegte Pfade', async () => {
    expect(await renderHtml(CreatedPaths, { paths: ['AGENTS.md', 'docs'] })).toBe(
      '<ul class="paths">\n<li>\n<code>AGENTS.md</code>\n</li>\n<li>\n<code>docs</code>\n</li>\n</ul>'
    )
  })

  it('zeigt Ordner im Plan mit Schrägstrich und lässt eine leere Liste weg', async () => {
    const items = [
      { kind: 'folder', path: 'tickets', action: 'create' },
      { kind: 'file', path: 'CLAUDE.md', action: 'skip' }
    ] as SetupPlanItem[]
    const html = await renderHtml(SetupPlanList, { items })
    expect(html).toMatch(/^<ul class="plan">\n<li class="action-create">\n<code>tickets\/<\/code>\n<span class="action">[^<]+<\/span>\n<\/li>\n<li class="action-skip">\n<code>CLAUDE.md<\/code>/)
    expect(await renderHtml(SetupPlanList, { items: [] })).toBe('')
  })

  it('bietet nach getaner Arbeit nur „Schließen“', async () => {
    const html = await renderHtml(SetupActions, { ...actions, closeOnly: true })
    expect(html).toBe('<button type="button" class="button primary">Schließen</button>')
  })

  it('sagt beim Einrichten ohne Session nur „Einrichten“, ohne Symbol', async () => {
    const html = await renderHtml(SetupActions, { ...actions, startSession: false })
    expect(html).toContain('<button type="submit" class="button primary"> Einrichten <kbd>Ctrl+Enter</kbd>\n</button>')
  })

  it('sperrt während des Schreibens Abbrechen und zeigt keinen Tastenhinweis am Knopf', async () => {
    const html = await renderHtml(SetupActions, { ...actions, busy: true, canSubmit: false })
    expect(html).toContain('<button type="button" class="button quiet" disabled>Abbrechen <kbd>Esc</kbd>\n</button>')
    expect(html).toMatch(/<button type="submit" class="button primary" disabled>[^<]+<\/button>$/)
  })
})
