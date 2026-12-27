import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Session } from '@src/shared/session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import ReadingView from '@src/renderer/src/components/sessions/ReadingView.vue'
import { renderHtml } from '../render.testutil'
import { session as buildSession } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'

const session = (extra: Partial<Session> = {}): Session =>
  buildSession({ id: 's1', title: 'Entwurf', status: 'free', location: 'background', ...extra })

/** Der Verlauf kommt erst nach dem Rendern; ohne DOM bleibt die Ansicht beim Laden. */
describe('ReadingView', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('lädt den Verlauf, ohne „Übernehmen“', async () => {
    const html = await renderHtml(ReadingView, { sessionId: 's1', sessions: [session()] })
    expect(html).toContain('<div class="chat" tabindex="0" aria-label="Verlauf">')
    expect(html).toContain('<p class="loading-notice notice" role="status">')
    expect(html).not.toContain('class="banner')
    expect(html).not.toContain('Übernehmen')
  })

  it('bietet im Terminal „Übernehmen“ unter dem Verlauf an, nicht im Kopf', async () => {
    const html = await renderHtml(ReadingView, { sessionId: 's1', sessions: [session({ location: 'terminal' })] })
    expect(html).toContain('Im Terminal')
    expect(html.slice(0, html.indexOf('class="chat"'))).not.toContain('Übernehmen')
    expect(html.slice(html.indexOf('class="chat"'))).toContain('<button type="button" class="button">Übernehmen')
  })

  it('nennt die App, in der die Session läuft, statt Übernehmen anzubieten', async () => {
    const html = await renderHtml(ReadingView, {
      sessionId: 's1',
      sessions: [session({ location: 'terminal', hostApp: 'vscode' } as Partial<Session>)]
    })
    expect(html).toContain('In VS Code')
    expect(html).not.toContain('Übernehmen')
  })

  it('hat unten dieselbe Fußzeile wie das Terminal, die Subagents nur in ihrer eigenen Zeile (sessions/65)', async () => {
    const subagents = [{ id: 'a', name: 'Suche', status: 'running' }] as Session['subagents']
    const html = await renderHtml(ReadingView, {
      sessionId: 's1',
      sessions: [session({ model: 'claude-opus', subagents })]
    })
    expect(html).toContain('<section class="strip"')
    expect(html).toMatch(
      /<footer class="session-footer" role="group" aria-label="Angaben zur Session">[\s\S]*claude-opus[\s\S]*<\/footer>\n<\/div>$/
    )
    expect(html).not.toContain('subagent-count')
  })

  it('meldet ein gescheitertes Fortsetzen', async () => {
    useTerminalsStore().resumeFailures.set(sid('s1'), { kind: 'cli-failed', message: 'kaputt' })
    const html = await renderHtml(ReadingView, { sessionId: 's1', sessions: [session()] })
    expect(html).toMatch(/<p class="banner failure" role="alert" data-failure-kind="cli-failed">[^<]*kaputt/)
  })
})
