/**
 * Adapter zum Port `ports/setup-shell.ts`: ein Befehl der Vorbereitung in der
 * Shell des Systems. Unter Windows `cmd.exe /d /s /c`, beendet mit `taskkill /T`
 * (sonst liefe `npm` unter dem beendeten `cmd.exe` weiter); unter macOS und
 * Linux `/bin/sh -c` in eigener Prozessgruppe, beendet als Gruppe. Der PATH
 * kommt unter macOS und Linux aus der Login-Shell (aus dem Finder gestartet
 * kennt die App nur /usr/bin), wie bei Claude Code.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import type { HostPlatform } from '../../ports/host-platform'
import type { SetupRun, SetupShell } from '../../ports/setup-shell'
import { spawnFailure } from '../../../shared/util/spawn-failure'

type Environment = Record<string, string | undefined>

/** So lange wartet ein Abbruch höchstens darauf, dass der Befehl zu ist. */
const STOP_GRACE_MS = 5_000

/** Wie der Befehl startet; im Test ersetzbar. */
interface ShellLaunch {
  file: string
  args: string[]
  windowsVerbatimArguments: boolean
  detached: boolean
}

/** Die Shell des Systems für `command`. */
export function shellLaunch(id: HostPlatform['id'], command: string, comSpec: string | undefined): ShellLaunch {
  if (id === 'win32') {
    // `/s` und die äußeren Anführungszeichen: `cmd.exe` liest den Befehl genau so, wie er dasteht.
    return {
      file: comSpec ?? 'cmd.exe',
      args: ['/d', '/s', '/c', `"${command}"`],
      windowsVerbatimArguments: true,
      detached: false
    }
  }
  return { file: '/bin/sh', args: ['-c', command], windowsVerbatimArguments: false, detached: true }
}

/** Beendet den Befehl samt allem, was er startete. */
function killTree(id: HostPlatform['id'], child: ChildProcess): void {
  if (child.pid === undefined) return
  try {
    if (id === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on(
        'error',
        () => child.kill()
      )
    } else process.kill(-child.pid, 'SIGKILL')
  } catch {
    // Schon beendet.
  }
}

/** Die Umgebung des Benutzers, unter macOS und Linux mit dem PATH der Login-Shell, dazu `extra`. */
export function setupEnvironment(base: Environment, loginPath: string | undefined, extra: Record<string, string>) {
  return { ...base, ...(loginPath ? { PATH: loginPath } : {}), ...extra }
}

export function setupShellOn(platform: Pick<HostPlatform, 'id' | 'shellVariables'>): SetupShell {
  let loginPath: Promise<string | undefined> | undefined
  const pathOfLoginShell = (): Promise<string | undefined> => {
    if (platform.id === 'win32') return Promise.resolve(undefined)
    loginPath ??= platform.shellVariables(['PATH']).then(
      (found) => found.PATH,
      () => undefined
    )
    return loginPath
  }
  return {
    async run(command, { cwd, env, timeoutMs, signal, output, waitForClose, canLaunch }) {
      if (signal?.aborted) return { reason: 'cancelled' }
      const environment = setupEnvironment(process.env, await pathOfLoginShell(), { ...env })
      if (signal?.aborted) return { reason: 'cancelled' }
      if (canLaunch && (!(await canLaunch()) || signal?.aborted)) return { reason: 'cancelled' }
      const launch = shellLaunch(platform.id, command, process.env['ComSpec'])
      return new Promise<SetupRun>((resolve) => {
        let settled = false
        let child: ChildProcess
        const finish = (run: SetupRun): void => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          signal?.removeEventListener('abort', cancel)
          resolve(run)
        }
        let stopped: 'timeout' | 'cancelled' | undefined
        // Die Vorbereitung wartet begrenzt. Ein Workflow hält den Worktree bis zum Prozessende.
        const stop = (reason: 'timeout' | 'cancelled'): void => {
          if (stopped) return
          stopped = reason
          killTree(platform.id, child)
          if (!waitForClose) setTimeout(() => finish({ reason }), STOP_GRACE_MS).unref()
        }
        const cancel = (): void => stop('cancelled')
        try {
          child = spawn(launch.file, launch.args, {
            cwd,
            env: environment,
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true,
            windowsVerbatimArguments: launch.windowsVerbatimArguments,
            detached: launch.detached
          })
        } catch {
          resolve({ reason: 'missing' })
          return
        }
        const timer = setTimeout(() => stop('timeout'), timeoutMs)
        signal?.addEventListener('abort', cancel, { once: true })
        child.stdout?.setEncoding('utf8').on('data', output)
        child.stderr?.setEncoding('utf8').on('data', output)
        child.on('error', (error: NodeJS.ErrnoException) => {
          if (!waitForClose || child.pid === undefined) finish({ reason: spawnFailure(error) })
        })
        child.on('close', (exitCode) => {
          if (stopped) finish({ reason: stopped })
          else finish(exitCode === null ? { reason: 'failed' } : { exitCode })
        })
      })
    }
  }
}
