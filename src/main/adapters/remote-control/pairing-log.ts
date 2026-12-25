/** Fehlversuche beim Koppeln und das Ende jeder Einladung, im Protokoll der App: nie mit dem Code. */
import type { Logger } from '../../ports/logger'
import { UNLIMITED_ATTEMPT } from '../../ports/remote-control'

export type RemoteLog = Pick<Logger, 'info' | 'warn' | 'error'>

/** `full`: der Code stimmt, aber es sind schon so viele Geräte gekoppelt, wie es höchstens geben darf. */
type Uncounted = 'no-code' | 'full'

/**
 * Womit eine Einladung endete. `not-saved`: der Code stimmte, das Gerät ließ sich aber nicht speichern und ist nicht
 * gekoppelt. `forgotten`: Der Nutzer entfernte alle Geräte. `stopped`: Die Freigabe endete.
 */
export type InvitationEnd = 'wrong-codes' | 'paired' | 'not-saved' | 'expired' | 'replaced' | 'forgotten' | 'stopped'

export type PairingLog = ReturnType<typeof pairingLog>

const OPERATION = 'remote-control.pairing'
const REFUSAL_EVERY_MS = 60_000

export function pairingLog(log?: RemoteLog) {
  const refusals = new Map<string, number>()
  return {
    /** Ein falscher Code; jeder bekommt seine Zeile. `left`: wie viele die Einladung noch erlaubt. */
    wrongCode(sender: string, left: number) {
      log?.warn(OPERATION, { reason: 'wrong-code', sender, left })
    },
    /** Ein Fehlversuch, der bei offener Einladung nicht zählt; auch er bekommt jedes Mal seine Zeile, in eigener Datei. */
    uncounted(sender: string, reason: Uncounted) {
      log?.warn(UNLIMITED_ATTEMPT, { reason, sender })
    },
    /** `sender` fehlt, wo niemand anfragte. */
    ended(cause: InvitationEnd, sender?: string) {
      const level = cause === 'wrong-codes' ? 'warn' : 'info'
      log?.[level](OPERATION, { reason: 'invitation-ended', cause, ...(sender !== undefined && { sender }) })
    },
    /**
     * Ein Versuch ohne offene Einladung: je Absender höchstens eine Zeile je Minute, denn nichts begrenzt sie. Auch die
     * Zahl der Absender ist offen, deshalb in eigener Datei.
     */
    uninvited(sender: string) {
      const now = Date.now()
      for (const [other, at] of refusals) if (now - at >= REFUSAL_EVERY_MS) refusals.delete(other)
      if (refusals.has(sender)) return
      refusals.set(sender, now)
      log?.warn(UNLIMITED_ATTEMPT, { reason: 'no-invitation', sender })
    },
    unsaved(error: unknown) {
      log?.error('remote-control.devices.write', error)
    }
  }
}
