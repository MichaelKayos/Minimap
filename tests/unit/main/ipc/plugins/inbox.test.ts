/**
 * Der Haupt-Teil der Inbox (erweiterungen/08): Er steht in `mainPlugins`, baut seine Dienste selbst (`provides`),
 * meldet seine fünf Vertragsbereiche an und reicht seine Beiträge (Tray, Beenden, Sessions, Hintergrund,
 * Zustellung) in die Behälter; mit dem Bereich der Erweiterung enden ihre Routen.
 */
import { describe, expect, it, vi } from 'vitest'
import { mainPlugins } from '@src/main/ipc/plugins'
import { mainPluginStarter } from '@src/main/ipc/plugins/define'
import { inboxMain, inboxNotice } from '@src/main/ipc/plugins/inbox'
import type { MainContributions } from '@src/main/ipc/plugins/contributions'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { messages } from '@src/shared/i18n/current'
import { contractOf } from '@src/shared/plugins/registry'
import { routeHarness } from '@tests/support/route-harness'

/** Die kleinsten Teile: Die Dienste halten sie nur, bis eine Anfrage kommt. */
function parts() {
  return {
    ports: { inboxJournal: () => async () => ({ reason: 'unavailable' as const }) },
    policy: {},
    platform: { id: 'linux' },
    agentProvider: {},
    appFiles: { file: (name: string) => `/profil/${name}` },
    scopes: createConnectionScopes(() => {}),
    tray: { available: () => false, refresh: vi.fn() },
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() }
  } as unknown as Parameters<typeof inboxMain.routes>[1]
}

function start() {
  const added = new Map<string, MainContributions>()
  const sink = { add: (id: string, given: MainContributions) => (added.set(id, given), { dispose: vi.fn() }) }
  let scope: { dispose(): void } | undefined
  let starter: ReturnType<typeof mainPluginStarter> | undefined
  const route = routeHarness((router) => {
    starter = mainPluginStarter([inboxMain], router, parts(), { error: vi.fn() }, { contributions: sink })
    const started = starter.start('inbox')
    scope = started?.ok ? started.scope : undefined
  })
  return { added, route, scope: scope!, starter: starter! }
}

describe('Haupt-Teil der Inbox (erweiterungen/08)', () => {
  it('steht in der Liste der Haupt-Teile', () => {
    expect(mainPlugins.map(({ plugin }) => plugin.id)).toContain('inbox')
  })

  it('meldet jeden Kanal seiner fünf Vertragsbereiche genau einmal an', () => {
    const { route } = start()
    const channels = Object.values(contractOf([inboxMain.plugin])).flatMap((area) =>
      Object.values(area as Record<string, { kind: string; channel: string }>)
        .filter(({ kind }) => kind === 'request' || kind === 'message')
        .map(({ channel }) => channel)
    )
    expect(channels.length).toBeGreaterThan(0)
    for (const channel of channels) expect(route.registered.get(channel)).toBe(1)
  })

  it('reicht seine Beiträge in die Behälter: Tray, Beenden, Sessions, Hintergrund, Zustellung', async () => {
    const { added } = start()
    const given = added.get('inbox')
    expect(Object.keys(given ?? {}).sort()).toEqual(
      [
        'agentDelivery',
        'closing',
        'environmentOpened',
        'keepsAlive',
        'ownSessions',
        'running',
        'tray',
        'trayArrived'
      ].sort()
    )
    // Ohne laufende Zustellung hält die Inbox nichts auf, hat keine eigenen Sessions und noch keinen Tray-Abschnitt.
    expect(given?.running?.()).toBe(0)
    expect(given?.keepsAlive?.()).toBe(false)
    expect([...((await given?.ownSessions?.()) ?? [])]).toEqual([])
    expect(given?.tray?.()).toBeUndefined()
  })

  it('abgeschaltet schließt sie ihre Zustellung; ein neuer Start wartet, bis die Journale zu sind (erweiterungen/08)', async () => {
    const { scope, starter } = start()
    expect(starter.closing('inbox')).toBeUndefined()
    scope.dispose()
    const closing = starter.closing('inbox')
    expect(closing).toBeInstanceOf(Promise)
    await closing
    expect(starter.closing('inbox')).toBeUndefined()
  })

  it('nennt beim Beenden ihre laufenden Turns mit Texten aus ihrem Katalog (erweiterungen/08)', () => {
    const given = start().added.get('inbox')
    expect(given?.closing?.(1)).toBe('1 Inbox-Turn wird beendet.')
    expect(given?.closing?.(3)).toBe('3 Inbox-Turns werden beendet.')
  })

  it('Hinweis des Systems: Texte aus ihrem Katalog, angezeigt über den Port `systemNotice` (erweiterungen/08)', () => {
    const show = vi.fn()
    inboxNotice(show)(2)
    const text = messages().inboxAlerts
    expect(show).toHaveBeenCalledWith({ title: text.title, body: text.count(2) })
  })
})
