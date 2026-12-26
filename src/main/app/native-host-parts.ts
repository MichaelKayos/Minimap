/**
 * Die Teile der nativen Sessions auf dem echten System (`AppParts['native']`): Fernsteuerung, Bestandsaufnahme,
 * Repository und Gedächtnis des Ordners (native-agent-sessions/57), Erweiterungen, Index, Besitz der Checkouts und
 * die Anbieter Codex und Claude. Der Zusammenbau (`host-parts.ts`) reicht Plattform und GitHub herein.
 */
import { remoteHost } from './remote-host'
import { nativeInventory } from '../adapters/node-files/native-inventory'
import { nativeFolderFactsReader } from '../adapters/node-files/native-folder-facts'
import { nativeExtensions } from '../adapters/extensions'
import { codexProvider } from '../adapters/electron/codex-provider'
import { checkoutOwners } from '../adapters/checkout-owners'
import { electronShell } from '../adapters/electron/shell'
import { ideaPublish } from '../adapters/git-cli/idea-publish'
import { nativeIndex } from '../adapters/git-cli/native-index'
import { nodeGitFiles } from '../adapters/node-files/git-files'
import { environmentFiles } from '../adapters/node-files/text-files'
import { nativeClaudeOn } from './agent-api-host-parts'
import { isFurtherAccount } from '../../shared/accounts/instance'
import type { ClaudeAccounts } from '../ports/agent-cli'
import type { ReadBranches } from '../cli-calls'
import type { HostPlatform } from '../ports/host-platform'
import type { GitHubClient } from '../ports/github-client'
import type { AppParts } from './app-parts'

export function nativeHostParts(
  platform: HostPlatform,
  github: GitHubClient,
  branches: ReadBranches,
  accounts: Pick<ClaudeAccounts, 'folderOf'>
): AppParts['native'] {
  // Dateien eines weiteren Kontos kommen aus seinem Ordner (mehrere-konten/04); fehlt das Konto, aus keinem.
  const claudeDir = (id: string) => (isFurtherAccount(id) ? (accounts.folderOf(id) ?? '') : platform.claudeDir())
  const files = { ...platform, claudeDir }
  return {
    remote: (chat, log, invites) => remoteHost(chat, log, undefined, invites),
    ideaPublish: ideaPublish(platform, github),
    inventory: nativeInventory(files, environmentFiles),
    folderFacts: nativeFolderFactsReader(files, electronShell),
    extensions: nativeExtensions(files, environmentFiles),
    index: nativeIndex(platform, github),
    owners: (appFiles) => checkoutOwners(appFiles.file('checkout-writers'), nodeGitFiles),
    codex: (appFiles, calls, owners, environment, agentApi) =>
      codexProvider(
        { platform: platform.id, root: appFiles.file('codex'), version: appFiles.info().version },
        calls,
        owners,
        environment,
        agentApi
      ),
    claude: nativeClaudeOn(platform, environmentFiles, branches)
  }
}
