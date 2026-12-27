/**
 * Was Minimap selbst in einem Ordner laufen hat (ADR 0048): Das Löschen einer Sandbox beendet nur das. Shells und
 * direkte Terminals sind eigene PTYs; bei Sessions im Hintergrund belegt erst der Start in diesem Lauf der App, dass
 * sie nicht vom Nutzer stammen (`claude --bg` sieht in der Liste genauso aus). Dazu die Fragen nach den Shells.
 */
import type { AttachId } from '../../shared/claude/claude-cli'
import type { SessionId } from '../../shared/brands'
import type { SessionAccess } from '../../shared/sessions/session-access-model'
import type { LifecycleEvent } from '../../shared/terminal/terminal-lifecycle'
import { shellAccess } from './shell-access'
import { shellProgramsOf } from './shell-queries'
import type { Runtime } from './terminal-runtime'

type Inside = (folder: string) => boolean

export function folderWork(
  state: () => SessionAccess,
  runtimes: ReadonlyMap<number, Runtime>,
  dispatch: (event: LifecycleEvent) => void
) {
  const started = new Set<AttachId>()

  /** Die Shells darin, deren Prozess noch lebt, auch endende. */
  const shellsIn = (inside: Inside) =>
    Object.entries(state().terminals.shells).flatMap(([pty, { owner, shellId, exited }]) => {
      const runtime = runtimes.get(Number(pty))
      const folder = runtime?.shellInfo?.folder
      return exited === undefined && runtime && folder !== undefined && inside(folder)
        ? [{ owner, shellId, runtime }]
        : []
    })

  return {
    ...shellAccess(() => state().terminals.shells, runtimes),
    /** Ein Start oder Fortsetzen durch Minimap; Anhängen an eine laufende Session zählt nicht. */
    noteStarted: (attachId: AttachId): void => void started.add(attachId),
    startedHere: (attachId: AttachId): boolean => started.has(attachId),
    /** Ob gerade eine Session startet, die dort hingehören kann. */
    isStartingAt: (inside: Inside): boolean =>
      Object.values(state().starts).some(({ environment, folders = [] }) => [environment, ...folders].some(inside)),
    /** Die Sessions, deren Agent dort direkt in einem Terminal läuft. */
    directTerminalsIn: (inside: Inside): SessionId[] =>
      Object.values(state().terminals.attached).flatMap(({ pty }) => {
        const direct = runtimes.get(pty)?.direct
        return direct && inside(direct.cwd) ? [direct.id] : []
      }),
    hasShellsIn: (inside: Inside): boolean => shellsIn(inside).length > 0,
    /** Wie viele Shells darin ein Programm laufen lassen; was nach `limitMs` nicht feststeht, zählt mit. */
    async programsIn(inside: Inside, limitMs: number): Promise<number> {
      const here = Object.entries(state().terminals.shells).filter(([pty]) => {
        const folder = runtimes.get(Number(pty))?.shellInfo?.folder
        return folder !== undefined && inside(folder)
      })
      const programs = await shellProgramsOf(Object.fromEntries(here), runtimes, { limitMs })
      return programs.filter(({ program }) => program.running).length
    },
    /** Beendet die Shells darin, in jedem Fenster, und wartet auf ihr Ende. `false`: Eine lebt noch. */
    async closeShellsIn(inside: Inside): Promise<boolean> {
      const open = shellsIn(inside)
      for (const { owner, shellId } of open) dispatch({ type: 'shell-close', owner, shellId })
      await Promise.all(open.map(({ runtime }) => runtime.settled))
      return shellsIn(inside).length === 0
    }
  }
}
