/**
 * Eine Sandbox nach der Rückfrage löschen (sandbox-projekt/06, 08): der eine Weg für jede. Eine verwaiste geht sofort,
 * in ihr ist nichts offen. Bei jeder anderen zuerst nach Fremdem sehen, dann nach Ungespeichertem fragen, dann ihre Fenster schließen, zuletzt der Baustein aus
 * `delete.ts`. Verweigert er, gehen die Fenster wieder auf.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { DeletionRefusal, DeletionResult } from '../../shared/sandbox/deletion'
import type { SandboxRemoveReply, SandboxWorkReply } from '../../shared/sandbox/removal'
import type { WindowConnection } from '../ports/connection'
import type { Logger } from '../ports/logger'
import type { createSandboxDeletion } from './delete'
import type { createSandboxListing } from './listing'
import type { SandboxOrphans } from './orphans'
import type { SandboxWorkOf } from './work'
import type { Inside } from './workers'

interface RemovalParts {
  all: ReturnType<typeof createSandboxListing>
  workOf: SandboxWorkOf
  deletion: Pick<ReturnType<typeof createSandboxDeletion>, 'use'>
  orphans: Pick<SandboxOrphans, 'holdsLock' | 'claim' | 'discard' | 'find' | 'remove'>
  /** Was zu ihr gehört: sie selbst und jeder ihrer Worktrees. */
  insideOf(path: AbsolutePath): Promise<Inside>
  /** Ob darin ein direktes Terminal offen ist, dessen Session mit seinem Fenster endet. */
  hasDirectTerminals(inside: Inside): boolean
  windows: {
    /** Fragt in jedem Fenster darin nach Ungespeichertem. `false`: Eines soll bleiben. */
    mayClose(inside: Inside, transition: symbol, asking: WindowConnection): Promise<boolean>
    /** Zeigt die Startseite und schließt die Fenster darin. `closed: false`: Eines blieb offen. */
    close(
      inside: Inside,
      transition: symbol,
      asking: WindowConnection
    ): Promise<{ closed: boolean; reopen(): Promise<void> }>
  }
  /** Sie ist weg: „Rückgängig“ holt ihren Eintrag nicht zurück. */
  removed(inside: Inside): void
  /** Welche gerade gelöscht werden, hat sich geändert. */
  changed(paths: string[]): void
  log: Pick<Logger, 'error'>
  limits: { lookMs: number; checkMs: number; settleMs: number; pollMs: number }
}

export function createSandboxRemoval(parts: RemovalParts) {
  const { all, deletion, orphans, windows, limits } = parts
  /** Ein zweiter Aufruf für dieselbe Sandbox bekommt das Ergebnis des ersten. */
  const running = new Map<string, Promise<SandboxRemoveReply>>()
  const removing = new Set<string>()
  /** Gründe für das Fenster, das wieder aufging: Das fragende gibt es nicht mehr. */
  const refusals = new Map<string, DeletionRefusal>()

  const failed = (error: unknown): { reason: 'failed' } => {
    parts.log.error('sandbox.remove', error)
    return { reason: 'failed' }
  }

  function mark(path: string, on: boolean): void {
    if (on) removing.add(path)
    else removing.delete(path)
    parts.changed([...removing])
  }

  /** Der Grund, aus dem gar nichts beginnt. Ändert nichts. */
  async function refusedAtOnce(path: AbsolutePath): Promise<DeletionRefusal | undefined> {
    // Ohne die Sperre kann eine andere Instanz dort arbeiten, ohne dass es hier auffällt.
    if (!orphans.holdsLock()) return 'foreign-writer'
    await orphans.claim(path)
    if (!(await all()).some((one) => one.path === path)) return 'not-sandbox'
    const seen = await deletion.use(path, AbortSignal.timeout(limits.checkMs))
    if ('reason' in seen) return seen.reason
    return seen.use === 'foreign' ? 'foreign-writer' : undefined
  }

  /**
   * Ein direktes Terminal endet mit seinem Fenster. Bis sein Prozess weg ist, steht seine Session noch in der Liste und
   * sähe fremd aus.
   */
  async function settle(path: AbsolutePath, ending: AbortSignal): Promise<void> {
    const signal = AbortSignal.any([ending, AbortSignal.timeout(limits.settleMs)])
    while (!signal.aborted) {
      const seen = await deletion.use(path, signal)
      if ('reason' in seen || seen.use !== 'foreign') return
      await new Promise((resolve) => setTimeout(resolve, limits.pollMs))
    }
  }

  async function run(path: AbsolutePath, asking: WindowConnection): Promise<SandboxRemoveReply> {
    refusals.delete(path)
    const reason = await refusedAtOnce(path)
    if (reason) return { reason }
    const inside = await parts.insideOf(path)
    const terminalsEnd = parts.hasDirectTerminals(inside)
    const transition = Symbol()
    if (!(await windows.mayClose(inside, transition, asking))) return { cancelled: true }

    let reopen = async (): Promise<void> => {}
    mark(path, true)
    const result: DeletionResult = await orphans
      .discard(path, async (ending) => {
        const windowsThere = await windows.close(inside, transition, asking)
        reopen = windowsThere.reopen
        if (windowsThere.closed && terminalsEnd) await settle(path, ending)
        return windowsThere.closed
      })
      .catch(failed)
      .finally(() => mark(path, false))
    if (!('reason' in result)) {
      parts.removed(inside)
      return { deleted: true }
    }
    if (asking.isClosed()) refusals.set(path, result.reason)
    await reopen()
    return result
  }

  /** Eine verwaiste: Kein Fenster zeigt sie, und Eigenes läuft dort nicht. */
  async function runOrphan(path: AbsolutePath): Promise<SandboxRemoveReply> {
    mark(path, true)
    const result = await orphans.remove(path).finally(() => mark(path, false))
    return 'reason' in result ? result : { deleted: true }
  }

  return {
    /** Was dort läuft, für die Rückfrage. */
    async work(path: AbsolutePath): Promise<SandboxWorkReply> {
      if (!orphans.holdsLock()) return { reason: 'foreign-writer' }
      const work = await parts.workOf(path, AbortSignal.timeout(limits.lookMs))
      if (typeof work !== 'string') return work
      return { reason: work === 'foreign' ? 'foreign-writer' : 'unknown' }
    },

    /** Löscht sie samt Änderungen und beendet Eigenes darin; der Nutzer hat zugestimmt. Nie eine Ausnahme. */
    remove(path: AbsolutePath, asking: WindowConnection): Promise<SandboxRemoveReply> {
      const known = running.get(path)
      if (known) return known
      const result = (orphans.find(path) ? runOrphan(path) : run(path, asking))
        .catch(failed)
        .finally(() => running.delete(path))
      running.set(path, result)
      return result
    },

    /** Welche gerade gelöscht werden: Die Startseite kann erst dabei entstehen. */
    removing: (): string[] => [...removing],

    /** Warum das Löschen scheiterte, für das wieder geöffnete Fenster; nur einmal. */
    takeRefusal(path: string): DeletionRefusal | null {
      const reason = refusals.get(path) ?? null
      refusals.delete(path)
      return reason
    }
  }
}

export type SandboxRemoval = ReturnType<typeof createSandboxRemoval>
