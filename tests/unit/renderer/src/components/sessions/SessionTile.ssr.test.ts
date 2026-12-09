import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../../../../src/shared/session'
import { renderHtml } from '../render.testutil'
import SessionTile from '../../../../../../src/renderer/src/components/sessions/SessionTile.vue'

vi.mock('../../../../../../src/renderer/src/app/api', () => ({ api: { host: { id: 'win32' } } }))
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe(): void {}
    disconnect(): void {}
  }
)

const session = (extra: Partial<Session> = {}): Session =>
  ({ id: 's1', title: 'Entwurf', status: 'idle', location: 'background', lastActivity: 0, ...extra }) as Session

/** Ohne Leerraum-Unterschiede: Vue fasst Leerraum im Text zusammen. */
const squeeze = (html: string): string => html.replace(/\s+/g, ' ')

describe('SessionTile', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('zeigt eine Session im Hintergrund mit Titel, Status, Model und letzter Nachricht', async () => {
    const html = await renderHtml(SessionTile, {
      session: session({
        status: 'needs-you',
        model: 'claude-sonnet-5-5-20261201',
        lastMessage: 'Fertig?',
        origin: 'cli'
      })
    })
    expect(html).toMatch(/^<article class="tile session status-needs-you openable" style="--pulse-delay:-\d+ms;">/)
    expect(html).toContain('<button type="button" class="open-session" aria-label="')
    expect(html).toContain('<div class="heading-actions">')
    expect(html).toMatch(/<span class="status-word" title="[^"]+">braucht dich<\/span>/)
    expect(html).toContain('<span class="model" title="claude-sonnet-5-5-20261201">sonnet-5-5</span>')
    expect(html).toContain('<time datetime="1970-01-01T00:00:00.000Z"')
    expect(html).toContain('<p class="message" title="Fertig?">Fertig?</p>')
    expect(html).toContain('<div class="summary">\n</div>')
    expect(html).toContain('<p class="location"')
  })

  it('sagt, wo eine Session ohne Terminal in der App läuft', async () => {
    const elsewhere = async (extra: Partial<Session>) =>
      squeeze(await renderHtml(SessionTile, { session: session(extra) })).match(
        /<div class="summary"> (.*?) <\/div>/
      )?.[1]
    expect(await elsewhere({ location: 'app' })).toBe('<p class="elsewhere">In einem anderen Fenster offen.</p>')
    expect(await elsewhere({ location: 'terminal' })).toMatch(/^<p class="elsewhere">[^<]+<\/p>$/)
    expect(await elsewhere({ location: 'terminal', hostApp: 'vscode' } as Partial<Session>)).toMatch(
      /^<p class="elsewhere">[^<]*VS Code[^<]*<\/p>$/
    )
    expect(await elsewhere({ location: 'nowhere' })).toMatch(/^<p class="transcript">[^<]+<\/p>$/)
    const transcript = await renderHtml(SessionTile, {
      session: session({ location: 'nowhere', recentMessages: ['eins', 'zwei'] })
    })
    expect(transcript).toContain('<p class="transcript">eins\nzwei</p>')
  })

  it('zeigt einen leeren Status mit Beschriftung und keinen Pulsschlag', async () => {
    const html = await renderHtml(SessionTile, { session: session({ status: undefined }) })
    expect(html).toMatch(/^<article class="tile session openable" style="">/)
    expect(html).toMatch(/<span class="empty status-word" title="[^"]+">/)
  })

  it('zeigt eine startende Session ohne ID mit Fläche, ohne Knöpfe und Zeit', async () => {
    const html = await renderHtml(SessionTile, { session: session({ id: '', title: '' }), provisional: true })
    expect(html).toContain('starting-tile')
    expect(html).toContain('<button type="button" class="open-session" aria-label="')
    expect(html).toContain('<span>Neue Session</span>')
    expect(html).not.toContain('heading-actions')
    expect(html).not.toContain('<time')
    expect(html).toMatch(
      /<div class="live">\n<div class="surface" role="status">\n<p class="step">[^<]+<\/p>\n<\/div>\n<\/div>/
    )
    expect(html).not.toContain('class="location"')
  })
})
