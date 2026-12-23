/**
 * Was Minimap über einen Worktree weiß, Git aber nicht (worktree-management/08,
 * Spec „Besitzer“): je Ordner der Umgebung in `userData/worktrees.json`, ein
 * Schlüssel je Umgebung, darin je Worktree der Besitzer (gemerkt beim Anlegen,
 * worktree-management/04; er gilt vor dem Branch-Namen), die Basis, auf
 * welchem Branch er schon einmal Commits voraus hatte, wann Minimap ihn
 * zuerst sah, sein Port-Block (worktree-management/07) und ob seine
 * Vorbereitung nicht bis zum Ende lief (`prepared: false`,
 * worktree-management/19, für „nicht vorbereitet“ in Ticket 20). Ungültige Teile
 * fallen weg, nie die Datei. Pfade gelten
 * als Schlüssel in einer Schreibweise (`folderKey` in shared/path-containment.ts): unter Windows ohne Groß und
 * klein und mit `/`, wie Git sie nennt.
 */
import { freePortBase } from '../../shared/git/worktree-agent'
import type { WorktreeOwner } from '../../shared/git/worktrees'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { WorktreeProfile, Remembered } from '../ports/worktree-profile'
import type { Logger } from '../ports/logger'

/** Was zu einem Worktree und seinem Branch gilt. */
interface Recalled {
  owner?: WorktreeOwner | undefined
  automaticBranch?: string | undefined
  base?: string | undefined
  /** Hatte genau dieser Branch hier schon einmal Commits voraus? Ein neuer Branch im Ordner beginnt ohne. */
  hadCommits: boolean
}

/** Ein Pfad als Schlüssel: unter Windows `\` als `/` und ohne Groß und klein. */

