import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { TrackedActivity } from '../../shared/sessions/listed-activity'
import type { AttachId, ListedAgent, Backgrounded } from '../ports/claude-cli'
import type { Disposable } from '../ports/disposable'
import type { PathPlatform } from '../../shared/path-containment'
import { liveWriter, confirmedEnd, uncertainLaunch } from '../../shared/sessions/background-writer'
import { failureOf, type Failure } from '../../shared/failure'
import type { SessionResult } from '../ports/agent-provider'

interface PendingWriter {
  attachId: AttachId | undefined
  cwd: AbsolutePath
  lease: Disposable
}

export interface ManualWriter {
  reserveManual?: (cwd: AbsolutePath) => Promise<Disposable | undefined>
  holdBackground?: (pending: PendingWriter) => () => void
}

/** Ist der Auftrag vielleicht angekommen, darf auch eine fehlende kurze ID den Ordner nicht freigeben. */
export async function launchAttempt<T extends Backgrounded>(
  run: () => Promise<SessionResult<T>>,
  accepted?: ReturnType<typeof backgroundWriter>['accepted']
): Promise<(T & { removed: (() => void) | undefined }) | { failure: Failure }> {
  let reply: SessionResult<T>
  try {
    reply = await run()
  } catch (error) {
    reply = { ok: false, failure: failureOf(error) }
  }
  if (!reply.ok) {
    if (uncertainLaunch(reply.failure)) accepted?.(undefined)
    return reply
  }
  return { ...reply.value, removed: accepted?.(reply.value.attachId) }
}

/** Die kurze ID ist bereits ein Startbeleg, auch wenn die Abfrage der vollen ID später scheitert. */
export function backgroundWriter(parts: ManualWriter, cwd: AbsolutePath, lease?: Disposable) {
  return {
    accepted(id: AttachId | undefined) {
      if (!lease || !parts.holdBackground) return
      const removed = parts.holdBackground({ attachId: id, cwd, lease })
      lease = undefined
      return removed
    },
    dispose() {
      lease?.dispose()
      lease = undefined
    }
  }
}

/** Nur Abfragen nach der Übernahme dürfen freigeben. Keine Freigabe durch bloßen Zeitablauf. */
export function pendingBackground(platform: PathPlatform) {
  const pending = new Set<PendingWriter>()
  function release(writer: PendingWriter) {
    if (pending.delete(writer)) writer.lease.dispose()
  }
  function begin(attachId?: string) {
    const before = [...pending].filter((writer) => !attachId || writer.attachId === attachId)
    return async (live: Map<SessionId, TrackedActivity>, stopped: () => Promise<ListedAgent[]>) => {
      if (!before.length) return
      const missing: PendingWriter[] = []
      const current = [...live.values()]
      for (const writer of before) {
        if (!writer.attachId) continue
        const state = liveWriter({ ...writer, attachId: writer.attachId }, current, platform)
        if (state === 'visible') release(writer)
        if (state === 'missing') missing.push(writer)
      }
      if (!missing.length) return
      const all = await stopped().catch(() => [])
      for (const writer of missing) {
        if (writer.attachId && confirmedEnd({ ...writer, attachId: writer.attachId }, all, platform)) release(writer)
      }
    }
  }
  function discovery(id: string) {
    return [...pending].some((writer) => writer.attachId === id) ? begin(id) : undefined
  }
  function hold(writer: PendingWriter) {
    pending.add(writer)
    return () => release(writer)
  }
  return { hold, begin, discovery }
}

/** Der äußere Schritt hält weiter bis zu seinem Ende. Mit dem CLI-Start kommt ein zweiter
 * Halter hinzu, der erst bei bestätigter Übernahme oder endgültiger Ablehnung freigibt. */
export function lendWriter(lease: Disposable) {
  let outer = true
  let inner = false
  return {
    async take() {
      if (inner || !outer) return undefined
      inner = true
      return {
        dispose() {
          if (!inner) return
          inner = false
          if (!outer) lease.dispose()
        }
      }
    },
    dispose() {
      if (!outer) return
      outer = false
      if (!inner) lease.dispose()
    }
  }
}
