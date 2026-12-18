import { processExited } from '../../process-exit'

/** Beim Exit des Helfers kann Windows noch dabei sein, seine Jobs abzubauen.
 * Jeder bestätigte Job bekommt seinen eigenen Nachweis. Fristen geben nie frei. */
export function helperExits() {
  const waiting = new Set<() => void>()
  function observe(pid: number, finish: (confirmed: boolean) => void) {
    let interval = 20
    let timer: ReturnType<typeof setTimeout> | undefined
    const cancel = () => {
      clearTimeout(timer)
      waiting.delete(cancel)
      finish(false)
    }
    function probe() {
      if (!waiting.has(cancel)) return
      if (processExited(pid)) {
        waiting.delete(cancel)
        finish(true)
        return
      }
      timer = setTimeout(probe, interval)
      timer.unref()
      interval = Math.min(1000, interval * 2)
    }
    waiting.add(cancel)
    probe()
  }
  function shutdown() {
    for (const cancel of [...waiting]) cancel()
  }
  return { observe, shutdown }
}
