import type { AtomicStore } from './atomic-store'

/** Je Projekt validiert der jeweilige Dienst die Fassung seiner Daten und Einstellungen. */
export interface PullRequestProfile {
  records: AtomicStore<Record<string, unknown>>
  options: AtomicStore<Record<string, unknown>>
}
