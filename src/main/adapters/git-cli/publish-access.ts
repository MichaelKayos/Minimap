import { readdir } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import type { HostPlatform } from '../../ports/host-platform'
import { NETWORK } from './pr-commits'
import type { GitCall } from './publish-status'

const TIMEOUT_MS = 10_000
/** Was übers Netz geht oder Dateien auscheckt: Bricht ein `merge` mittendrin ab, bliebe ein halber Worktree. */
const SLOW_MS: Record<string, number> = { push: 60_000, fetch: 180_000, merge: 180_000 }

export function git(platform: Pick<HostPlatform, 'runGit'>, check = false): GitCall {
  return async (cwd, args) => {
    const flags = ['--no-optional-locks', '--no-replace-objects', '--literal-pathspecs', '-c', 'core.fsmonitor=false']
    if (!check) flags.push('-c', 'core.hooksPath=/dev/null')
    const slow = args.find((arg) => Object.hasOwn(SLOW_MS, arg))
    const timeoutMs = (slow !== undefined && SLOW_MS[slow]) || TIMEOUT_MS
    const result = await platform.runGit([...flags, ...args], { cwd, timeoutMs })
    if (!('reason' in result) && result.exitCode === 0) return result.stdout
  }
}
async function names(path: string) {
  try {
    return await readdir(path)
  } catch {
    return undefined
  }
}
// Git darf hier keine Programme aus dem Projekt starten. Erfordert ein Projekt Hooks
// oder Signaturen, bleibt die Aktion dem normalen Git-Ablauf im Terminal vorbehalten.
async function policy(run: GitCall, cwd: string, push: boolean) {
  const config = await run(cwd, ['config', '--null', '--name-only', '--list', '--includes'])
  if (config === undefined) return false
  const keys = config.toLowerCase().split('\0')
  if (keys.includes('core.hookspath')) return false
  if (!push)
    return (await run(cwd, ['config', '--bool', '--default=false', '--get', 'commit.gpgsign']))?.trim() === 'false'
  if (
    keys.some((key) =>
      /^(?:url\.|core\.(?:sshcommand|askpass)$|push\.gpgsign$|extensions\.worktreeconfig$|remote\.(?:https:|ssh:|git@))/.test(
        key
      )
    )
  )
    return false
  const local = await run(cwd, ['config', '--null', '--name-only', '--local', '--list', '--includes'])
  return (
    local !== undefined &&
    !local.split('\0').some((key) => /^(credential|http|includeif|include|url|protocol)\./i.test(key))
  )
}
async function withoutHooks(common: string) {
  const files = await names(common)
  if (!files) return false
  const folders = files.filter((entry) => entry.toLowerCase() === 'hooks')
  if (folders.length > 1) return false
  const hooks = folders[0] ? await names(join(common, folders[0])) : []
  return !!hooks && hooks.every((file) => file.endsWith('.sample'))
}
export async function ready(run: GitCall, cwd: string, push: boolean) {
  if (!(await policy(run, cwd, push))) return false
  const common = (await run(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']))?.trim()
  const dir = (await run(cwd, ['rev-parse', '--absolute-git-dir']))?.trim()
  if (!common || !dir || !isAbsolute(common) || !isAbsolute(dir)) return false
  if (!(await withoutHooks(common))) return false
  const state = await names(dir)
  return (
    !!state &&
    !state.some((name) =>
      /^(?:MERGE_HEAD|CHERRY_PICK_HEAD|REVERT_HEAD|rebase-apply|rebase-merge|sequencer|index\.lock|BISECT_START)$/i.test(
        name
      )
    )
  )
}

/** Genau dieser Commit auf genau diesen Branch, ohne Tags, Submodule oder Rückfrage. `undefined`: nicht angenommen. */
export function pushCommit(run: GitCall, cwd: string, to: { url: string; head: string; branch: string }) {
  const flags = ['--porcelain', '--no-follow-tags', '--recurse-submodules=no']
  return run(cwd, [
    ...NETWORK,
    '-c',
    'push.autoSetupRemote=false',
    'push',
    ...flags,
    '--',
    to.url,
    to.head + ':refs/heads/' + to.branch
  ])
}
