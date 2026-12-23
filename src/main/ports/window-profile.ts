import type { AbsolutePath } from '../../shared/brands'
import type { StoredBrowserTabs } from '../../shared/browser'
import type { StoredLayout, StoredSidebarContent } from '../../shared/contract/stored-layout'
import type { WorkspaceChange, WorkspaceLibraryRead, WorkspaceWrite } from '../../shared/contract/workspace-library'
import type { WindowState } from './app-windows'

export interface WorkspaceLibraryStore {
  read(root: AbsolutePath): WorkspaceLibraryRead
  change(root: AbsolutePath, change: WorkspaceChange): WorkspaceWrite
}

export interface RightSidebarStore {
  remembered(root: AbsolutePath): StoredSidebarContent | null
  remember(root: AbsolutePath, value: StoredSidebarContent | null): void
}

/** Eine neuere Fassung verweigert das Schreiben, ohne einen E/A-Fehler auszulösen. */
export type WindowSave = true | { reason: 'io' | 'unsupported-version' }

export interface WindowProfile {
  sidebar: RightSidebarStore
  bounds: {
    read(root: string): WindowState | undefined | 'unavailable'
    save(root: string, value: WindowState): WindowSave
  }
  layouts: {
    read(root: AbsolutePath): StoredLayout | null | 'unavailable'
    save(root: AbsolutePath, value: StoredLayout | null): WindowSave
  }
  tabs: {
    read(root: AbsolutePath): StoredBrowserTabs | undefined
    save(root: AbsolutePath, value: StoredBrowserTabs): WindowSave
  }
  library: WorkspaceLibraryStore
}
