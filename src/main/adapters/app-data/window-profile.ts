import { createRightSidebarStore } from './right-sidebar-store'
import * as v from 'valibot'
import { readStoredBrowserTabs } from '../../../shared/browser'
import { legacyMirror, rememberedTabs } from '../../../shared/contract/stored-tabs'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import { usableContent } from '../../ports/stored-content'
import { savedSchema } from '../../ports/window-bounds'
import type { WindowProfile, WindowSave } from '../../ports/window-profile'
import type { Logger } from '../../ports/logger'
import { saveFailure } from './save-failure'
import { createWorkspaceLibrary } from './workspace-library'

function bounds(raw: unknown) {
  const parsed = v.safeParse(savedSchema, raw)
  if (!parsed.success) return undefined
  const { x, y, width, height, maximized } = parsed.output
  return { width, height, maximized: maximized === true, ...(x !== undefined && y !== undefined && { x, y }) }
}

export function jsonWindowProfile(data: AppData, log: Pick<Logger, 'error'>): WindowProfile {
  const save = (file: AppFile, key: string, value: unknown): WindowSave =>
    saveFailure(data.setKey(file, key, value ?? undefined)) ?? true
  return {
    sidebar: createRightSidebarStore(data, log),
    library: createWorkspaceLibrary(data, log),
    bounds: {
      read(root) {
        const read = usableContent(data.read(APP_FILES.windowState))
        return read.reason ? 'unavailable' : bounds(read.value?.[root])
      },
      save: (root, value) => save(APP_FILES.windowState, root, value)
    },
    layouts: {
      read(root) {
        const read = data.read(APP_FILES.layouts)
        if (!read.ok) return 'unavailable'
        if (!read.value || !Object.hasOwn(read.value, root)) return null
        // Ein kaputter oder unbekannter Eintrag bleibt stehen und wird nicht gelesen (app-rahmen/55, 95).
        return rememberedTabs(read.value[root]) ?? 'unavailable'
      },
      // Neben den Tabs die Anordnung in der alten Form: So liest eine ältere App den Eintrag ohne Absturz.
      save: (root, value) => save(APP_FILES.layouts, root, value && { ...legacyMirror(value), ...value })
    },
    tabs: {
      read(root) {
        const read = usableContent(data.read(APP_FILES.browserTabs))
        return read.reason ? undefined : readStoredBrowserTabs(read.value?.[root])
      },
      save: (root, value) => save(APP_FILES.browserTabs, root, value.tabs.length || value.draft ? value : undefined)
    }
  }
}
