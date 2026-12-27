import type { AbsolutePath } from '../../shared/brands'
import type { SandboxFacts } from '../../shared/sandbox/model'
import type { RecentItem, RecentOpened } from '../../shared/recent-items'

export interface StoredEntry {
  path: AbsolutePath
  openedAt: number
  /** Der Ordner ist ein Sandbox-Projekt (ADR 0048); fehlt an jedem anderen. */
  sandbox?: SandboxFacts | undefined
}

type Reply<T> = { value: T } | { reason: 'io' | 'unsupported-version' }

/** Änderungen gelten jeweils dem aktuellen Stand, auch wenn ein anderes Fenster zuletzt geschrieben hat. */
export interface RecentEnvironments {
  list(): Reply<StoredEntry[]>
  /** Ohne `sandbox` behält ein vorhandener Eintrag, was er darüber weiß. */
  remember(path: string, openedAt: number, sandbox?: SandboxFacts): Reply<true>
  forget(path: string): Reply<StoredEntry | undefined>
  restore(entry: StoredEntry): Reply<true>
}

export interface RecentItems {
  list(root: AbsolutePath): RecentItem[]
  remember(root: AbsolutePath, opened: RecentOpened, now: number): Reply<true>
}

export interface Recents {
  environments: RecentEnvironments
  items: RecentItems
}
