import type { AbsolutePath } from '../../shared/brands'
import type { PrWatchReason } from '../../shared/pull-request-watch'
import type { WatchedPull } from './pull-request-watch'

/**
 * Ein Lesen der Pull Requests, begonnen um `at`: ihr Stand, oder warum er fehlt. Nach `until` sagt der Stand nichts mehr
 * über jetzt, etwa nach dem Ruhezustand des Rechners.
 */
export type FactsReading =
  | { at: number; until: number; pulls: readonly WatchedPull[]; login: string | null }
  | { at: number; reason: PrWatchReason }

/**
 * Der gelesene Stand der Pull Requests für die Bedingungen eines Workflowschritts (workflows/73). Eine Erweiterung
 * bietet ihn an; ohne sie ist nichts lesbar, und keine Bedingung gilt als erfüllt. Den Takt hat allein sie: Ein Lauf mit
 * offenen Bedingungen ist ihr Bedarf (`awaitsPulls`).
 */
export interface PullRequestFacts {
  /** Das letzte Lesen dieser Umgebung seit dem Start der App. */
  latest(environment: AbsolutePath): FactsReading | undefined
  /** Liest jetzt und danach steht es in `latest`; falsch, wenn die Umgebung gerade nicht offen ist. */
  read(environment: AbsolutePath): Promise<boolean>
  /** Die Ordner der Features, deren Tickets der Datensatz dieses Pull Requests nennt (workflows/88); ohne Datensatz keine. */
  featuresOf?(environment: AbsolutePath, number: number): readonly string[]
}
