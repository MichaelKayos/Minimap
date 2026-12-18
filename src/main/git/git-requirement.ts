import type { GitInstallation, GitRequirement } from '../../shared/git/git-requirement'
import type { PathPlatform } from '../../shared/path-containment'
import { locateGit } from '../../shared/git/git-location'
import type { GitFiles } from '../ports/git-files'
import type { GitCli } from '../ports/git-cli'
import { pathRulesFor } from './path-rules'

/** Ein leerer Ordner darf geöffnet werden. Keine Vertrauensregel setzen und
 * keine fremden Pfade oder Git-Fehlertexte an die Oberfläche weiterreichen. */
export async function inspectRepository(
  installation: GitInstallation,
  folder: string | undefined,
  files: GitFiles,
  cli: Pick<GitCli, 'head'>,
  platform: PathPlatform
): Promise<GitRequirement> {
  if (!folder || installation.state !== 'ready') return { installation, repository: 'unchecked' }
  try {
    const location = await locateGit(folder, files, pathRulesFor(platform))
    if (!location) return { installation, repository: 'no-repo' }
    const result = await cli.head(location.folder)
    if (!('reason' in result)) {
      if (result.exitCode === 0) return { installation, repository: 'ready' }
      if (result.exitCode === 1) return { installation, repository: 'no-commits' }
      if (/safe\.directory|dubious ownership/i.test(result.stderr)) return { installation, repository: 'untrusted' }
    }
  } catch {
    // Ein nicht lesbarer Ordner sagt nichts über die Installation von Git.
  }
  return { installation, repository: 'unavailable' }
}
