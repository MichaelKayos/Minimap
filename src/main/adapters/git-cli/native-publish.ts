import type { AbsolutePath } from '../../../shared/brands'
import type { GitPublishRequest, GitPublishOutcome } from '../../../shared/sessions/native-git'
import type { NativePublish } from '../../ports/native-index'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { HostPlatform } from '../../ports/host-platform'
import { inspect, type PublishView, type GitCall } from './publish-status'
import { git, ready } from './publish-access'
import { confirmedCommit } from './confirmed-commit'
import { githubAction, systemGh, type GitHubCall } from './publish-github'

const failed = { reason: 'failed' } as const
const stale = { reason: 'invalid-input' } as const
const unsupported = { reason: 'unsupported' } as const
const denied = { reason: 'permission-required' } as const
const commitRefusals = { stale, denied, failed }

async function commit(
  run: GitCall,
  view: PublishView,
  message: string,
  allowed: () => boolean,
  policy: GitCall
): Promise<NativeReply<GitPublishOutcome>> {
  const result = await confirmedCommit(
    run,
    view.status.cwd,
    view.status,
    message,
    (raw) => raw === view.raw,
    allowed,
    policy
  )
  if ('reason' in result) return commitRefusals[result.reason]
  return { value: { action: 'commit', hash: result.hash } }
}

async function push(run: GitCall, view: PublishView): Promise<NativeReply<GitPublishOutcome>> {
  const { cwd, head, branch } = view.status
  if (!view.destination) return unsupported
  const reply = await run(cwd, [
    '-c',
    'credential.interactive=false',
    '-c',
    'push.autoSetupRemote=false',
    '-c',
    'protocol.allow=never',
    '-c',
    'protocol.https.allow=always',
    '-c',
    'protocol.ssh.allow=always',
    'push',
    '--porcelain',
    '--no-follow-tags',
    '--recurse-submodules=no',
    '--',
    view.destination,
    head + ':refs/heads/' + branch
  ])
  return reply === undefined ? failed : { value: { action: 'push' } }
}

export function nativePublish(platform: Pick<HostPlatform, 'runGit'>, gh: GitHubCall = systemGh): NativePublish {
  const run = git(platform)
  async function act(
    cwd: AbsolutePath,
    input: GitPublishRequest,
    allowed: () => boolean
  ): Promise<NativeReply<GitPublishOutcome>> {
    const fresh = await inspect(run, cwd, input.base)
    if (!fresh || fresh.status.version !== input.version) return stale
    if (!allowed()) return denied
    if (input.action === 'create' || input.action === 'feedback')
      return githubAction(gh, fresh.status, input, fresh.baseHash, allowed)
    if (!(await ready(git(platform, true), cwd, input.action === 'push'))) return unsupported
    if (!allowed()) return denied
    if (input.action === 'commit') return commit(run, fresh, input.message, allowed, git(platform, true))
    return push(run, fresh)
  }
  return {
    async status(cwd, base) {
      try {
        const view = await inspect(run, cwd, base)
        return view ? { value: view.status } : unsupported
      } catch {
        return failed
      }
    },
    async act(cwd, input, allowed = () => true) {
      if (!input.confirmed) return stale
      try {
        return await act(cwd, input, allowed)
      } catch {
        return failed
      }
    }
  }
}
