/** Prozessstart ohne Shell und Prozessliste. Das Betriebssystem liefert auch bei erneut vergebener
 * PID einen eigenen Wert für den neuen Prozess. Linux liest weiter die Tickfolge aus procfs. */
import { createRequire } from 'node:module'
import type { LibraryHandle } from 'koffi'

/** Erst beim ersten Zugriff laden. Ohne das passende native Modul fehlt der Nachweis. */
export function systemLibrary(
  path: 'kernel32.dll' | '/usr/lib/libproc.dylib' | '/usr/lib/libSystem.B.dylib'
): LibraryHandle {
  const { load } = createRequire(import.meta.url)('koffi') as typeof import('koffi')
  return load(path)
}

function macStart() {
  const info = systemLibrary('/usr/lib/libproc.dylib').func('int proc_pidinfo(int, int, uint64_t, void *, int)')
  return (pid: number) => {
    // sys/proc_info.h, PROC_PIDTBSDINFO (3): auf beiden 64-Bit-Architekturen stehen
    // pbi_pid bei 12 und pbi_start_tvsec, pbi_start_tvusec am Ende von proc_bsdinfo.
    const data = Buffer.alloc(136)
    if (info(pid, 3, 0, data, data.length) !== data.length || data.readUInt32LE(12) !== pid) return
    const seconds = data.readBigUInt64LE(120)
    const micros = data.readBigUInt64LE(128)
    if (seconds && micros < 1_000_000n) return 'darwin:' + (seconds * 1_000_000n + micros)
  }
}

function windowsStart() {
  const kernel = systemLibrary('kernel32.dll')
  const open = kernel.func('void *OpenProcess(uint32_t, int, uint32_t)')
  const times = kernel.func('int GetProcessTimes(void *, void *, void *, void *, void *)')
  const wait = kernel.func('uint32_t WaitForSingleObject(void *, uint32_t)')
  const close = kernel.func('int CloseHandle(void *)')
  return (pid: number) => {
    const handle: unknown = open(0x101000, 0, pid) // SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION
    if (!handle) return
    try {
      const file = Buffer.alloc(8)
      if (!times(handle, file, Buffer.alloc(8), Buffer.alloc(8), Buffer.alloc(8))) return
      // Ein offener Handle hält auch nach dem Ende die Startzeit lesbar.
      // Nur WAIT_TIMEOUT bei Wartezeit null belegt einen noch laufenden Prozess.
      if (wait(handle, 0) !== 258) return
      const start = file.readBigUInt64LE()
      if (start) return 'win32:' + start
    } finally {
      close(handle)
    }
  }
}

const terminals = new Map<number, string>()
/** Nur der Helfer mit dem Job-Handle kennt beim Start die Rückleitung zu genau diesem Terminal. */
export function rememberTerminal(pid: number, stamp: string) {
  terminals.set(pid, stamp)
  return () => {
    if (terminals.get(pid) === stamp) terminals.delete(pid)
  }
}

let mac: ReturnType<typeof macStart> | undefined
let windows: ReturnType<typeof windowsStart> | undefined
export function platformStart(pid: number, system: 'win32' | 'darwin', expected?: string) {
  try {
    if (system === 'darwin') return (mac ??= macStart())(pid)
    const start = (windows ??= windowsStart())(pid)
    const saved = expected ?? terminals.get(pid)
    return start && saved?.startsWith(start + ':') ? saved : start
  } catch {
    return undefined
  }
}