/** Das Gedächtnis, einmal im Zusammenbau angelegt. Es liest die Datei erst, wenn jemand fragt. */
export function createWorktreeMemory(profile: WorktreeProfile, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  let current: Record<string, Record<string, Remembered>> | undefined
  const key = (path: string): string => folderKey(path, platform)

  function all(): Record<string, Record<string, Remembered>> {
    if (!current) {
      const loaded = profile.load()
      if (!loaded) log.error('worktrees.read', 'io')
      current = Object.fromEntries(
        Object.entries(loaded ?? {}).map(([root, entries]) => [
          key(root),
          Object.fromEntries(Object.entries(entries).map(([path, value]) => [key(path), value]))
        ])
      )
    }
    return current
  }

  function write(environmentPath: string, environment: Record<string, Remembered>): void {
    const root = key(environmentPath)
    all()[root] = environment
    if (!profile.save(root, environment)) log.error('worktrees.write', 'io')
  }

  /** Was zu diesem Worktree der Umgebung und seinem Branch gemerkt ist. */
  function recall(environmentPath: string, worktreePath: string, branch: string | null): Recalled {
    const { owner, base, commitsOn, automaticBranch } = all()[key(environmentPath)]?.[key(worktreePath)] ?? {}
    return {
      owner,
      base,
      ...(automaticBranch && { automaticBranch }),
      hadCommits: branch !== null && commitsOn === branch
    }
  }

  /** Merkt, dass der Branch im Worktree Commits voraus hatte; geschrieben wird nur, was neu ist. */
  function rememberCommits(environmentPath: string, worktreePath: string, branch: string): void {
    if (recall(environmentPath, worktreePath, branch).hadCommits) return
    const environment = { ...all()[key(environmentPath)] }
    environment[key(worktreePath)] = { ...environment[key(worktreePath)], commitsOn: branch }
    write(environmentPath, environment)
  }

  /**
   * Merkt Besitzer und Basis eines neuen Worktrees (worktree-management/04),
   * noch nicht vorbereitet (`prepared: false`, bis `markPrepared`); was er
   * schon über Commits wusste, gilt für einen neuen Worktree nicht mehr, wann
   * Minimap ihn zuerst sah, schon.
   */
  function remember(
    environmentPath: string,
    worktreePath: string,
    known: { owner: WorktreeOwner; base: string; automaticBranch?: string }
  ): void {
    const environment = { ...all()[key(environmentPath)] }
    const seen = environment[key(worktreePath)]?.seen
    environment[key(worktreePath)] = {
      owner: known.owner,
      ...(known.automaticBranch && { automaticBranch: known.automaticBranch }),
      base: known.base,
      ...(seen === undefined ? {} : { seen }),
      prepared: false
    }
    write(environmentPath, environment)
  }

  /**
   * Wann Minimap die Worktrees zuerst sah, in ihrer Reihenfolge; wer neu ist,
   * gilt ab `now`. Geschrieben wird nur, wenn einer neu ist.
   */
  function seenSince(environmentPath: string, worktreePaths: readonly string[], now: number): number[] {
    const stored = all()[key(environmentPath)] ?? {}
    const fresh = worktreePaths.filter((path) => stored[key(path)]?.seen === undefined)
    if (fresh.length > 0) {
      const environment = { ...stored }
      for (const path of fresh) environment[key(path)] = { ...environment[key(path)], seen: now }
      write(environmentPath, environment)
    }
    const known = all()[key(environmentPath)] ?? {}
    return worktreePaths.map((path) => known[key(path)]?.seen ?? now)
  }

  /**
   * Vergisst die Worktrees, die Git nicht mehr nennt, außer entfernten
   * (`markRemoved`); geschrieben wird nur, wenn einer wegfiel.
   */
  function keepOnly(environmentPath: string, worktreePaths: readonly string[]): void {
    const stored = all()[key(environmentPath)]
    if (!stored) return
    const listed = new Set(worktreePaths.map(key))
    const kept = Object.entries(stored).filter(([path, known]) => listed.has(path) || known.removed)
    if (kept.length < Object.keys(stored).length) write(environmentPath, Object.fromEntries(kept))
  }

  /**
   * Der Port-Block des Worktrees (worktree-management/07): der gemerkte, sonst
   * der niedrigste, den kein Worktree irgendeiner Umgebung hat, und ab jetzt
   * gemerkt. Lesen, wählen und merken geschehen ohne `await` dazwischen: Zwei
   * Starts bekommen nie denselben. `undefined`: Alle sind vergeben.
   */
  function portBaseOf(environmentPath: string, worktreePath: string): number | undefined {
    const known = all()[key(environmentPath)]?.[key(worktreePath)]?.portBase
    if (known !== undefined) return known
    const taken = Object.values(all()).flatMap((environment) =>
      Object.values(environment).flatMap(({ portBase }) => (portBase === undefined ? [] : [portBase]))
    )
    const portBase = freePortBase(taken)
    if (portBase === undefined) return undefined
    const environment = { ...all()[key(environmentPath)] }
    environment[key(worktreePath)] = { ...environment[key(worktreePath)], portBase }
    write(environmentPath, environment)
    return portBase
  }

  /** Hat Minimap den Worktree angelegt (und mit `--lock` gesperrt)? Nur dann löst sie seine Sperre (Q30). */
  function isOwn(environmentPath: string, worktreePath: string): boolean {
    return all()[key(environmentPath)]?.[key(worktreePath)]?.owner !== undefined
  }

  /**
   * Merkt Worktrees als entfernt (worktree-management/11); nur das bleibt von
   * ihnen. Ein neuer Worktree am selben Ort (`remember`) beginnt ohne.
   */
  function markRemoved(environmentPath: string, worktreePaths: readonly string[]): void {
    if (worktreePaths.length === 0) return
    const environment = { ...all()[key(environmentPath)] }
    for (const path of worktreePaths) environment[key(path)] = { removed: true }
    write(environmentPath, environment)
  }

  /**
   * Merkt, ob die Vorbereitung des Worktrees bis zum Ende lief
   * (worktree-management/19): `false` als `prepared: false`, `true` vergisst
   * es. Geschrieben wird nur, was sich ändert.
   */
  function markPrepared(environmentPath: string, worktreePath: string, prepared: boolean): void {
    if (isPrepared(environmentPath, worktreePath) === prepared) return
    const environment = { ...all()[key(environmentPath)] }
    const { prepared: _before, ...known } = environment[key(worktreePath)] ?? {}
    environment[key(worktreePath)] = prepared ? known : { ...known, prepared: false }
    write(environmentPath, environment)
  }

  /** Lief die Vorbereitung bis zum Ende, oder gab es keine? Nur `prepared: false` sagt nein (Ticket 20). */
  function isPrepared(environmentPath: string, worktreePath: string): boolean {
    return all()[key(environmentPath)]?.[key(worktreePath)]?.prepared !== false
  }

  /** Die entfernten Worktrees der Umgebung, als Schlüssel (unter Windows klein und mit `/`). */
  function removedOf(environmentPath: string): string[] {
    return Object.entries(all()[key(environmentPath)] ?? {}).flatMap(([path, known]) => (known.removed ? [path] : []))
  }

  return {
    recall,
    remember,
    rememberCommits,
    seenSince,
    keepOnly,
    portBaseOf,
    isOwn,
    markRemoved,
    removedOf,
    markPrepared,
    isPrepared
  }
}

/** Das Gedächtnis, wie `createWorktreeMemory` es anlegt. */
export type WorktreeMemory = ReturnType<typeof createWorktreeMemory>
