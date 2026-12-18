import type { GitInstallation } from '../../../shared/git/git-requirement'
import { gitVersionOf, gitVersionSuffices } from '../../../shared/git/git-version'
import type { HostPlatform } from '../../ports/host-platform'
import type { GitRun } from '../../ports/git-cli'

function describeGit(reply: GitRun, file: string | null): GitInstallation {
  if ('reason' in reply) return { state: reply.reason === 'missing' ? 'missing' : 'unusable', file, version: null }
  if (reply.exitCode !== 0 || !gitVersionOf(reply.stdout)) return { state: 'unusable', file, version: null }
  const version = /^git version (\S+)/m.exec(reply.stdout)?.[1] ?? null
  return { state: gitVersionSuffices(reply.stdout) ? 'ready' : 'too-old', file, version }
}

/** Ein Prüfstand für alle Fenster, stille Befehle und das sichtbare Git-Terminal.
 * Nur die Versionsabfrage darf auch bei zu altem Git laufen. Eine veraltete
 * Antwort darf nach einer erneuten Prüfung keine Freigabe erteilen. */
export function withRequiredGit(host: HostPlatform): HostPlatform {
  let latest: Promise<GitInstallation> | undefined
  let current: GitInstallation | undefined
  let checking = false
  const listeners = new Set<(status: GitInstallation) => void>()
  function update(next: GitInstallation) {
    const previous = current
    current = next
    if (previous && (previous.state !== next.state || previous.version !== next.version || previous.file !== next.file))
      for (const listener of listeners) listener(next)
  }
  function check(refresh = false): Promise<GitInstallation> {
    if (latest && !refresh) return latest
    checking = true
    let file: string | null = null
    const request = host
      .runGit(['--version'], {
        timeoutMs: 10000,
        refresh,
        inspect: (path) => {
          file = path
        }
      })
      .then(
        (run) => describeGit(run, file),
        () => describeGit({ reason: 'failed' }, file)
      )
    const published: Promise<GitInstallation> = request.then((result) => {
      if (latest !== published) return check()
      checking = false
      update(result)
      return result
    })
    latest = published
    return published
  }
  function missing(checked: GitInstallation) {
    if (!checking && current === checked) {
      const next: GitInstallation = { file: null, version: null, state: 'missing' }
      latest = Promise.resolve(next)
      update(next)
    }
  }
  return {
    ...host,
    gitSupport: {
      check,
      ready: () => !checking && current?.state === 'ready',
      onChange(listener) {
        listeners.add(listener)
        return {
          dispose() {
            listeners.delete(listener)
          }
        }
      }
    },
    async runGit(args, options) {
      const checked = await check()
      if (checked !== current) return { reason: 'refused' }
      if (args.length === 1 && args[0] === '--version' && checked.version)
        return { exitCode: 0, stdout: 'git version ' + checked.version + '\n', stderr: '' }
      if (checked.state !== 'ready') return { reason: 'missing' }
      const result = await host.runGit(args, { ...options, ...(checked.file && { expectedFile: checked.file }) })
      if ('reason' in result && result.reason === 'missing') missing(checked)
      return result
    },
    async gitTerminal() {
      const checked = await check()
      if (checked.state !== 'ready') return
      const command = await host.gitTerminal()
      if (current !== checked) return
      if (!command || command.file !== checked.file) {
        missing(checked)
        return
      }
      return command
    }
  }
}
