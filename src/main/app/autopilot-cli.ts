import { statusLine } from './autopilot-status'
import { commandAccount } from './autopilot-account'
import { inspectStart, exitCodes } from './autopilot-check'
import { realpath, stat } from 'node:fs/promises'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { pathPlatformFor } from '../../shared/path-containment'
import { createAppFiles } from '../host'
import { createSettings } from '../settings'
import { createLanguage } from '../i18n'
import { folderLog } from '../diagnostics'
import type { AppShell } from '../ports/app-shell'
import type { AppIpcEvent } from '../ipc/sender'
import type { Disposable } from '../ports/disposable'
import { composeHeadless } from './compose'
import { callSettings } from './call-settings'
import type { AppParts } from './app-parts'
import { parseCommand, commandConfig } from './autopilot-command'
import { eventLine, reportRuns, type CommandEvent } from './autopilot-report'

async function directory(folder: string): Promise<AbsolutePath | undefined> {
  try {
    const path = await realpath(folder)
    return (await stat(path)).isDirectory() ? v.parse(v.pipe(v.string(), v.brand('AbsolutePath')), path) : undefined
  } catch {
    return undefined
  }
}

export function foreground(
  signals: Pick<import('node:events').EventEmitter, 'once' | 'off'>,
  start: (finish: (code: number) => void) => Disposable
) {
  let cleanupAfter: () => void = () => {}
  return new Promise<number>((resolve) => {
    function stop() {
      resolve(0)
    }
    signals.once('SIGINT', stop)
    signals.once('SIGTERM', stop)
    let service: Disposable
    try {
      service = start(resolve)
    } catch {
      resolve(1)
    }
    // Auch ein synchron abgelehnter Start hat vor dem Abbau sein Ergebnis geliefert.
    function cleanup() {
      signals.off('SIGINT', stop)
      signals.off('SIGTERM', stop)
      service?.dispose()
    }
    cleanupAfter = cleanup
  }).finally(() => cleanupAfter())
}

export async function autopilotCommand(
  parts: AppParts,
  shell: AppShell<AppIpcEvent>,
  args: readonly string[],
  line: (text: string) => void
): Promise<number> {
  const command = parseCommand(args)
  const emit = (event: CommandEvent) => line(eventLine(event, args.includes('--json')))
  const appFiles = createAppFiles(shell.info())
  const log = folderLog(appFiles.logFolder(), { stdout: false })
  const profile = parts.profile(appFiles.file, log, pathPlatformFor(parts.platform.id))
  const settings = createSettings({ store: profile.settings, broadcast: () => {}, log })
  createLanguage(settings, () => shell.preferredLanguages(), parts.fixedLanguage).useChosenLanguage()
  if ('reason' in command) {
    emit({ event: 'invalid' })
    return 2
  }
  const root = await directory(command.folder)
  if (!root) {
    emit({ event: 'unavailable' })
    return 1
  }
  const store = profile.autopilot.store
  const config = commandConfig(command, store.config(root))
  const runs = profile.autopilot.runs.runs(root)
  if (command.status) {
    const locks = parts.autopilotLocks?.(appFiles.file('autopilot-locks'))
    try {
      line(statusLine(root, config, runs, locks, command.json))
    } finally {
      locks?.dispose()
    }
    return 0
  }
  const search = parts.agentPrograms(appFiles)
  const { programs, stored } = callSettings(profile.calls, search, log, () => settings)
  const account = commandAccount(parts, profile, root, log)
  const locks = appFiles.file('autopilot-locks')
  const problem = await inspectStart(parts, root, locks, log, { programs, stored }, account)
  if (problem) {
    emit(problem)
    return exitCodes[problem.event]
  }
  if (command.check) {
    emit({ event: 'ready' })
    return 0
  }
  const changed = reportRuns(runs, emit)
  const result = await foreground(process, (finish) =>
    composeHeadless(parts, shell, {
      root,
      config,
      changed,
      synced: (event) => emit({ event }),
      ready() {
        if (command.save) store.saveConfig(root, config)
        emit({ event: 'ready' })
      },
      failed(event) {
        emit({ event })
        finish(event === 'locked' ? 8 : 1)
      }
    })
  )
  if (!result) emit({ event: 'stopped' })
  return result
}
