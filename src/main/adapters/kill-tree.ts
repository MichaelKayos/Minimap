import { spawn, type ChildProcess } from 'node:child_process'
import { win32 } from 'node:path'
import type { PlatformId } from '../ports/host-platform'

/**
 * Beendet einen Prozess samt allem, was er startete (Vorbereitung eines Worktrees, `az`): unter Windows mit `taskkill /T`
 * aus dem Systemordner, nie über den `PATH`; sonst als Prozessgruppe, der Start braucht dafür `detached`.
 */
export function killTree(system: PlatformId, child: ChildProcess, systemRoot = process.env['SystemRoot']): void {
  if (child.pid === undefined) return
  try {
    if (system !== 'win32') process.kill(-child.pid, 'SIGKILL')
    else
      spawn(
        win32.join(systemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
        ['/pid', String(child.pid), '/T', '/F'],
        { windowsHide: true, stdio: 'ignore' }
      ).on('error', () => child.kill())
  } catch {
    // Schon beendet.
  }
}
