import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Session } from '@src/shared/session'
import { renderHtml } from '../render.testutil'
import SessionHeader from '@src/renderer/src/components/sessions/SessionHeader.vue'
import { session as buildSession } from '@tests/unit/builders'

const session = (extra: Partial<Session> = {}): Session =>
  buildSession({ id: 's1', title: 'Entwurf', status: 'running', location: 'background', ...extra })

describe('SessionHeader', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('zeigt Titel und Status einer Session in einer Zeile; Model, Ort und Subagents stehen in der Fußzeile', async () => {
    const html = await renderHtml(SessionHeader, {
      sessionId: 's1',
      sessions: [
        session({
          model: 'claude-opus',
          subagents: [{ id: 'a', name: 'Suche', status: 'running' }] as Session['subagents']
        })
      ]
    })
    expect(html).toContain('<header class="bar status-running">')
    expect(html).toContain('<h1 class="title" title="Entwurf">\n<svg class="line-icon small title-icon"')
    expect(html).toContain('<span class="status-word" title="läuft: arbeitet, du musst nichts tun">läuft</span>')
    expect(html).not.toContain('claude-opus')
    expect(html).not.toContain('Hintergrund')
    expect(html).not.toContain('subagent-count')
    expect(html).not.toContain('class="facts"')
    // Umbenennen und Beenden liegen im ⋯-Menü (app-rahmen/38); ✕ nur, wenn mehr als ein Feld offen ist.
    expect(html).toContain('class="button quiet square pane-more"')
    expect(html).toContain('class="button quiet square split-session"')
    expect(html).not.toContain('class="button stop"')
    expect(html).not.toContain('close-pane')
  })

  it('zeigt eine neue Session als startend mit ausgegrauten Knöpfen', async () => {
    const html = await renderHtml(SessionHeader, { sessions: [] })
    expect(html).toContain('<bdi class="truncate">Neue Session</bdi>')
    expect(html).toMatch(/<span class="status-word" title="Status">startet<\/span>/)
    expect(html).toMatch(/class="button quiet square pane-more" disabled/)
    expect(html).toMatch(/class="button quiet square split-session"[^>]* disabled/)
  })

  it('zeigt in der Leseansicht das Verlaufs-Symbol und keinen Beenden-Knopf', async () => {
    const html = await renderHtml(SessionHeader, { sessionId: 's1', sessions: [session()], reading: true })
    expect(html).not.toContain('title-icon')
    expect(html).not.toContain('button stop')
  })

  it('lässt ein leeres Statuswort mit der Beschriftung „Status“ stehen', async () => {
    const html = await renderHtml(SessionHeader, {
      sessionId: 's1',
      sessions: [session({ status: undefined, location: undefined })]
    })
    expect(html).toContain('<span class="empty status-word" title="Status">')
    expect(html).not.toContain('button stop')
  })

  it('hat in der Leseansicht weder „Fortsetzen“ noch „Übernehmen“: Beides steht dort unten (remote-control/04)', async () => {
    const ended = { sessionId: 's1', sessions: [session({ status: 'ended', location: 'nowhere' })] }
    expect(await renderHtml(SessionHeader, ended)).toContain('Fortsetzen')
    expect(await renderHtml(SessionHeader, { ...ended, reading: true })).not.toContain('Fortsetzen')
    const terminal = { sessionId: 's1', sessions: [session({ location: 'terminal' })], reading: true }
    expect(await renderHtml(SessionHeader, terminal)).not.toContain('Übernehmen')
  })
})
