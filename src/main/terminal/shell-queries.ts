/**
 * Fragen an die Shells eines `createTerminals` (terminal/48, terminal/49): was
 * nach dem Neuladen wiederkommt und ob ein Programm läuft. Liest nur den
 * Zustand des Lebenszyklus und die Laufzeiten; ändert nichts.
 */
import type { ShellKept } from '../../shared/terminal'
import type { Lifecycle } from '../../shared/terminal/terminal-lifecycle'
import { shellProgram, type ShellProgram } from '../../shared/terminal/shell-program'
import type { WindowConnection } from '../ports/connection'
import type { PtyHandle } from '../ports/pty'
import type { Runtime } from './terminal-runtime'

type Shells = Lifecycle['shells']
type Runtimes = ReadonlyMap<number, Runtime>

/** Ob in einer offenen Shell gerade ein Programm läuft, mit ihrem Fenster (terminal/49). */
interface ShellProgramOf {
  owner: WindowConnection
  shellId: string
  program: ShellProgram
}

/** Welche Shells `shellPrograms` fragt: ohne `owner` die aller Fenster, mit `shellId` nur diese; `limitMs`: Frist je Antwort. */
export interface ShellQuery {
  owner?: WindowConnection
  shellId?: string
  limitMs?: number
}

/**
 * Die Prozesse unter einer Shell (`PtyHandle.tree`, terminal/74), höchstens `limitMs` lang abgewartet (terminal/44). Bleibt die
 * Antwort aus, `undefined`: Das gilt wie jedes Nicht-Wissen als laufendes Programm.
 */
function processesWithin(pty: PtyHandle, limitMs: number | undefined): ReturnType<PtyHandle['tree']> {
  if (limitMs === undefined) return pty.tree()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((resolve) => (timer = setTimeout(resolve, limitMs, undefined)))
  return Promise.race([pty.tree(), late]).finally(() => clearTimeout(timer))
}

/**
 * Die Shells des Fensters, die die neue Seite nach dem Neuladen wieder öffnen
 * kann (terminal/48), in der Reihenfolge ihrer Erstellung: offene und
 * beendete, keine endende.
 */
export function keptShellsOf(shells: Shells, runtimes: Runtimes, owner: WindowConnection): ShellKept[] {
  return Object.keys(shells)
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap((pty) => {
      const entry = shells[pty]!
      const runtime = runtimes.get(pty)
      const info = runtime?.shellInfo
      if (entry.owner !== owner.id || entry.ending || !info) return []
      const title = runtime?.replay?.title()
      return [
        {
          shellId: entry.shellId,
          terminalId: runtime.terminalId,
          ...info,
          ended: entry.exited !== undefined,
          ...(title === undefined ? {} : { title })
        }
      ]
    })
}

/**
 * Die Startordner aller Shells, die noch nicht beendet sind, aus allen
 * Fenstern: offene, endende und die beim Neuladen gehaltenen. Für das
 * Aufräumen eines Worktrees (worktree-management/22): Solange eine darin
 * steht, läuft er.
 */
export function shellFoldersOf(shells: Shells, runtimes: Runtimes): string[] {
  return Object.entries(shells).flatMap(([pty, { exited }]) => {
    const folder = runtimes.get(Number(pty))?.shellInfo?.folder
    return exited === undefined && folder !== undefined ? [folder] : []
  })
}

/** Was `shellsOf` über eine offene Shell des Fensters weiß; eine unbekannte oder endende hat nichts. */
export function openShellInfo(
  shells: Shells,
  runtimes: Runtimes,
  owner: WindowConnection,
  shellId: string
): Runtime['shellInfo'] {
  const pty = Object.keys(shells)
    .map(Number)
    .find((key) => shells[key]!.owner === owner.id && shells[key]!.shellId === shellId && !shells[key]!.ending)
  return pty === undefined ? undefined : runtimes.get(pty)?.shellInfo
}

/**
 * Ob in den offenen Shells gerade ein Programm läuft (terminal/49), nur auf
 * Anfrage, nie laufend; alle zugleich. Endende und beendete Shells
 * (terminal/48) fehlen. Was sich nicht feststellen lässt, gilt als laufend, mit
 * `limitMs` auch, was bis dahin nicht feststeht (Rückfragen, terminal/44).
 */
export function shellProgramsOf(shells: Shells, runtimes: Runtimes, which: ShellQuery): Promise<ShellProgramOf[]> {
  const open = Object.entries(shells).filter(
    ([, { owner, shellId, ending, exited }]) =>
      !ending &&
      !exited &&
      (which.owner === undefined || owner === which.owner.id) &&
      (which.shellId === undefined || shellId === which.shellId)
  )
  return Promise.all(
    open.flatMap<Promise<ShellProgramOf>>(([pty, { shellId }]) => {
      const own = runtimes.get(Number(pty))
      if (!own) return []
      if (own.shellInfo?.agent)
        return Promise.resolve({
          owner: own.owner,
          shellId,
          program: { running: true as const, command: own.shellInfo.agent }
        })
      return processesWithin(own.pty, which.limitMs).then((below) => ({
        owner: own.owner,
        shellId,
        program: shellProgram(below)
      }))
    })
  )
}
