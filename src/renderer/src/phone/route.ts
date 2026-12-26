import type { RemoteRow } from '../../../shared/remote'
import type { RemoteInboxRow } from '../../../shared/remote/inbox'
import type { RemotePull } from '../../../shared/remote/pulls'

/** Die Reiter am unteren Rand, in ihrer Reihenfolge. */
export const tabs = ['chats', 'inbox', 'pulls', 'device'] as const
export type Tab = (typeof tabs)[number]
/** Womit die Seite beginnt. */
export const home = (): Route => ({ tab: 'chats' })

/** Die Reiter eines Pull Requests. */
export const pullTabs = ['overview', 'changes', 'checks', 'discussion'] as const
export type PullTab = (typeof pullTabs)[number]

/** Wo das Handy steht: ein Reiter, bei Chats und Pull Requests auch das Geöffnete. Eine Session über einem Pull Request führt zurück zu ihm. */
export interface Route {
  tab: Tab
  session?: RemoteRow
  /** Ein neuer Chat steht offen, noch ohne Session. */
  form?: true
  /** Er beginnt als Idee; der Ort bleibt zu ändern. */
  idea?: true
  /** Der neue Chat setzt `session` fort. */
  from?: Continuation
  /** Bei `session` steht der Entwurf der Idee da statt des Gesprächs. */
  draft?: true
  /** Über `session` liegt die Mindmap ihres Gesprächs. */
  map?: true
  /** Der geöffnete Pull Request. */
  pull?: RemotePull
  /** Sein Reiter; ohne die Übersicht. */
  part?: PullTab
  /** Die geöffnete Unterhaltung der Inbox. */
  inbox?: RemoteInboxRow
  /** Die Agenten der offenen Projekte. */
  agents?: true
  /** Darüber einer von ihnen; ohne `id` ein neuer. */
  agent?: AgentPlace
}

/** Ein Agent und die Kennung seines Projekts. */
export interface AgentPlace {
  project: string
  id?: string
}

/** Woraus ein neuer Chat entsteht: aus einer Session (remote-control/11) oder in einem Pull Request. */
export interface Continuation {
  /** Die Kennung seines Projekts; nur dort geht es weiter. */
  projectId: string
}

/**
 * Wie viel übereinander offen ist. Die Chats sind der Boden: Ein anderer Reiter liegt über ihnen, darauf eine Session, ein
 * neuer Chat und die Mindmap. So führt „Zurück“ erst zur Liste, bevor es die Seite verlässt.
 */
export const depthOf = (route: Route): number =>
  [
    route.tab !== 'chats',
    route.pull,
    route.session,
    route.form,
    route.map,
    route.inbox,
    route.agents,
    route.agent
  ].filter(Boolean).length

/** Ob zwei Stellen dasselbe zeigen; die Zeilen selbst können sich inzwischen geändert haben. */
export function samePlace(one: Route, other: Route): boolean {
  const key = (route: Route): string =>
    JSON.stringify([
      route.tab,
      route.session?.id,
      route.form,
      route.pull?.id,
      route.map,
      route.inbox?.id,
      route.agents,
      route.agent
    ])
  return key(one) === key(other)
}
