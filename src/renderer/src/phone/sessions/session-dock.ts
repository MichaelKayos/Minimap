/** Was am unteren Rand einer Session steht: Es sagt, was dieses Handy hier darf. */
import type { RemoteRow, RemoteView } from '../../../../shared/remote'

/**
 * `right`: Das Recht für Freigaben und Terminaleingaben fehlt, oder das zu starten, wo die Nachricht einen neuen Lauf begänne. `place`: Die Session nimmt hier nichts an, etwa weil sie
 * in einem fremden Terminal läuft. `closed`: Ihr Projekt ist in keinem Fenster offen, dort lässt sich nur lesen.
 */
type SessionDock = 'compose' | 'decision' | 'terminal' | ReadOnlyReason
export type ReadOnlyReason = 'right' | 'place' | 'closed'

export function dockOf(kind: RemoteRow['kind'], view: RemoteView): SessionDock {
  if (view.closed) return 'closed'
  if (view.control && view.requests?.length) return 'decision'
  if (view.terminal) return view.writable || (view.control && view.terminal.interactive) ? 'terminal' : 'right'
  if (view.writable) return 'compose'
  if (kind === 'terminal') return 'place'
  if (view.restarts) return 'right'
  if (view.status === 'needs-you' && !view.control) return 'right'
  // Der Anbieter nimmt im Lauf nichts an: Das Feld bleibt für den nächsten Auftrag, senden geht danach.
  return view.status === 'running' ? 'compose' : 'place'
}

/** Der Grund, wenn der untere Rand nur sagt, dass man hier liest. */
export const readOnlyReason = (dock: SessionDock | undefined): ReadOnlyReason | undefined =>
  dock === 'right' || dock === 'place' || dock === 'closed' ? dock : undefined

/** Text zum Einfügen ins Terminal: eine Zeile ohne Steuerzeichen, wie der Rechner sie annimmt (`remoteAction`). */
export const canType = (text: string): boolean => text.length > 0 && text.length <= 1000 && !/\p{Cc}/u.test(text)
