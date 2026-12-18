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

  it('lädt den Verlauf, ohne Hinweis zum Übernehmen', async () => {
    const html = await renderHtml(ReadingView, { sessionId: 's1', sessions: [session()] })
    expect(html).toContain('<div class="chat" tabindex="0" aria-label="Verlauf">')
    expect(html).toContain('<p class="loading-notice notice" role="status">')
    expect(html).not.toContain('class="banner')
    expect(html).not.toContain('<button type="button" class="button">Übernehmen</button>')
  })

  it('erklärt im Terminal, wie die Session übernommen wird', async () => {
    const html = await renderHtml(ReadingView, { sessionId: 's1', sessions: [session({ location: 'terminal' })] })
    expect(html).toContain('Im Terminal')
    expect(html).toMatch(/<code[^>]*>\/bg<\/code>/)
    expect(html).toContain('<button type="button" class="button">Übernehmen</button>')
  })

  it('nennt die App, in der die Session läuft, statt Übernehmen anzubieten', async () => {
    const html = await renderHtml(ReadingView, {
      sessionId: 's1',
      sessions: [session({ location: 'terminal', hostApp: 'vscode' } as Partial<Session>)]
    })
    expect(html).toContain('In VS Code')
    expect(html).not.toContain('class="button copy small"')
    expect(html).not.toContain('<button type="button" class="button">Übernehmen</button>')
  })

  it('meldet ein gescheitertes Fortsetzen', async () => {
    useTerminalsStore().resumeFailures.set(sid('s1'), { kind: 'cli-failed', message: 'kaputt' })
    const html = await renderHtml(ReadingView, { sessionId: 's1', sessions: [session()] })
    expect(html).toMatch(/<p class="banner failure" role="alert" data-failure-kind="cli-failed">[^<]*kaputt/)
  })
})
