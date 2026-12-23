import type { GitHubClient } from '../../ports/github-client'
import { systemGh, type GitHubCall } from './command'
import { authenticatedInteraction, pairRemote } from './pr-interact'
import { loginOf, list, online, publish, mergeRemote } from './pr-remote'
import { githubAction, remotePulls } from './publish'

/** Eine Instanz pro App. Die Anmeldung wird bei jedem Zugriff neu ermittelt. */
export function createGitHubClient(gh: GitHubCall = systemGh): GitHubClient {
  return {
    login: () => loginOf(gh),
    remotePulls: (url, base) => remotePulls(url, base, gh),
    nativeAction: (status, input, baseHash, allowed) => githubAction(gh, status, input, baseHash, allowed),
    list: (repository) => list(gh, repository),
    inspect: (repository, pr, local) => online(gh, repository, pr, local),
    publish: (repository, pr, action) => publish(gh, repository, pr, action),
    merge: (repository, pr, action) => mergeRemote(gh, repository, pr, action),
    pair: (pr, input) => pairRemote(gh, pr, input),
    interact: (pr, input) => authenticatedInteraction(gh, pr, input)
  }
}
