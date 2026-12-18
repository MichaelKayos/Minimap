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

  it('zeigt Titel, Status, Model, Ort und Subagents einer Session', async () => {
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
    expect(html).toContain('<span class="fact model" title="Modell">claude-opus</span>')
    expect(html).toContain('<span class="fact" title="Läuft im Hintergrund.">Hintergrund</span>')
    expect(html).toContain('<span class="fact subagent-count" title="Suche · läuft">1 Subagent</span>')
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

  it('zeigt „Übernehmen“ nur auf Wunsch', async () => {
    const without = await renderHtml(SessionHeader, { sessionId: 's1', sessions: [session()] })
    const withTakeOver = await renderHtml(SessionHeader, { sessionId: 's1', sessions: [session()], takeOver: true })
    expect(without).not.toContain('Übernehmen')
    expect(withTakeOver).toContain('<button type="button" class="button">Übernehmen</button>')
  })
})
