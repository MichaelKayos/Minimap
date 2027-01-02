/** Ein echtes Kind, keine Shell. Ein anderer Start zur selben PID ist wie eine
 * wiedervergebene PID zu behandeln und darf nie zum Stopp des Kindes führen. */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { expect, it } from 'vitest'
import { turnProcess } from '@src/main/adapters/turn-process'

it('erkennt die Startzeit über Registerwechsel und schützt den neuen Prozess an einer alten PID', async () => {
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30_000)'], { stdio: 'ignore', windowsHide: true })
  try {
    await once(child, 'spawn')
    const pid = child.pid!
    const stamp = turnProcess().startOf!(pid)
    expect(stamp).toBeTruthy()
    if (process.platform === 'win32') expect(stamp).toMatch(/^win32:\d+$/)
    if (process.platform === 'darwin') expect(stamp).toMatch(/^darwin:\d+$/)
    const next = turnProcess()
    expect(next.startOf!(pid, stamp)).toBe(stamp)
    const old = stamp!.replace(/\d+$/, (time) => String(BigInt(time) - 1n))
    expect(next.startOf!(pid, old)).not.toBe(old)
    expect(await next.stopTerminal!(pid, old, false)).toBe(false)
    expect(await next.stopTerminal!(pid, old, true)).toBe(false)
    expect(next.exited(pid)).toBe(false)
    const done = once(child, 'exit')
    child.kill()
    await done
    expect(next.startOf!(pid)).not.toBe(stamp)
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill()
  }
})
