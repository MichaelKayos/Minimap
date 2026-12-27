/** Was ein Halt von den Sessions eines Laufs braucht (workflows/84), auch am Ticket-Autopiloten (workflows/89); umgesetzt in `app/workflow-session-halt.ts`. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { HoldReason } from '../../shared/workflows/journal'

/**
 * `taken-over`: Der Nutzer führt sie im Terminal weiter oder tippt gerade darin. `unsupported`: ein Chat, den Minimap
 * nicht anhalten und mit einem Auftrag wecken kann. Ohne Wert lässt es sich nicht sagen.
 */
export type SessionStanding = 'running' | 'ended' | 'taken-over' | 'unsupported' | undefined

interface WakeRequest {
  environment: AbsolutePath
  runId: string
  sessionId: SessionId
  /**
   * Alles ist geprüft und der Ordner gehalten, als Nächstes startet die CLI: Jetzt merkt sich der Halt, dass er weckt. Falsch:
   * Er weckt nicht mehr, und nichts startet.
   */
  begin: () => boolean
}

/**
 * `woken`: Sie arbeitet am Auftrag. `later`: Nichts ist gestartet, ein späterer Versuch ist sicher. Jeder andere Grund
 * braucht einen Menschen; nach `resume-uncertain` kann sie schon laufen, darum wird nichts wiederholt.
 */
export type WakeOutcome = 'woken' | 'later' | HoldReason

export type EndOutcome = 'ended' | 'taken-over' | 'failed' | 'unknown'
/** So oft fragt ein Halt bei `unknown` insgesamt; danach zählt es als gescheitert. */
export const END_ATTEMPTS = 10

export interface HaltSessions {
  look(environment: AbsolutePath, session: SessionId): Promise<SessionStanding>
  /**
   * Beendet nur die Session, nie eine Arbeitskopie. `ended` auch, wenn sie nicht mehr lief. `failed`: Das Beenden selbst
   * scheiterte. `unknown`: Ob sie läuft, ließ sich nicht sagen; ein neuer Versuch ist sicher.
   */
  end(session: SessionId): Promise<EndOutcome>
  wake(request: WakeRequest): Promise<WakeOutcome>
}
