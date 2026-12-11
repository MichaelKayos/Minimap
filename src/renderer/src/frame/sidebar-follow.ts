/**
 * Was die rechte Seitenleiste mit ihrer Session tut, wenn sich die Liste der
 * Sessions ändert, ohne Vue: behalten, lösen oder auf den neuen Stand bringen.
 */
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId, type Session } from '../../../shared/session'

type SidebarFollow = { kind: 'keep' } | { kind: 'clear' } | { kind: 'update'; session: Session }

interface SessionFacts {
  /** Steht die Session schon im Arbeitsbereich? */
  inPane: (id: SessionId) => boolean
  /** Zeigt die Session nur die Leseansicht? */
  readOnly: (session: Session) => boolean
}

/**
 * Verschwindet die Session aus der Liste (und stand sie vorher darin), wird sie
 * archiviert oder im Arbeitsbereich geöffnet, löst die Seitenleiste sie. Trägt
 * sie eine neue ID oder wechselt zwischen Terminal und Leseansicht, folgt sie.
 */
export function followSessionList(
  item: { id: SessionId; reading: boolean },
  list: Session[],
  previous: Session[] | undefined,
  facts: SessionFacts
): SidebarFollow {
  const session = sessionByAnyId(list, item.id)
  if (!session) return previous && sessionByAnyId(previous, item.id) ? { kind: 'clear' } : { kind: 'keep' }
  if (session.archived || facts.inPane(session.id)) return { kind: 'clear' }
  if (session.id !== item.id || facts.readOnly(session) !== item.reading) return { kind: 'update', session }
  return { kind: 'keep' }
}
