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
import * as v from 'valibot'
import { worktreeOwner } from '../../shared/contract/git'
import { freePortBase, isPortBase } from '../../shared/git/worktree-agent'
import type { WorktreeOwner } from '../../shared/git/worktrees'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import { asObject } from '../../shared/util/as-object'
import { orUndefined } from '../../shared/util/lenient'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'

const remembered = v.object({
  owner: orUndefined(worktreeOwner),
  base: orUndefined(v.string()),
  commitsOn: orUndefined(v.string()),
  seen: orUndefined(v.pipe(v.number(), v.minValue(0))),
  portBase: orUndefined(v.pipe(v.number(), v.check(isPortBase))),
  removed: orUndefined(v.literal(true)),
  prepared: orUndefined(v.literal(false))
})

/** Was zu einem Worktree gemerkt ist; jede Angabe kann fehlen. */
interface Remembered {
  owner?: WorktreeOwner | undefined
  /** Wovon der Branch abzweigte; ohne Angabe gilt der Branch des Hauptordners. */
  base?: string | undefined
  /** Der Branch, der in diesem Worktree schon einmal Commits voraus hatte. */
  commitsOn?: string | undefined
  /** Wann Minimap ihn zuerst sah (ms seit 1970): Der Reiter „Worktrees“ ordnet danach (worktree-management/09). */
  seen?: number | undefined
  /** Der erste Port seines Blocks von 10, vergeben beim ersten Start darin. */
  portBase?: number | undefined
  /**
   * Aufgeräumt oder als verwaister Eintrag entfernt (worktree-management/11):
   * Seine Sessions gehören weiter zur Umgebung, unter „n beendet“ mit dem Ort
   * „Worktree entfernt“. Bleibt, auch wenn Git ihn nicht mehr nennt.
   */
  removed?: true | undefined
  /**
   * Nicht vorbereitet (worktree-management/19, gelesen von Ticket 20): Die
   * Vorbereitung beim Start lief nicht bis zum Ende, abgebrochen, gescheitert
   * oder ohne Zustimmung (Q34, auch „Ohne Vorbereitung starten“). Fehlt die
   * Angabe, lief sie oder gab es keine (so auch Einträge aus älteren Läufen); ein
   * neuer Worktree (`remember`) beginnt mit `false`, bis seine erste Vorbereitung
   * gelingt: Endet Minimap mittendrin, bleibt er „nicht vorbereitet“.
   */
  prepared?: false | undefined
}

/** Was zu einem Worktree und seinem Branch gilt. */
interface Recalled {
  owner?: WorktreeOwner | undefined
  base?: string | undefined
  /** Hatte genau dieser Branch hier schon einmal Commits voraus? Ein neuer Branch im Ordner beginnt ohne. */
  hadCommits: boolean
}

/** Ein Pfad als Schlüssel: unter Windows `\` als `/` und ohne Groß und klein. */

/** Das Gedächtnis, einmal im Zusammenbau angelegt. Es liest die Datei erst, wenn jemand fragt. */
export function createWorktreeMemory(appData: AppData, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  let current: Record<string, Record<string, Remembered>> | undefined
  const key = (path: string): string => folderKey(path, platform)

  /** Die Einträge einer Umgebung aus der Datei; ungültige fallen weg. */
  function readEnvironment(stored: unknown): Record<string, Remembered> {
    return Object.fromEntries(
      Object.entries(asObject(stored)).flatMap(([path, value]) => {
        const parsed = v.safeParse(remembered, value)
        return parsed.success ? [[key(path), parsed.output]] : []
      })
    )
  }

  function all(): Record<string, Record<string, Remembered>> {
    if (current === undefined) {
      try {
        const stored = Object.entries(asObject(appData.read(APP_FILES.worktrees)))
        current = Object.fromEntries(stored.map(([environment, value]) => [key(environment), readEnvironment(value)]))
      } catch (error) {
        log.error('worktrees.read', error)
        current = {}
      }
    }
    return current
  }

  function write(environmentPath: string, environment: Record<string, Remembered>): void {
    all()[key(environmentPath)] = environment
    try {
      appData.setKey(APP_FILES.worktrees, key(environmentPath), environment)
    } catch (error) {
      // Bis zum Beenden gilt es trotzdem.
      log.error('worktrees.write', error)
    }
  }

  /** Was zu diesem Worktree der Umgebung und seinem Branch gemerkt ist. */
  function recall(environmentPath: string, worktreePath: string, branch: string | null): Recalled {
    const { owner, base, commitsOn } = all()[key(environmentPath)]?.[key(worktreePath)] ?? {}
    return { owner, base, hadCommits: branch !== null && commitsOn === branch }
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
    known: { owner: WorktreeOwner; base: string }
  ): void {
    const environment = { ...all()[key(environmentPath)] }
    const seen = environment[key(worktreePath)]?.seen
    environment[key(worktreePath)] = {
      owner: known.owner,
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
