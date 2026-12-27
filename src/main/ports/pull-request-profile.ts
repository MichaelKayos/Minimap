import type { AtomicStore } from './atomic-store'
import type { PullRequestWatchStore } from './pull-request-watch'

/** Je Projekt validiert der jeweilige Dienst die Fassung seiner Daten und Einstellungen. */
export interface PullRequestProfile {
  records: AtomicStore<Record<string, unknown>>
  options: AtomicStore<Record<string, unknown>>
  /** Der Stand für die Ereignisse, je Umgebung (workflows/71). */
  watch: PullRequestWatchStore
}
