/** Alle Routen der App an einer Stelle. Der Test `coverage.test.ts` prüft diese Liste gegen den Vertrag. */
import type { ClaudeCli } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import type { HostPlatform } from '../../ports/host-platform'
import type { PtyPort } from '../../ports/pty'
import type { ClaudeStatusKeeper } from '../../claude-status'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { routeApp, type AppWindowShell } from './app'
import { routeCanvas } from './canvas'
import { routeClipboard } from './clipboard'
import { disposeAll } from './dispose-all'
import { routeEnvironments } from './environments'
import { routeExplorer } from './explorer'
import { routeGit } from './git'
import { routeNewSession, type NewSessionRouteDependencies } from './new-session'
import { routePreview } from './preview'
import { routeSearch } from './search'
import { routeSessions, type SessionsDependencies } from './sessions'
import { routeSetup } from './setup'
import { routeTerminal } from './terminal'
import { routeWorkflow } from './workflow'

export interface RouteDependencies {
  platform: HostPlatform
  cli: ClaudeCli
  claudeStatus: Pick<ClaudeStatusKeeper, 'status' | 'recheck'>
  data: ClaudeData
  sessionIdOf: NewSessionRouteDependencies['sessionIdOf']
  pty: PtyPort
  sessions: SessionsDependencies
  windows: AppWindowShell
}

/** Meldet alle Routen an. Der Abbau meldet sie wieder ab (technik/123). */
export function routeAll(router: AppRouter, { platform, cli, claudeStatus, data, sessionIdOf, pty, sessions, windows }: RouteDependencies): Disposable {
  return disposeAll([
    routeApp(router, claudeStatus, windows),
    routeClipboard(router),
    routeEnvironments(router),
    routeNewSession(router, { platform, cli, data, sessionIdOf, pty }),
    routeExplorer(router, platform.id),
    routeGit(router),
    routePreview(router, platform.id),
    routeCanvas(router),
    routeSearch(router),
    routeWorkflow(router),
    routeSetup(router),
    routeTerminal(router, { platform, data, pty }),
    routeSessions(router, sessions)
  ])
}
