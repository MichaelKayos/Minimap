/**
 * Das Warten des Wächters auf sein Konto (mehrere-konten/04, 08), je Ordner: Vor jedem Start der Automatik fragt er, ob
 * genau dieses Konto geht, für mehrere Starts zugleich nur einmal. Hält es an, bleibt das Ticket unverbraucht; ein
 * ruhiger Wecker fragt wieder nach, dazu `recheck`, wenn sich etwas ändert. Ein anderes Konto nimmt er nie.
 */
import type { AutopilotConfig } from '../../shared/autopilot/config'
import { accountNeedOf, type AccountNeed } from '../../shared/autopilot/account-wait'
import type { UnattendedStartOutcome } from '../../shared/autopilot/unattended-start'
import type { AbsolutePath } from '../../shared/brands'
import type { Logger } from '../ports/logger'
import { thrownFailure } from './start-failures'

/** Was gegen einen Start im Konto dieses Ordners spricht; das Limit gehört nicht dazu. */
export type AccountNeedOfStart = (root: AbsolutePath, config: AutopilotConfig) => Promise<AccountNeed | undefined>

/** So oft fragt der Wecker nach: Jede Prüfung startet kurz die CLI. */
const CHECK_MS = 5 * 60_000

interface Wait {
  need?: AccountNeed | undefined
  cancel?: (() => void) | undefined
  pending?: Promise<AccountNeed | undefined> | undefined
}

interface Parts {
  /** Ohne Antwort `undefined`: Der Start selbst sagt dann, was fehlt. */
  ask(root: AbsolutePath): Promise<AccountNeed | undefined> | undefined
  /** Ob der Autopilot in diesem Ordner an ist; sonst wartet niemand. */
  active(root: AbsolutePath): boolean
  keyOf(root: string): string
  later(ms: number, run: () => void): () => void
  /** Der Grund kam, wechselte oder fiel weg. */
  changed(root: AbsolutePath): void
  log: Pick<Logger, 'error'>
}

export function accountWaits({ ask, active, keyOf, later, changed, log }: Parts) {
  const waits = new Map<string, Wait>()
  function waitOf(root: AbsolutePath): Wait {
    const wait = waits.get(keyOf(root)) ?? {}
    waits.set(keyOf(root), wait)
    return wait
  }
  function clear(root: AbsolutePath): void {
    waits.get(keyOf(root))?.cancel?.()
    waits.delete(keyOf(root))
  }

  function note(root: AbsolutePath, need: AccountNeed | undefined): void {
    if (!active(root)) return clear(root)
    const wait = waitOf(root)
    wait.cancel?.()
    wait.cancel = need && later(CHECK_MS, () => (active(root) ? void check(root) : clear(root)))
    if (need === wait.need) return
    wait.need = need
    changed(root)
  }
  function check(root: AbsolutePath): Promise<AccountNeed | undefined> {
    const wait = waitOf(root)
    async function askNow() {
      const need = await Promise.resolve(ask(root)).catch(() => undefined)
      wait.pending = undefined
      note(root, need)
      return need
    }
    return (wait.pending ??= askNow())
  }

  return {
    need: (root: AbsolutePath) => waits.get(keyOf(root))?.need,
    clear,
    /** Nur solange er wartet, und nach einer laufenden Prüfung: Sie kann den alten Stand gelesen haben. */
    async recheck(root: AbsolutePath): Promise<void> {
      await waits.get(keyOf(root))?.pending
      if (waits.get(keyOf(root))?.need) await check(root)
    },
    /**
     * Startet das Ticket, wenn das Konto geht; `held`: Es hielt den Start der Automatik an, es lief nichts. Ein Wurf
     * (darf nicht vorkommen) gilt als *Start gescheitert* mit der Meldung als Ausgabe.
     */
    async start(root: AbsolutePath, ticket: string, manual: boolean, run: () => Promise<UnattendedStartOutcome>) {
      const stop = manual ? undefined : await check(root)
      const result: UnattendedStartOutcome = stop
        ? { reason: 'start-failed', failure: stop }
        : await run().catch((thrown: unknown) => {
            const { error, failure } = thrownFailure(thrown)
            log.error(`Autopilot startet ${ticket}`, error)
            return failure
          })
      const need = accountNeedOf(result)
      if (need && !stop) note(root, need)
      return { result, held: !!need && !manual }
    }
  }
}
