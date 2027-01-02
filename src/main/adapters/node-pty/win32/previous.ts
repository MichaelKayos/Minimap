/** Nach dem Neustart kennt nur der alte ConPTY-Helfer den Job und die Eingabeleitung.
 * Zwei lokale Windows-Ereignisse reichen für die beiden getrennten Nutzerentscheidungen.
 * Nie eine fremde Konsole übernehmen und nie ein Signal an eine PID schicken. */
import { randomUUID } from 'node:crypto'
import { platformStart, systemLibrary } from '../../process-start'

function bindings() {
  const kernel = systemLibrary('kernel32.dll')
  return {
    create: kernel.func('void *CreateEventW(void *, int, int, str16)'),
    open: kernel.func('void *OpenEventW(uint32_t, int, str16)'),
    set: kernel.func('int SetEvent(void *)'),
    wait: kernel.func('uint32_t WaitForSingleObject(void *, uint32_t)'),
    close: kernel.func('int CloseHandle(void *)')
  }
}
let api: ReturnType<typeof bindings> | undefined

function eventName(pid: number, stamp: string, force: boolean) {
  return `Local\\Minimap-${pid}-${stamp}-${force ? 'force' : 'stop'}`
}

/** Ein Zeitgeber im Helfer für alle Job-Objekte, im Hauptprozess keiner. */
const readers = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined
function poll(read: () => void) {
  readers.add(read)
  timer ??= setInterval(() => {
    for (const check of readers) check()
  }, 200).unref()
  return () => {
    readers.delete(read)
    if (!readers.size) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

function listen(pid: number, stamp: string, signal: (force: boolean) => void) {
  const events = (api ??= bindings())
  // Manual Reset: Solange noch Kinder am Job hängen, bleibt der Stopp auch
  // für einen erneut gestarteten Kern sichtbar, selbst wenn die Wurzel schon weg ist.
  const stop: unknown = events.create(null, 1, 0, eventName(pid, stamp, false))
  if (!stop) return
  const hard: unknown = events.create(null, 0, 0, eventName(pid, stamp, true))
  if (!hard) {
    events.close(stop)
    return
  }
  let asked = false
  const cancel = poll(() => {
    if (!asked && events.wait(stop, 0) === 0) {
      asked = true
      signal(false)
    } else if (events.wait(hard, 0) === 0 && asked) signal(true)
  })
  return {
    stamp,
    markStopped() {
      if (asked) return
      asked = true
      events.set(stop)
    },
    dispose() {
      cancel()
      events.close(hard)
      events.close(stop)
    }
  }
}

export function previousTerminal(pid: number, signal: (force: boolean) => void) {
  const start = platformStart(pid, 'win32')
  if (start) {
    try {
      return listen(pid, start + ':' + randomUUID(), signal)
    } catch {
      // Ohne Ereignisse bleibt das Terminal ausschließlich über den laufenden Helfer erreichbar.
    }
  }
}

/** Die Kennung stammt aus der Datei. Ohne exakt passenden Namen kann keine andere
 * Instanz den Job erreichen, auch nicht bei derselben PID nach deren Wiedervergabe. */
function event(pid: number, stamp: string, action: 'pending' | 'stop' | 'force') {
  if (!/^win32:\d{1,20}:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(stamp)) return false
  try {
    const events = (api ??= bindings())
    const access = action === 'pending' ? 0x100000 : 2 // SYNCHRONIZE bzw. EVENT_MODIFY_STATE
    const handle: unknown = events.open(access, 0, eventName(pid, stamp, action === 'force'))
    if (!handle) return false
    try {
      return action === 'pending' ? events.wait(handle, 0) === 0 : !!events.set(handle)
    } finally {
      events.close(handle)
    }
  } catch {
    return false
  }
}

export function previousJobs() {
  const confirmed = new Map<string, number>()
  return {
    terminalPending(pid: number, stamp: string) {
      if (event(pid, stamp, 'pending')) return true
      confirmed.delete(stamp)
      return false
    },
    async stopTerminal(pid: number, stamp: string, force: boolean) {
      if (pid <= 1 || pid === process.pid || !Number.isSafeInteger(pid) || pid > 0x7fffffff) return false
      if (force) return confirmed.get(stamp) === pid && event(pid, stamp, 'force')
      if (!event(pid, stamp, 'pending') && (platformStart(pid, 'win32', stamp) !== stamp || !event(pid, stamp, 'stop')))
        return false
      confirmed.set(stamp, pid)
      return true
    }
  }
}
