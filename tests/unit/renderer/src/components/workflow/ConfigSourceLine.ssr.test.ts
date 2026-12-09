import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import type { WorkflowConfigState } from '../../../../../../src/shared/workflow/model'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { renderHtml } from '../render.testutil'
import ConfigSourceLine from '../../../../../../src/renderer/src/components/workflow/ConfigSourceLine.vue'

// Die Brücke zum Hauptprozess: Beim Rendern auf dem Server ruft niemand sie auf.
vi.mock('../../../../../../src/renderer/src/app/api', () => ({
  api: new Proxy({}, { get: () => new Proxy({}, { get: () => vi.fn() }) })
}))

interface Setup {
  source?: 'repo' | 'local'
  problem?: WorkflowConfigState['problem']
  dirty?: boolean
  conflict?: 'save' | 'outside'
  busy?: boolean
}

function render(setup: Setup = {}): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStore()
  workflow.configSource = setup.source ?? 'local'
  workflow.configProblem = setup.problem
  return renderHtml(
    ConfigSourceLine,
    { dirty: setup.dirty ?? false, conflict: setup.conflict, busy: setup.busy ?? false },
    (app) => app.use(pinia)
  )
}

describe('ConfigSourceLine', () => {
  it('nennt die Datei im Repository mit Code und bietet nichts zum Speichern an', async () => {
    const html = await render({ source: 'repo' })
    expect(html).toContain('<section class="config-source" aria-label="Ort der Konfiguration">')
    expect(html).toContain('Liegt im Repository: <code>.minimap/workflow.json</code>')
    expect(html).toContain('<p class="source-hint">Gilt für alle im Team. Speichern schreibt diese Datei.</p>')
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

  it('sagt bei geändertem Entwurf, was „Im Repository speichern“ anlegt, und verweist den Knopf darauf', async () => {
    const html = await render({ dirty: true, busy: true })
    expect(html).toMatch(/<button type="button" class="button store" disabled aria-describedby="config-source-dirty">/)
    expect(html).toContain('<p id="config-source-dirty" class="source-result">Legt den gespeicherten Stand an;')
  })

  it('zeigt eine kaputte Datei im Repository rot und ohne Angebot zum Speichern', async () => {
    const html = await render({ problem: 'version', dirty: true })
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
    expect(outside).toContain('<strong>Die Konfiguration wurde geändert, während dieser Dialog offen war.</strong>')
    expect(outside).toContain('<button type="button" class="button">Neu laden</button>')
  })
})
