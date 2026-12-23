import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotConfig } from '../../shared/autopilot/config'
import type { AutopilotView } from '../../shared/autopilot/runs'
import type { Connection } from '../ports/connection'
import { streamConnectionId } from '../ports/connection'
import type { ScopeOf } from '../page/connection-scope'
import type { HeadlessGit } from '../ipc/plugins/git-assembly'
import type { Sessions } from '../sessions'
import type { Autopilot } from '../autopilot'
import { workflowConfigOf, type Board } from '../workflow'
import type { BoardConfig } from '../ports/board-config'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'

export interface HeadlessRun {
  root: AbsolutePath
  config: AutopilotConfig
  synced?(event: 'fetched' | 'advanced' | 'offline'): void
  changed(view: AutopilotView): void
  ready(): void
  failed(reason: 'locked' | 'unavailable'): void
}

export function localOwner(alive: () => boolean): Connection {
  return { id: streamConnectionId('local', 1), kind: 'local', send() {}, isClosed: () => !alive() }
}

/** Dieselben Quellen wie ein Fenster. Die lokale Verbindung besitzt deren Abos und Reservierungen. */
function observeHeadless(
  run: HeadlessRun,
  owner: Connection,
  scopeOf: ScopeOf,
  sources: {
    sessions: Pick<Sessions, 'watchStatus'>
    worktrees: HeadlessGit
    board: Pick<Board, 'watch'>
    autopilot: Pick<Autopilot, 'attach'>
  },
  boardRoot: string
) {
  const { sessions, worktrees, board, autopilot } = sources
  sessions.watchStatus()
  worktrees.show(run.root, owner, scopeOf)
  board.watch.showWorkflow(run.root, boardRoot, owner)
  autopilot.attach(run.root, owner)
  run.ready()
}

interface HeadlessContext {
  shell: { whenReady(): Promise<unknown> }
  language: { useChosenLanguage(): void }
  claudeStatus: { start(): void }
  boardConfig: BoardConfig
  files: EnvironmentFiles
  log: Pick<Logger, 'error'>
  scopeOf: ScopeOf
}
export function startHeadless(
  run: HeadlessRun,
  owner: Connection,
  context: HeadlessContext,
  sources: Parameters<typeof observeHeadless>[3]
) {
  const { shell, language, claudeStatus, boardConfig, files, log, scopeOf } = context
  void shell
    .whenReady()
    .then(async () => {
      if (owner.isClosed()) return
      language.useChosenLanguage()
      claudeStatus.start()
      const config = await workflowConfigOf({ boardConfig, files }, run.root)
      if (!owner.isClosed()) observeHeadless(run, owner, scopeOf, sources, config.root)
    })
    .catch((error: unknown) => {
      log.error('Autopilot', error)
      run.failed('unavailable')
    })
}
