import type { ImportItem } from '../../../shared/outside-import'
import type { HostPlatform } from '../../ports/host-platform'

/** Auch künftige Ziele mit den Regeln des Projekts prüfen. Git erhält nur relative Pfade. */
export function importGit(platform: Pick<HostPlatform, 'runGit'>) {
  return async (env: string, items: ImportItem[], signal: AbortSignal) => {
    const candidates = items.filter(
      (item) => !item.directory && item.conflict !== 'blocked' && !/[\n\r]/.test(item.target)
    )
    let batch: ImportItem[] = []
    let length = 0
    for (const item of candidates) {
      if (signal.aborted) return
      if (length + item.target.length > 12000 && batch.length) {
        await inspect(platform, env, batch, signal)
        batch = []
        length = 0
      }
      length += item.target.length + 3
      batch.push(item)
    }
    if (batch.length && !signal.aborted) await inspect(platform, env, batch, signal)
  }
}

async function inspect(platform: Pick<HostPlatform, 'runGit'>, cwd: string, items: ImportItem[], signal: AbortSignal) {
  const paths = items.map((item) => './' + item.target)
  const read = (...args: string[]) =>
    platform.runGit(
      ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false', ...args, '--', ...paths],
      { cwd, signal, timeoutMs: 10000 }
    )
  const tracked = await read('--literal-pathspecs', 'ls-files', '--cached', '-z')
  if ('reason' in tracked || tracked.exitCode !== 0) return
  const ignored = await read('check-ignore')
  if ('reason' in ignored || ![0, 1].includes(ignored.exitCode)) return
  const indexed = new Set(tracked.stdout.split('\0'))
  const excluded = new Set(ignored.stdout.split(/\r?\n/).map((path) => path.replace(/^\.\//, '')))
  for (const item of items)
    item.git = indexed.has(item.target) ? 'tracked' : excluded.has(item.target) ? 'ignored' : 'new'
}
