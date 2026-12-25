/**
 * Aufräumen beim Start (ADR 0048, Entscheidung 11): Sandboxes aus einem früheren Lauf. Unveränderte gehen still, alle
 * anderen sind verwaist und warten auf „Behalten …“ oder „Löschen“. Was dieser Lauf anlegt oder öffnet, gehört nicht dazu;
 * ob eine andere Instanz läuft, sagt die Sperre.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { PathPlatform } from '../../shared/path-containment'
import type { DeletionResult } from '../../shared/sandbox/deletion'
import type { KeepRefusal, KeepResult } from '../../shared/sandbox/keeping'
import { sandboxName } from '../../shared/sandbox/name'
import type { OrphanedSandbox } from '../../shared/sandbox/orphan'
import type { WindowConnection } from '../ports/connection'
import type { InstanceLock } from '../ports/instance-lock'
import type { Logger } from '../ports/logger'
import type { SandboxChangesOf } from './changes'
import type { createSandboxDeletion } from './delete'
import { insideByPath } from './inside'
import type { createSandboxKeeping } from './keep'
import type { ListedSandbox } from './listing'
import type { Sandboxes } from './sandboxes'
import { untilAborted } from '../../shared/util/until-aborted'

interface OrphanParts {
  all: () => Promise<ListedSandbox[]>
  markerOf: Sandboxes['markerOf']
  changesOf: SandboxChangesOf
  deletion: ReturnType<typeof createSandboxDeletion>
  keeping: Pick<ReturnType<typeof createSandboxKeeping>, 'choosePlace' | 'move'>
  lock: Pick<InstanceLock, 'acquire'>
  platform: PathPlatform
  /** Die Liste der verwaisten oder „Zuletzt geöffnet“ hat sich geändert. */
  changed: () => void
  log: Pick<Logger, 'error'>
}

