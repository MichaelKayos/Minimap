import type { RemoteRow } from '../../../shared/remote'
import type { RemotePull } from '../../../shared/remote/pulls'

/** Die Reiter am oberen Rand, in ihrer Reihenfolge. */
export const tabs = ['sessions', 'pulls', 'device'] as const
export type Tab = (typeof tabs)[number]

/** Die Reiter eines Pull Requests. */
export const pullTabs = ['overview', 'changes', 'checks', 'discussion'] as const
export type PullTab = (typeof pullTabs)[number]

/** Wo das Handy steht: ein Reiter, bei Sessions und Pull Requests auch das Geöffnete. Eine Session über einem Pull Request führt zurück zu ihm. */
export interface Route {
  tab: Tab
  session?: RemoteRow
  /** Ein neuer Chat steht offen, noch ohne Session, mit `into` zum Pull Request `pull`. */
  form?: true
  /** Der neue Chat setzt `session` fort. */
  from?: Continuation
  /** Der geöffnete Pull Request. */
  pull?: RemotePull
  /** Die Kennung des Projekts, in dem die neue Session zu `pull` beginnt. */
  into?: string
}

/** Woraus ein neuer Chat entsteht (remote-control/11). */
export interface Continuation {
  /** Die Kennung des Projekts der Session; nur dort geht es weiter. */
  projectId: string
}
