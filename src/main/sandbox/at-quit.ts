/**
 * Die Sandboxes beim Beenden der App (ADR 0048, sandbox-projekt/09): nachsehen, welche in die Rückfrage gehören, die
 * Antwort merken, behaltene vor den Schritten des Beendens verschieben und den Rest in seinem Schritt löschen. Was der
 * Nutzer in der Rückfrage nicht gesehen und mit „Löschen“ beantwortet hat, geht nur unverändert und ohne Arbeit darin.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { PathPlatform } from '../../shared/path-containment'
import type { KeepRefusal } from '../../shared/sandbox/keeping'
import { sandboxName } from '../../shared/sandbox/name'
import type { QuitSandbox, QuitSandboxAnswer } from '../../shared/sandbox/quitting'
import type { WindowConnection } from '../ports/connection'
import type { SandboxChangesOf } from './changes'
import type { createSandboxDeletion } from './delete'
import { insideByPath } from './inside'
import type { createSandboxKeeping } from './keep'
import type { createSandboxListing } from './listing'
import { untilAborted } from '../../shared/util/until-aborted'
import type { SandboxWorkOf } from './work'
import type { Inside } from './workers'

interface AtQuitParts {
  all: ReturnType<typeof createSandboxListing>
  changesOf: SandboxChangesOf
  workOf: SandboxWorkOf
  /** `noteForeignWriter` vermerkt an einer, dass Fremdes ihr Löschen aufhielt. */
  deletion: Pick<ReturnType<typeof createSandboxDeletion>, 'remove' | 'removeUnchanged' | 'noteForeignWriter'>
  /** Schließt freie Chats darin; sie hielten ein Löschen ohne Rückfrage sonst auf. */
  closeIdle(path: AbsolutePath): Promise<void>
  keeping: Pick<ReturnType<typeof createSandboxKeeping>, 'choosePlace' | 'move'>
  /** Was zu ihr gehört, auch ein Worktree, der anderswo liegt. */
  insideOf(path: AbsolutePath): Promise<Inside>
  platform: PathPlatform
  /** Ohne Warten: ob diese Instanz Sandboxes löschen darf und es welche geben kann. Sonst hält nichts das Beenden an. */
  present(): boolean
  /** Verwaist aus einem früheren Lauf und in diesem nicht geöffnet: Sie wartet auf der Startseite, nicht in der Rückfrage. */
  isOrphan(path: AbsolutePath): boolean
  /** Die App startet gleich neu (Erweiterungen); für den Nutzer ist das kein Beenden. */
  restarting(): boolean
  /** Schließt die Fenster darin, ohne noch einmal zu fragen. `false`: Eines blieb offen. */
  closeWindows(inside: Inside, transition: symbol): Promise<boolean>
  refused(name: string, reason: KeepRefusal): Promise<void>
  /** Die Namen derer, die noch umziehen; leer: keine mehr. */
  showMoving(names: string[]): void
  /** Sie ist umgezogen: Die Liste „Zuletzt geöffnet“ ist neu, und verwaist ist sie nicht mehr. */
  moved(path: AbsolutePath): void
  limits: { lookMs: number; removeMs: number }
}

interface Entry {
  path: AbsolutePath
  inside: Inside
  row: QuitSandbox
}

