/**
 * Die beiden Bereiche der Git-Leiste (ADR 0022): die schreibenden Aktionen und
 * das Lesen. Neue Dateien liest die Leiste nur innerhalb des Checkouts ohne Verknüpfung.
 */
import { gitActions } from '../../../shared/contract/git-actions'
import { broadcaster } from '../../page/publish'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'
import { routeGitActions, type GitActionsRouteParts } from './git-actions'
import { routeGitBar } from './git-bar'

export function routeGitBarAreas(
  router: AppRouter,
  parts: GitActionsRouteParts & { registry: Pick<WindowRegistry, 'pages'> }
): Disposable[] {
  const { gitCli, gitFiles, registry, pathPlatform } = parts
  const broadcast = broadcaster(() => registry.pages())
  const changes = parts.platform.gitSupport?.onChange?.((value) => broadcast(gitActions.installationChanged, value))
  return [
    ...(changes ? [changes] : []),
    routeGitActions(router, parts),
    routeGitBar(router, registry, {
      cli: gitCli,
      files: gitFiles,
      platform: pathPlatform,
      readText: (target, maxBytes) => gitFiles.readTextLimited?.(target, maxBytes) ?? Promise.resolve(undefined),
      readInside: (root, relative, maxBytes) =>
        gitFiles.readTextInside?.(root, relative, maxBytes) ?? Promise.resolve(undefined)
    })
  ]
}
