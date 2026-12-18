/**
 * Was die rechte Seitenleiste im Studio zeigt (design-studio/16, Q9, N13), ohne
 * Vue: die Session des Prototyps im aktiven Browser-Tab. Eine Session, die als
 * Feld offen ist oder in einem anderen Fenster hängt, wird nicht verschoben;
 * die Leiste nennt sie nur. Hat der Nutzer die Leiste von Hand belegt, folgt
 * sie bis zum nächsten Tabwechsel nicht (`off`).
 */
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId, type Session } from '../../../shared/session'
import type { StudioEntry } from '../../../shared/studio/model'

type StudioSidebar =
  /** Von Hand belegt: Es gilt, was der Nutzer hineingelegt hat. */
  | { kind: 'off' }
  /** Kein Tab, ein Tab ohne Prototyp oder noch nichts geladen: leer. */
  | { kind: 'empty' }
  /** Der Prototyp hat keine (brauchbare) Session: „Session zuordnen …“, „Neue Session …“. */
  | { kind: 'no-session'; prototypeId: string; name: string }
  /** Die Session steht als Feld oder in einem anderen Fenster: Name, Status, „Im Feld öffnen“. */
  | { kind: 'in-pane'; session: Session }
  /** Die Session steht in der Leiste, als Terminal oder Leseansicht. */
  | { kind: 'show'; session: Session }

interface SessionFacts {
  /** Steht die Session in einem Feld der Anordnung, gezeigt oder behalten? */
  inPane: (id: SessionId) => boolean
  /** Lässt sie sich hier zeigen: Leseansicht oder in diesem Fenster angehängt? */
  isHere: (session: Session) => boolean
}

export function studioSidebar(
  tab: { following: boolean; prototypeId: string | undefined },
  prototypes: readonly StudioEntry[],
  sessions: readonly Session[] | undefined,
  facts: SessionFacts
): StudioSidebar {
  if (!tab.following) return { kind: 'off' }
  const entry = prototypes.find(({ id }) => id === tab.prototypeId)
  if (!entry || !sessions) return { kind: 'empty' }
  // Nach `/bg` läuft dieselbe Session unter einer neuen ID weiter.
  const session = entry.session && sessionByAnyId([...sessions], entry.session)
  if (!session || session.archived) return { kind: 'no-session', prototypeId: entry.id, name: entry.name ?? entry.id }
  if (facts.inPane(session.id) || !facts.isHere(session)) return { kind: 'in-pane', session }
  return { kind: 'show', session }
}
