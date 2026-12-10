/**
 * Was Minimap über einen Worktree weiß, Git aber nicht (worktree-management/08,
 * Spec „Besitzer“): je Ordner der Umgebung in `userData/worktrees.json`, ein
 * Schlüssel je Umgebung, darin je Worktree (Pfad, wie Git ihn nennt) der
 * Besitzer, wenn ihn der Branch-Name nicht sagt, die Basis und ob der Branch
 * schon einmal Commits voraus hatte. Ungültige Teile fallen weg, nie die Datei.
 */
import * as v from 'valibot'
import type { WorktreeOwner } from '../../shared/git/worktrees'
import { asObject } from '../../shared/util/as-object'
import { orUndefined } from '../../shared/util/lenient'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'

const owner = v.variant('kind', [
  v.object({ kind: v.literal('ticket'), feature: v.string(), number: v.string() }),
  v.object({ kind: v.literal('feature'), feature: v.string() }),
  v.object({ kind: v.literal('none') })
])

const remembered = v.object({
  owner: orUndefined(owner),
  base: orUndefined(v.string()),
  hadCommits: orUndefined(v.boolean())
})

/** Was zu einem Worktree gemerkt ist; jede Angabe kann fehlen. */
interface Remembered {
  owner?: WorktreeOwner | undefined
  /** Wovon der Branch abzweigte; ohne Angabe gilt der Branch des Hauptordners. */
  base?: string | undefined
  hadCommits?: boolean | undefined
}

/** Das Gedächtnis, einmal im Zusammenbau angelegt. Es liest die Datei erst, wenn jemand fragt. */
export function createWorktreeMemory(appData: AppData, log: Pick<Logger, 'error'>) {
  let current: Record<string, Record<string, Remembered>> | undefined

  /** Die Einträge einer Umgebung aus der Datei; ungültige fallen weg. */
  function readEnvironment(stored: unknown): Record<string, Remembered> {
    return Object.fromEntries(
      Object.entries(asObject(stored)).flatMap(([path, value]) => {
        const parsed = v.safeParse(remembered, value)
        return parsed.success ? [[path, parsed.output]] : []
      })
    )
  }

  function all(): Record<string, Record<string, Remembered>> {
    if (current === undefined) {
      try {
        const stored = Object.entries(asObject(appData.read(APP_FILES.worktrees)))
        current = Object.fromEntries(stored.map(([environment, value]) => [environment, readEnvironment(value)]))
      } catch (error) {
        log.error('worktrees.read', error)
        current = {}
      }
    }
    return current
  }

  /** Was zu diesem Worktree der Umgebung gemerkt ist. */
  function recall(environmentPath: string, worktreePath: string): Remembered {
    return all()[environmentPath]?.[worktreePath] ?? {}
  }

  /** Merkt, dass der Branch Commits voraus hatte; nur beim ersten Mal wird geschrieben. */
  function rememberCommits(environmentPath: string, worktreePath: string): void {
    if (recall(environmentPath, worktreePath).hadCommits) return
    const environment = { ...all()[environmentPath] }
    environment[worktreePath] = { ...environment[worktreePath], hadCommits: true }
    all()[environmentPath] = environment
    try {
      appData.setKey(APP_FILES.worktrees, environmentPath, environment)
    } catch (error) {
      // Bis zum Beenden gilt es trotzdem.
      log.error('worktrees.write', error)
    }
  }

  return { recall, rememberCommits }
}

/** Das Gedächtnis, wie `createWorktreeMemory` es anlegt. */
export type WorktreeMemory = ReturnType<typeof createWorktreeMemory>
