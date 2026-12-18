import { onTestFinished } from 'vitest'
import { routeAll, type RouteDependencies } from '@src/main/ipc/routes/all'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeHarness } from '@tests/support/route-harness'

/** Ungenutzte Abhängigkeiten sind Platzhalter, die Routen greifen erst beim Aufruf darauf zu. */
export function allRoutes(parts: Record<string, unknown> = {}) {
  return routeHarness<Page>((router) => {
    const routes = routeAll(router, {
      platform: { id: 'linux' },
      cli: {},
      data: {},
      sessionIdOf: () => undefined,
      pty: {},
      preview: { studio: {} },
      // Die Inbox baut ihre Dienste beim Start (erweiterungen/08): ihr Journal antwortet nicht.
      ports: { inboxJournal: () => async () => ({ reason: 'unavailable' }) },
      agentProvider: {},
      policy: {},
      log: { error: () => {}, warn: () => {}, info: () => {} },
      sessions: {},
      nativeSessions: { mailProviders: [], overview: { onChanged: () => ({ dispose() {} }) } },
      windows: {},
      files: {},
      scopes: createConnectionScopes(() => {}),
      system: {},
      appFiles: { file: (name: string) => `/profil/${name}` },
      claudeReady: {},
      opener: {},
      // Der Schalter der Liste (erweiterungen/07): keine Erweiterung aus.
      settings: { get: () => [], onSet: () => () => {} },
      ...parts
    } as unknown as RouteDependencies)
    onTestFinished(() => routes.dispose())
  })
}
