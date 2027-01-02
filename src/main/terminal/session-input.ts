/**
 * Die Eingabe einer Session (aus `terminals.ts` gelöst): das Terminal für die automatisierte Eingabe und ob der
 * Nutzer selbst darin tippt (`typed-input.ts`).
 */
import type { SessionId, TerminalId } from '../../shared/brands'
import { showsEmptyInput } from '../../shared/rename/prompt-screen'
import type { AccessEffect, AccessEvent } from '../../shared/sessions/session-access'
import type { LifecycleEvent } from '../../shared/terminal/terminal-lifecycle'
import type { RenameTerminal } from '../rename'
import type { createScreenRequests } from './screen-requests'
import type { WindowConnection } from '../ports/connection'
import { createTypedInput } from './typed-input'

/** Zuordnung der Eingabe zum aktuell angezeigten Terminal. */
export interface TerminalAttachment {
  /** Die Kennung, unter der das Fenster das Terminal anspricht (terminal/77), aus der Nummer der PTY. */
  terminalId: TerminalId
  /** Das Fenster, das dieses Terminal zeigt. Verglichen wird seine `id`. */
  owner: WindowConnection
  /** Die Verbindung des Renderers, der dieses Attach oder diese Shell geöffnet hat. */
  connection?: string | undefined
}

interface Parts {
  attachedRuntime(sessionId: SessionId): TerminalAttachment | undefined
  screens: Pick<ReturnType<typeof createScreenRequests>, 'ask'>
  dispatchTerminal(event: LifecycleEvent): readonly AccessEffect[]
}

export function createSessionInput(
  { attachedRuntime, screens, dispatchTerminal }: Parts,
  userWritten?: (id: SessionId) => void
) {
  const typed = createTypedInput()

  /**
   * Das `attach` der Session für die automatisierte Eingabe. Lesen und Tippen gelten nur diesem:
   * Ist es durch ein anderes ersetzt, geschieht nichts mehr.
   */
  function terminalForInput(
    sessionId: SessionId,
    source?: 'device'
  ): (RenameTerminal & { identity?: string }) | undefined {
    const attachment = attachedRuntime(sessionId)
    if (!attachment) return undefined
    const isCurrent = (): boolean => attachedRuntime(sessionId) === attachment
    return {
      identity: attachment.terminalId,
      screen: async () => (isCurrent() ? screens.ask(attachment.owner, sessionId, attachment.connection) : undefined),
      // Derselbe Weg wie `write` (terminal/76): Ein gehaltenes Terminal (`away`) nimmt nichts an.
      write(data) {
        if (!isCurrent()) return false
        const event = { type: 'write', sessionId, owner: attachment.owner.id, data, automated: true } as const
        const written = dispatchTerminal(event).some((effect) => effect.kind === 'write')
        if (written && data && source === 'device') userWritten?.(sessionId)
        return written
      }
    }
  }

  return {
    /** Was der Nutzer selbst eingab und ankam; mit dem Ende der Session ist auch ihr Entwurf fort. */
    note(event: AccessEvent, effects: readonly AccessEffect[]): void {
      if (event.type === 'stop-done' && event.stopped) typed.forget(event.sessionId)
      if (event.type !== 'terminal' || event.event.type !== 'write' || event.event.automated) return
      if (effects.some(({ kind }) => kind === 'write')) {
        if (typed.note(event.event.sessionId, event.event.data)) userWritten?.(event.event.sessionId)
      }
    },
    access: {
      terminalForInput,
      /** Tippt der Nutzer gerade in die Session, oder steht dort ein noch nicht gesendeter Entwurf? */
      isTyping: (sessionId: SessionId): boolean =>
        typed.isTyping(sessionId, async () => {
          const screen = await terminalForInput(sessionId)?.screen()
          return !!screen && showsEmptyInput(screen)
        })
    }
  }
}
