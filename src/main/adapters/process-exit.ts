import * as v from 'valibot'

/** Eine wiederverwendete PID oder verweigerter Zugriff sind kein Endnachweis. */
export function processExited(pid: number) {
  if (!Number.isSafeInteger(pid) || pid <= 0 || pid > 0x7fffffff) return false
  try {
    process.kill(pid, 0)
    return false
  } catch (error) {
    return v.is(v.object({ code: v.literal('ESRCH') }), error)
  }
}
