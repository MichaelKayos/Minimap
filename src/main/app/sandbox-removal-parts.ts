/** „Sandbox löschen …“ im Zusammenbau (sandbox-projekt/08): Fenster fragen, schließen und wieder öffnen. */
import { sandbox as contract } from '../../shared/contract/sandbox'
import type { EnvironmentOpener } from '../environment'
import type { ScopeOf } from '../page/connection-scope'
import type { Broadcast } from '../page/publish'
import type { WindowConnection } from '../ports/connection'
import type { DialogHost } from '../ports/host-dialog'
import type { Logger } from '../ports/logger'
import type { WindowRegistry } from '../ports/window-registry'
import { createSandboxRemoval, type Inside } from '../sandbox'
import type { AppWindows, Leave } from '../windows'
import type { sandboxParts } from './sandbox-parts'
import { closeWindowsIn } from './sandbox-windows'

const LIMITS = { lookMs: 4_000, checkMs: 10_000, settleMs: 5_000, pollMs: 200 }
/** Antwortet ein Fenster bis dahin nicht, fragt es gerade den Nutzer: Dann soll man es sehen. */
const ASKING_MS = 400

interface Parts {
  sandboxes: Pick<
    ReturnType<typeof sandboxParts>,
    'all' | 'workOf' | 'deletion' | 'orphans' | 'insideOf' | 'hasDirectTerminals'
  >
  windows: Pick<AppWindows, 'showStartWindow'> & {
    registry: Pick<WindowRegistry, 'pages' | 'pageShown' | 'environmentPages' | 'closePage' | 'focusPage' | 'startPage'>
  }
  opener: Pick<EnvironmentOpener, 'openEnvironment' | 'dropForgotten'>
  leave: Pick<Leave, 'askToLeave' | 'stillAllowed'>
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
  broadcast: Broadcast
  /** Das Beenden der App ist beschlossen: Dann geht kein Fenster mehr auf. */
  quitting(): boolean
  log: Pick<Logger, 'error'>
}

/** Die Fenster einer Sandbox und ihrer Worktrees. */
export function removalWindows({
  windows,
  opener,
  leave,
  dialog,
  scopeOf,
  quitting
}: Pick<Parts, 'windows' | 'opener' | 'leave' | 'dialog' | 'scopeOf' | 'quitting'>) {
  const { registry } = windows
  const open = (inside: Inside) => registry.environmentPages().filter(({ environment }) => inside(environment.path))

  async function mayLeave(page: WindowConnection, transition: symbol, asking: WindowConnection): Promise<boolean> {
    const visible = setTimeout(() => page.id !== asking.id && registry.focusPage(page.pageId), ASKING_MS)
    return leave.askToLeave(page, dialog, scopeOf, transition).finally(() => clearTimeout(visible))
  }

  return {
    async mayClose(inside: Inside, transition: symbol, asking: WindowConnection): Promise<boolean> {
      for (const { page } of open(inside)) if (!(await mayLeave(page, transition, asking))) return false
      return !quitting() && open(inside).every(({ page }) => leave.stillAllowed(page, transition))
    },

    async close(inside: Inside, transition: symbol, asking: WindowConnection) {
      // Zuletzt geht auf, was zuerst da war: Die Sandbox steht so vor ihren Worktrees.
      const before = open(inside)
        .map(({ environment }) => environment.path)
        .reverse()
      const start = registry.startPage()
      const fromInside = open(inside).some(({ page }) => page.id === asking.id)
      const closed = await closeWindowsIn(windows, inside, transition, { showStart: fromInside })
      return {
        closed,
        /** Wie vorher: die Fenster darin, und die Startseite nur, wenn sie schon da war. */
        async reopen(): Promise<void> {
          for (const [index, path] of before.entries()) {
            if (quitting()) return
            const last = index === before.length - 1
            await opener.openEnvironment(path, last && !start ? registry.startPage() : null)
          }
        }
      }
    }
  }
}

export function sandboxRemovalParts(parts: Parts) {
  const { sandboxes, opener, broadcast, log } = parts
  const { all, workOf, deletion, orphans, insideOf, hasDirectTerminals } = sandboxes
  return createSandboxRemoval({
    ...{ all, workOf, deletion, orphans, insideOf, hasDirectTerminals, log },
    windows: removalWindows(parts),
    removed: opener.dropForgotten,
    changed: (paths) => broadcast(contract.removingChanged, paths),
    limits: LIMITS
  })
}