export function createSandboxesAtQuit(parts: AtQuitParts) {
  const { all, platform, keeping, limits } = parts
  /** Die Zeilen der letzten Rückfrage. */
  let asked: Entry[] = []
  /** Die Liste kam nicht rechtzeitig: Was darin geschah, weiß niemand; ohne Zusage geht dann nichts. */
  let unlisted = false
  let kept: { entry: Entry; place: AbsolutePath }[] = []
  /** Mit „Löschen“ beantwortet; gilt erst, wenn das Beenden beschlossen ist (`confirm`). */
  let answered: AbsolutePath[] = []
  let agreed: ReadonlySet<AbsolutePath> = new Set()
  const ending = new AbortController()
  /** „Abbrechen“ während des Verschiebens; für jedes Verschieben eine neue. */
  let stopping = new AbortController()
  let moving: Promise<unknown> = Promise.resolve()

  function withdraw(): void {
    asked = []
    unlisted = false
    kept = []
    answered = []
    agreed = new Set()
  }

  async function entryOf(
    { path, marker }: Awaited<ReturnType<typeof all>>[number],
    signal: AbortSignal
  ): Promise<Entry | undefined> {
    const [changes, work, inside] = await Promise.all([
      untilAborted(parts.changesOf(path), signal, { reason: 'unknown' as const }),
      parts.workOf(path, signal),
      untilAborted(parts.insideOf(path), signal, insideByPath(path, platform))
    ])
    const known = 'reason' in changes ? undefined : changes
    const running = typeof work === 'string' ? { sessions: 0, terminals: 0 } : work
    if (known?.total === 0 && typeof work !== 'string' && !running.sessions && !running.terminals) return undefined
    const row = {
      id: marker.id,
      name: sandboxName(marker.createdAt),
      changes: known ? known.total - known.worktrees : null,
      worktrees: known?.worktrees ?? 0,
      ...running,
      stays: work === 'foreign'
    }
    return { path, inside, row }
  }

  /** Ob es beim Beenden um Sandboxes gehen kann; ohne Warten. */
  const isActive = (): boolean => parts.present() && !parts.restarting()

  async function look() {
    withdraw()
    if (!isActive()) return rowsFor
    const signal = AbortSignal.timeout(limits.lookMs)
    const listed = await untilAborted(all(), signal, undefined)
    unlisted = listed === undefined
    asked = (
      await Promise.all((listed ?? []).filter(({ path }) => !parts.isOrphan(path)).map((one) => entryOf(one, signal)))
    ).filter((entry) => entry !== undefined)
    return rowsFor
  }

  /** Die Zeilen, und die Sessions, über die keine entscheidet. Eine Session in einer Zeile zählt dort mit. */
  function rowsFor<T extends { cwd: string }>(running: readonly T[]): { rows: QuitSandbox[]; outside: T[] } {
    let outside = [...running]
    asked = asked.map((entry) => {
      if (entry.row.stays) return entry
      const here = outside.filter(({ cwd }) => entry.inside(cwd)).length
      outside = outside.filter(({ cwd }) => !entry.inside(cwd))
      return { ...entry, row: { ...entry.row, sessions: Math.max(entry.row.sessions, here) } }
    })
    return { rows: asked.map(({ row }) => row), outside }
  }

  async function choosePlaces(
    answers: readonly QuitSandboxAnswer[] | undefined,
    page: WindowConnection | null
  ): Promise<boolean> {
    answered = []
    kept = []
    for (const entry of asked) {
      const given = answers?.filter(({ id }) => id === entry.row.id) ?? []
      // Nur eine eindeutige Antwort auf eine gestellte Frage zählt.
      if (entry.row.stays || given.length !== 1) continue
      if (given[0]?.choice === 'remove') {
        answered.push(entry.path)
        continue
      }
      const chosen = await keeping.choosePlace(entry.path, page)
      if ('place' in chosen) kept.push({ entry, place: chosen.place })
      else {
        if ('reason' in chosen && chosen.reason !== 'aborted') await parts.refused(entry.row.name, chosen.reason)
        return false
      }
    }
    return true
  }

  /** Nacheinander: Kopieren auf ein anderes Laufwerk wird nebeneinander nicht schneller. */
  async function moveAll(): Promise<{ name: string; reason: KeepRefusal } | 'aborted' | undefined> {
    const signal = AbortSignal.any([ending.signal, stopping.signal])
    try {
      for (const [index, { entry, place }] of kept.entries()) {
        if (signal.aborted) break
        parts.showMoving(kept.slice(index).map((one) => one.entry.row.name))
        const result = await keeping.move(entry.path, place, { signal, endOwn: true })
        if ('reason' in result) return { name: entry.row.name, reason: result.reason }
        parts.moved(entry.path)
      }
      // Auch wenn das letzte beim Abbruch schon fertig wurde: Die App endet dann nicht.
      return signal.aborted ? 'aborted' : undefined
    } finally {
      parts.showMoving([])
    }
  }

  async function moveKept(transition: symbol): Promise<boolean> {
    const [first] = kept
    if (!first) return true
    stopping = new AbortController()
    const closed = await parts.closeWindows((folder) => kept.some(({ entry }) => entry.inside(folder)), transition)
    if (ending.signal.aborted) return false
    const work = closed ? moveAll() : Promise.resolve({ name: first.entry.row.name, reason: 'running' as const })
    moving = work
    const problem = await work
    if (typeof problem === 'object' && problem.reason !== 'aborted') await parts.refused(problem.name, problem.reason)
    return !problem
  }

  async function removeAll(signal: AbortSignal): Promise<void> {
    // Bricht das Ende der Sitzung ein Verschieben ab, räumt es erst seine Kopie weg.
    await untilAborted(moving, signal, undefined)
    const listed = await untilAborted(all(), signal, [])
    // Was in der Rückfrage stand, geht nur mit Zusage: Eine Shell darin hat bis hier geendet und fiele nicht mehr auf.
    const untouched = new Set(asked.map((entry) => entry.path))
    const held = asked.filter(({ row }) => row.stays).map(({ path }) => parts.deletion.noteForeignWriter(path))
    await Promise.all([
      ...held,
      ...listed.map(async ({ path }) => {
        if (agreed.has(path)) return void (await parts.deletion.remove(path, signal))
        if (unlisted || untouched.has(path)) return
        await untilAborted(parts.closeIdle(path), signal, undefined)
        await parts.deletion.removeUnchanged(path, signal)
      })
    ])
  }

  return {
    /** Ob beim Beenden wegen einer Sandbox zu fragen sein kann; ohne Warten. */
    mayAsk: isActive,
    look,
    choosePlaces,
    moveKept,
    /**
     * „Abbrechen“ beim Verschieben: Es hört an der nächsten sicheren Stelle auf, und `moveKept` ergibt `false`. Schon
     * verschobene bleiben am neuen Ort; von der angehaltenen liegt alles noch am alten.
     */
    stopMoving: (): void => stopping.abort(),
    /** Das Beenden ist beschlossen: Ab jetzt gilt, was der Nutzer beantwortet hat. */
    confirm(): void {
      if (!ending.signal.aborted) agreed = new Set(answered)
    },
    /** Das Beenden ist abgebrochen oder beginnt neu: Keine Antwort gilt mehr. */
    withdraw,
    /** Die Sitzung von Windows endet: Ein Verschieben bricht ab, und keine Antwort gilt mehr nachträglich. */
    sessionEnds: (): void => ending.abort(),
    name: 'sandboxes.delete',
    /** Der Schritt des Beendens, nach dem Leeren der Terminals. Ein Versprechen nur, wenn es Sandboxes geben kann. */
    shutdown(): Promise<void> | undefined {
      if (!isActive()) return undefined
      return removeAll(AbortSignal.timeout(limits.removeMs))
    }
  }
}

export type SandboxesAtQuit = ReturnType<typeof createSandboxesAtQuit>
