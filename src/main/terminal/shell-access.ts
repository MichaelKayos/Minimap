/**
 * Shell-Aktionen eines `Terminals`-Objekts, aus `terminals.ts` ausgelagert,
 * analog zu `typingAccess` in `terminal-ownership.ts`.
 */
import type { Lifecycle } from '../../shared/terminal/terminal-lifecycle'
import type { Page } from '../ports/page'
import { openShellInfo, shellFoldersOf, shellProgramsOf, type ShellQuery } from './shell-queries'
import type { Runtime } from './terminal-runtime'

export function shellAccess(shells: () => Lifecycle['shells'], runtimes: ReadonlyMap<number, Runtime>) {
  return {
    numberShell(owner: Page, shellId: string, number: number): void {
      const info = openShellInfo(shells(), runtimes, owner, shellId)
      if (info) info.number = number
    },
    renameShell(owner: Page, shellId: string, name: string): void {
      const info = openShellInfo(shells(), runtimes, owner, shellId)
      if (info) info.name = name
    },
    shellPrograms: (which: ShellQuery = {}) => shellProgramsOf(shells(), runtimes, which),
    shellFolders: (): readonly string[] => shellFoldersOf(shells(), runtimes)
  }
}
