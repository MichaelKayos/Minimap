/**
 * Fenster mit Umgebung und Lage für die Ansicht je Fenster (agenten-zugriff/05, 08): die echte `createViews` über einem
 * nachgebauten Register; die Lage eines Fensters lässt sich im Test ändern.
 */
import { vi } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowPresence } from '@src/main/ports/window-registry'
import { createViews } from '@src/main/view'
import { fakePage } from './connection'
import { memoryFiles } from './memory-files'

export function fakeViewWindows(now = () => new Date('2026-12-20T10:12:03Z')) {
  const environments = new Map<string, AbsolutePath>()
  const states = new Map<number, WindowPresence>()
  const scopes = createConnectionScopes(vi.fn())
  const registry = {
    environmentOf: ({ id }: { id: string }) => {
      const path = environments.get(id)
      return path ? { path, name: path } : null
    },
    windowPresence: (pageId: number) => states.get(pageId) ?? null
  }
  function open(pageId: number, environment: AbsolutePath | undefined, state: Partial<WindowPresence> = {}) {
    const page = fakePage(pageId)
    if (environment) environments.set(page.id, environment)
    states.set(pageId, { visible: true, minimized: false, focused: false, ...state })
    return page
  }
  const views = createViews({ registry, scopeOf: scopes.scopeOf, now })
  return { views, scopes, states, open }
}

/** Der Weg zu keinem Fenster (agenten-zugriff/10). */
export const noShow = {
  steering: { steer: async () => 'no-window' as const },
  files: memoryFiles({}),
  nameOf: () => 'Codex'
}

/** Ohne Fenster: keine Ansicht, jedes Fenster unbekannt. */
export const noViews = {
  snapshotOf: () => undefined,
  windowsOf: () => [],
  windowFor: () => ({ reason: 'no-window' as const }),
  pageOf: () => undefined
}
