/**
 * Was gilt, wenn `claude agents` nur für einen Teil der Konten antwortet (mehrere-konten/03): Über die Sessions der
 * übrigen ist dann nichts Neues bekannt. Sie gelten nicht als beendet, sonst setzte Minimap eine laufende ein zweites
 * Mal fort. Ihr letzter Stand bleibt einige Abfragen stehen, danach ist ihr Status unbekannt; wer eine frische Auskunft
 * braucht, bekommt einen Fehler.
 */
import type { SessionId } from '../../shared/brands'
import { Failed } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { TrackedActivity } from '../../shared/sessions/listed-activity'
import type { ClaudeCli } from '../ports/claude-cli'

type Snapshot = Map<SessionId, TrackedActivity>

/** Nach so vielen Abfragen ohne Antwort ist der alte Stand eines Kontos zu alt, um ihn zu zeigen. */
const MAX_FAILURES = 5

export function accountGaps(cli: Pick<ClaudeCli, 'accountOf'>) {
  /** Je Stand die Konten, die darin fehlen. */
  const missing = new WeakMap<Snapshot, ReadonlySet<string>>()
  /** Je Konto die Abfragen am Stück, die ohne es blieben. */
  const failures = new Map<string, number>()

  /** Ob die Session einem der Konten gehört, die nicht antworteten. */
  function unknown(sessionId: SessionId, unread: ReadonlySet<string> | undefined): boolean {
    if (!unread?.size) return false
    const account = cli.accountOf?.(sessionId)
    return account !== undefined && unread.has(account)
  }
  return {
    /** Ergänzt `found` um den letzten Stand der nicht gelesenen Konten. */
    keep(found: Snapshot, unread: ReadonlySet<string>, before: Snapshot | undefined): Snapshot {
      for (const account of failures.keys()) if (!unread.has(account)) failures.delete(account)
      if (!unread.size) return found
      missing.set(found, unread)
      for (const account of unread) failures.set(account, (failures.get(account) ?? 0) + 1)
      for (const [id, tracked] of before ?? []) {
        const account = cli.accountOf?.(id)
        if (found.has(id) || !account || !unread.has(account)) continue
        // Die Zeit für *frei* beginnt neu, wie nach einer gescheiterten Abfrage.
        const { idleSince: _idleSince, ...rest } = tracked
        if ((failures.get(account) ?? 0) < MAX_FAILURES) found.set(id, rest)
      }
      return found
    },
    /** Die Konten, die in diesem Stand fehlen. */
    of: (snapshot: Snapshot) => missing.get(snapshot),
    unknown,
    /** Vor allem, was nur bei genau diesem Stand sicher ist. */
    refuse(sessionId: SessionId, unread: ReadonlySet<string> | undefined): void {
      if (unknown(sessionId, unread))
        throw new Failed({ kind: 'cli-failed', message: messages().failures.common.accountUnread })
    }
  }
}
