import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import type { WorkflowConfigState } from '@src/shared/workflow/model'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { renderHtml } from '../render.testutil'
import ConfigSourceLine from '@src/renderer/src/components/workflow/ConfigSourceLine.vue'

interface Setup {
  source?: 'repo' | 'local'
  problem?: WorkflowConfigState['problem']
  conflict?: 'save' | 'outside'
  busy?: boolean
}

function render(setup: Setup = {}): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStateStore()
  workflow.configSource = setup.source ?? 'local'
  workflow.configProblem = setup.problem
  return renderHtml(ConfigSourceLine, { conflict: setup.conflict, busy: setup.busy ?? false }, (app) => app.use(pinia))
}

describe('ConfigSourceLine', () => {
  it('nennt die Datei im Repository mit Code und bietet nichts zum Speichern an', async () => {
    const html = await render({ source: 'repo' })
    expect(html).toContain('<section class="config-source" aria-label="Ort der Konfiguration">')
    expect(html).toContain('Liegt im Repository: <code>.minimap/workflow.json</code>')
    expect(html).not.toContain('source-hint')
    expect(html).not.toContain('class="button store"')
    expect(html).not.toContain('class="source-result"')
    expect(html).not.toContain('config-notice')
  })

  it('bietet lokal „Im Repository speichern“ an', async () => {
    const html = await render()
    expect(html).toContain('<p class="where">Nur auf diesem Rechner</p>')
    expect(html).toMatch(/<button type="button" class="button store">\s*Im Repository speichern\s*<\/button>/)
    expect(html).not.toContain('id="config-source-dirty"')
  })

  it('zeigt eine kaputte Datei im Repository rot und ohne Angebot zum Speichern', async () => {
    const html = await render({ problem: 'version' })
    expect(html).toContain('<p class="config-notice error" role="alert">')
    expect(html).toContain('<span>\n<code>.minimap/workflow.json</code> stammt aus einer neueren Minimap.')
    expect(html).not.toContain('class="button store"')
    expect(html).not.toContain('id="config-source-dirty"')
  })

  it('fragt bei einem neuen Stand nach Neu laden oder Weiter bearbeiten', async () => {
    const saved = await render({ conflict: 'save', busy: true })
    expect(saved).toContain('<div class="config-notice" role="alert">')
    expect(saved).toContain('<strong>\n<code>.minimap/workflow.json</code> wurde inzwischen geändert.')
    expect(saved).toContain('<button type="button" class="button" disabled>Neu laden</button>')
    expect(saved).toContain('<button type="button" class="button quiet" disabled>Weiter bearbeiten</button>')
    const outside = await render({ conflict: 'outside' })
    expect(outside).toContain('<strong>Die Konfiguration wurde außerhalb geändert.</strong>')
    expect(outside).toContain('<button type="button" class="button">Neu laden</button>')
  })
})
