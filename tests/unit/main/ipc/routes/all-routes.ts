import { onTestFinished } from 'vitest'
import { routeAll, type RouteDependencies } from '@src/main/ipc/routes/all'
import { createWindowScopes } from '@src/main/page/window-scope'
import type { Page } from '@src/main/ports/page'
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
      sessions: {},
      windows: {},
      files: {},
      scopes: createWindowScopes(() => {}),
      system: {},
      appFiles: { file: (name: string) => `/profil/${name}` },
      claudeReady: {},
      opener: {},
      ...parts
    } as unknown as RouteDependencies)
    onTestFinished(() => routes.dispose())
  })
}
