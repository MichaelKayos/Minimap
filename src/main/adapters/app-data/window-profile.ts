import { createRightSidebarStore } from './right-sidebar-store'
import * as v from 'valibot'
import { readStoredBrowserTabs } from '../../../shared/browser'
import { storedLayout } from '../../../shared/contract/stored-layout'
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import { savedSchema } from '../../ports/window-bounds'
import type { WindowProfile, WindowSave } from '../../ports/window-profile'
import type { Logger } from '../../ports/logger'
import { createWorkspaceLibrary } from './workspace-library'

function bounds(raw: unknown) {
  const parsed = v.safeParse(savedSchema, raw)
  if (!parsed.success) return undefined
  const { x, y, width, height, maximized } = parsed.output
  return { width, height, maximized: maximized === true, ...(x !== undefined && y !== undefined && { x, y }) }
}

export function jsonWindowProfile(data: AppData, log: Pick<Logger, 'error'>): WindowProfile {
  function save(file: AppFile, key: string, value: unknown): WindowSave {
    try {
      let written = false
      data.update(file, (raw) => {
        const next = { ...asObject(raw) }
        if (value == null) delete next[key]
        else next[key] = value
        written = true
        return next
      })
      return written || { reason: 'unsupported-version' }
    } catch {
      return { reason: 'io' }
    }
  }
  return {
    sidebar: createRightSidebarStore(data, log),
    library: createWorkspaceLibrary(data, log),
    bounds: {
      read(root) {
        try {
          return bounds(asObject(data.read(APP_FILES.windowState))[root])
        } catch {
          return 'unavailable'
        }
      },
      save: (root, value) => save(APP_FILES.windowState, root, value)
    },
    layouts: {
      read(root) {
        const read = data.readChecked(APP_FILES.layouts)
        if (!read.ok) return 'unavailable'
        if (!read.value || !Object.hasOwn(read.value, root)) return null
        const parsed = v.safeParse(storedLayout, read.value[root])
        return parsed.success ? parsed.output : 'unavailable'
      },
      save: (root, value) => save(APP_FILES.layouts, root, value)
    },
    tabs: {
      read(root) {
        try {
          return readStoredBrowserTabs(asObject(data.read(APP_FILES.browserTabs))[root])
        } catch {
          return undefined
        }
      },
      save: (root, value) => save(APP_FILES.browserTabs, root, value.tabs.length || value.draft ? value : undefined)
    }
  }
}
