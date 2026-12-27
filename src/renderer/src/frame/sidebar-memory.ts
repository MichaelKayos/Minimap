/**
 * Die gemerkte Wahl der rechten Seitenleiste je Projekt (native-agent-sessions/53, D50),
 * ohne Vue: was gemerkt wird und was beim Öffnen des Fensters davon noch gilt.
 */
import type { StoredSidebarContent } from '../../../shared/contract/stored-layout'
import type { Session } from '../../../shared/session'
import { openable } from '../sessions/session-facts'
import type { Content } from './layout'
import { resolveWith } from './layout-memory'

export type RestoredSidebar = { kind: 'session'; session: Session } | { kind: 'shell'; shell: string }

interface SidebarFacts {
  /** Die Sessions der Umgebung dieses Fensters. */
  sessions: readonly Session[]
  /** Die Shells, die das Fenster noch hat; nach einem Neustart der App keine. */
  shells: ReadonlySet<string>
  /** Die Sessions mit Terminal in diesem Fenster. */
  openIds: readonly string[]
  readOnly: (session: Session) => boolean
  /** Steht der Inhalt schon in einem Feld des Arbeitsbereichs? */
  inPane: (content: StoredSidebarContent) => boolean
}

/** Gemerkt werden nur Session und Shell; alles andere vergisst die Wahl. */
export function toStoredSidebar(content: Content | undefined): StoredSidebarContent | null {
  if (content?.kind === 'session') return { kind: 'session', id: content.id, reading: content.reading }
  if (content?.kind === 'shell') return { kind: 'shell', shell: content.shell }
  return null
}

/**
 * Was von der gemerkten Wahl beim Öffnen gilt: eine Session der Umgebung, die nicht
 * archiviert ist und sich öffnen lässt, oder eine Shell, die das Fenster noch hat;
 * beides nur, solange es nicht schon im Arbeitsbereich steht. Sonst nichts.
 */
export function restoredSidebar(
  stored: StoredSidebarContent | null | undefined,
  facts: SidebarFacts
): RestoredSidebar | undefined {
  if (!stored) return undefined
  const resolved = resolveWith(facts.sessions, facts.readOnly, { shells: facts.shells })(stored)
  if (resolved?.kind === 'shell') return facts.inPane(resolved) ? undefined : resolved
  if (resolved?.kind !== 'session' || facts.inPane(resolved)) return undefined
  const session = facts.sessions.find(({ id }) => id === resolved.id)
  return session && openable(session, facts.openIds) ? { kind: 'session', session } : undefined
}