export function createSandboxOrphans(parts: OrphanParts) {
  const { all, markerOf, changesOf, deletion, keeping, lock, platform, changed, log } = parts
  /** Endet mit der App: Was noch läuft, hört an der nächsten sicheren Stelle auf. */
  const ending = new AbortController()
  let holdsLock = false
  const created = new Set<string>()
  /** Die geöffneten Ordner; einer davon kann in einer Sandbox oder einem ihrer Worktrees liegen. */
  const opened = new Set<string>()
  const orphans = new Map<string, ListedSandbox>()
  /** Woran gerade gelöscht oder verschoben wird. `yields`: stilles Löschen, das dem Öffnen weicht. */
  const working = new Map<string, { done: Promise<unknown>; yields?: AbortController }>()

  const isOpened = (sandbox: string) => [...opened].some((folder) => insideByPath(sandbox, platform)(folder))
  const isUsed = ({ path, marker }: ListedSandbox) => isOpened(path) || created.has(marker.id)

  const report = (): void => {
    if (!ending.signal.aborted) changed()
  }

  async function during<T>(path: string, work: Promise<T>, yields?: AbortController): Promise<T> {
    working.set(path, { done: work, ...(yields && { yields }) })
    try {
      return await work
    } finally {
      working.delete(path)
    }
  }

  /** Nimmt sie mit ihrer jetzigen Markierung in die Liste; ist sie keine Sandbox mehr oder benutzt, fehlt sie dort. */
  async function show(one: ListedSandbox): Promise<void> {
    const marker = await markerOf(one.path)
    if (marker && !isUsed(one)) orphans.set(one.path, { path: one.path, marker })
    else orphans.delete(one.path)
    report()
  }

  async function removeSilently(one: ListedSandbox): Promise<void> {
    if (isUsed(one) || ending.signal.aborted) return
    const yields = new AbortController()
    const signal = AbortSignal.any([ending.signal, yields.signal])
    const removeOrShow = async (): Promise<void> => {
      const result = await deletion.removeUnchanged(one.path, signal)
      if ('reason' in result) await show(one)
      else report()
    }
    // Das Zeigen gehört dazu: Gab das Löschen auf, weil die App endet, findet ihr eigener Schritt sie noch in der Liste.
    await during(one.path, removeOrShow(), yields)
  }

  async function tidy(): Promise<void> {
    holdsLock = lock.acquire()
    if (!holdsLock) return
    const found = await all()
    const unchanged: ListedSandbox[] = []
    // Erst alle ansehen: Geänderte stehen so sofort da, das Löschen wartet auf die Listen der Anbieter.
    for (const one of found) {
      if (isUsed(one)) continue
      const changes = await untilAborted(changesOf(one.path), ending.signal, { reason: 'unknown' as const })
      if (ending.signal.aborted) return
      if ('reason' in changes || changes.total > 0) await show(one)
      else unchanged.push(one)
    }
    for (const one of unchanged) await removeSilently(one)
    if (ending.signal.aborted) return
    const staging = (id: string) => !created.has(id)
    const { restored } = await deletion.finishRemainders({ signal: ending.signal, staging })
    for (const one of restored) await show(one)
  }

  /** Löscht sie samt Änderungen; der Nutzer hat zugestimmt. Eine verwaiste, die bleibt, steht danach wieder in der Liste. */
  async function removeAgreed(path: AbsolutePath, work: () => Promise<DeletionResult>): Promise<DeletionResult> {
    const orphan = orphans.get(path)
    // Erst eintragen, dann beginnen: Ein Öffnen oder das Ende der App dabei muss warten.
    const result = await during(path, Promise.resolve().then(work))
    if (!('reason' in result)) {
      orphans.delete(path)
      report()
    } else if (orphan) await show(orphan)
    return result
  }

  async function keep(
    path: string,
    page: WindowConnection
  ): Promise<KeepResult | { cancelled: true } | { reason: KeepRefusal }> {
    const one = orphans.get(path)
    if (!one) return { reason: 'not-sandbox' }
    const chosen = await keeping.choosePlace(one.path, page)
    if (!('place' in chosen)) return chosen
    // Während der Wahl kann sie jemand geöffnet oder gelöscht haben.
    if (!orphans.has(path)) return { reason: isOpened(path) ? 'running' : 'not-sandbox' }
    const result = await during(path, keeping.move(one.path, chosen.place, { signal: ending.signal }))
    if ('reason' in result) return result
    orphans.delete(path)
    report()
    return result
  }

  return {
    /**
     * Ob diese Instanz die Sperre seit dem Aufräumen hält. Sonst löscht auch das Beenden nichts: Eine andere kann dort
     * arbeiten, und eine erst jetzt freie Sperre sagt nicht, dass keine mehr läuft.
     */
    holdsLock: (): boolean => holdsLock,

    /** Diese Kennung legt dieser Lauf an. */
    creating: (id: string): void => void created.add(id),

    /**
     * Vor jedem Öffnen eines Ordners: Die Sandbox, zu der er gehört, ist ab jetzt eine dieses Laufs, auch wenn er nur
     * in ihr oder einem ihrer Worktrees liegt. Ein stilles Löschen gibt auf; war es schon zu weit oder löscht oder
     * verschiebt der Nutzer sie, wartet das Öffnen, bis feststeht, ob es sie noch gibt.
     */
    async claim(folder: AbsolutePath): Promise<void> {
      opened.add(folder)
      const mine = [...orphans.keys()].filter((path) => insideByPath(path, platform)(folder))
      for (const path of mine) orphans.delete(path)
      if (mine.length > 0) report()
      const begun = [...working].filter(([path]) => insideByPath(path, platform)(folder)).map(([, work]) => work)
      for (const { yields } of begun) yields?.abort()
      await Promise.allSettled(begun.map(({ done }) => done))
    },

    /**
     * Löscht eine, die dieser Lauf benutzt, nach der Zustimmung (sandbox-projekt/08). `close` schließt vorher ihre
     * Fenster; `false`: Eines blieb. Jedes Öffnen wartet so lange, und das Beenden der App auch.
     */
    discard: (path: AbsolutePath, close: (ending: AbortSignal) => Promise<boolean>): Promise<DeletionResult> =>
      removeAgreed(path, async () =>
        (await close(ending.signal)) ? deletion.remove(path, ending.signal) : { reason: 'running' }
      ),

    /** Startet das Aufräumen, ohne zu warten. Das Ergebnis beendet es mit der App. */
    start() {
      void tidy().catch((error: unknown) => log.error('sandbox.tidy', error))
      return {
        name: 'sandbox.tidy',
        /**
         * Wartet nur auf begonnenes Löschen und Verschieben. Nachsehen hört einfach auf, und einen angefangenen Rest
         * bringt der nächste Start zu Ende.
         */
        shutdown(): Promise<void> | void {
          ending.abort()
          const begun = [...working.values()].map(({ done }) => done)
          if (begun.length > 0) return Promise.allSettled(begun).then(() => {})
        },
        dispose: () => ending.abort()
      }
    },

    /** Die verwaisten, neueste zuerst, mit dem Namen in der Sprache der App. */
    list: (): OrphanedSandbox[] =>
      [...orphans.values()]
        .map(({ path, marker: { createdAt, notDeleted } }) => ({
          path,
          name: sandboxName(createdAt),
          createdAt,
          ...(notDeleted && { notDeleted: notDeleted.reason })
        }))
        .sort((a, b) => b.createdAt - a.createdAt),
    /** Der eigene Pfad einer verwaisten: Nur was das Aufräumen selbst gefunden hat, gilt. */
    find: (path: string): AbsolutePath | undefined => orphans.get(path)?.path,

    /** Die Pfade der verwaisten, in denen jemand arbeitet, den Minimap nicht beenden darf. */
    async withForeignWriter(): Promise<string[]> {
      const seen = await Promise.all(
        [...orphans.values()].map(async ({ path }) => ({ path, look: await deletion.use(path, ending.signal) }))
      )
      return seen.filter(({ look }) => 'use' in look && look.use === 'foreign').map(({ path }) => path)
    },
    keep,
    /** Löscht eine verwaiste. Eine inzwischen geöffnete ist keine mehr: Für sie galt die Zustimmung nicht. */
    async remove(path: string): Promise<DeletionResult> {
      const one = orphans.get(path)
      return one ? removeAgreed(one.path, () => deletion.remove(one.path, ending.signal)) : { reason: 'not-sandbox' }
    }
  }
}

export type SandboxOrphans = ReturnType<typeof createSandboxOrphans>
