/** Prozessbeleg für das Klären einer alten Session, mit kontrollierter Eskalation je System. */
import { platformStart, systemLibrary } from './process-start'
import { previousJobs } from './node-pty/win32/previous'
import { readFileSync } from 'node:fs'
import type { TurnProcess } from '../ports/session-file'
import { platform } from './platform'
import { sessionEnding } from './node-pty/session-ending'
import { psProcesses, type ProcessTable, type UnixProcesses } from './node-pty/process-tree'
import { processExited } from './process-exit'

/** Feld 22 aus proc_pid_stat(5). Der Name davor darf selbst Leerzeichen und Klammern enthalten. */
export function startTick(stat: string): string | undefined {
  const end = stat.lastIndexOf(') ')
  if (end < 0) return
  const ticks = stat.slice(end + 2).split(' ')[19]
  return ticks && /^\d+$/.test(ticks) ? ticks : undefined
}

/** Nur ein Startwert aus demselben Zeitmaß ist vergleichbar. Die Tickfolge beginnt bei jedem Boot neu. */
function startOf(pid: number, expected?: string): string | undefined {
  if (!Number.isSafeInteger(pid) || pid <= 0 || pid > 0x7fffffff) return
  if (platform.id !== 'linux') return platformStart(pid, platform.id, expected)
  try {
    const boot = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()
    const ticks = startTick(readFileSync(`/proc/${pid}/stat`, 'utf8'))
    if (ticks && boot) return boot + ':' + ticks
  } catch {
    // Fremde Prozesse sind auf manchen Systemen absichtlich unsichtbar.
  }
}

function sameTerminal(pid: number, stamp: string) {
  return pid > 1 && pid !== process.pid && !!stamp && startOf(pid) === stamp
}

/** Felder ab dem Prozesszustand aus proc_pid_stat(5). Das zweite Feld
 * kann selbst Klammern enthalten. Unlesbar bedeutet nie beendet. */
function linuxFields(pid: number) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
    const end = stat.lastIndexOf(') ')
    if (end > 0 && stat.startsWith(pid + ' (') && startTick(stat)) return stat.slice(end + 2).split(' ')
  } catch {
    return undefined
  }
}

/** Ein Zombie kann bis zum Abholen durch PID 1 sichtbar bleiben. Der Hauptfaden
 * allein kann aber bereits Z melden, während andere Fäden noch laufen. */
function zombie(pid: number) {
  if (platform.id !== 'linux') return false
  const fields = linuxFields(pid)
  // linuxFields beginnt mit Feld 3 (state), Feld 20 ist num_threads.
  return fields?.[0] === 'Z' && fields[17] === '1'
}

function exited(pid: number) {
  return processExited(pid) || zombie(pid)
}

/** Die PID der gespeicherten PTY muss ohne steuerndes Terminal sowohl die
 * Sitzung als auch die Prozessgruppe führen. Ein beliebiger Gruppenleiter genügt nicht. */
function leadsSession(pid: number) {
  try {
    if (platform.id === 'darwin') {
      const system = systemLibrary('/usr/lib/libSystem.B.dylib')
      return system.func('int getsid(int)')(pid) === pid && system.func('int getpgid(int)')(pid) === pid
    }
    const fields = linuxFields(pid)
    return fields?.[2] === String(pid) && fields[3] === String(pid)
  } catch {
    return false
  }
}

function replaced(pid: number, stamp: string) {
  const now = startOf(pid)
  return now !== undefined && now !== stamp
}

/**
 * macOS kann nach dem Abriss weiter den alten Terminalnamen anzeigen.
 * Ein lebendes Mitglied belegt Gruppe und Sitzung auch nach Ende des Gruppenleiters.
 * Ohne Beleg bleibt die Gruppe unter Beobachtung, bekommt aber kein Signal.
 */
function darwinGroup(session: number) {
  try {
    const system = systemLibrary('/usr/lib/libSystem.B.dylib')
    const sid = system.func('int getsid(int)')
    const pgid = system.func('int getpgid(int)')
    return (rows: ProcessTable, group: number) => {
      for (const row of rows) {
        if (row.pgid !== group) continue
        try {
          const owner: unknown = sid(row.pid)
          if (typeof owner === 'number' && owner > 0 && pgid(row.pid) === group) return owner === session
        } catch {
          // Ein anderes Mitglied kann die Gruppe noch belegen.
        }
      }
      return undefined
    }
  } catch {
    return () => undefined
  }
}

/** Nach SIGHUP kann die PTY fehlen. Dann bleibt nur ihre eigene Gruppe
 * erreichbar, auch wenn zwischen Anfrage und Eskalation wieder ein TTY auftaucht. */
function previousGroup(system: UnixProcesses, rows: ProcessTable | undefined, pid: number, stamp: string) {
  const root = rows?.find((row) => row.pid === pid)
  if (root?.pgid !== pid) return
  const detached = ['?', '??', '-'].includes(root.tty)
  const check = platform.id === 'darwin' ? darwinGroup(pid) : undefined
  const needsLeader = detached || !!check
  if (needsLeader && !leadsSession(pid)) return
  const own = {
    ...system,
    async snapshot() {
      const current = await system.snapshot()
      // Die PID einer noch lebenden Gruppe kann der Kernel nicht neu vergeben.
      if (replaced(pid, stamp)) return []
      return current?.filter((row) => row.pgid === pid && !zombie(row.pid))
    }
  }
  const valid = () => processExited(pid) || ((!needsLeader || leadsSession(pid)) && startOf(pid) === stamp)
  return { system: detached ? own : system, detached, valid, check }
}

export function turnProcess(): TurnProcess {
  const own = startOf(process.pid)
  return {
    pid: process.pid,
    startedAt: performance.timeOrigin,
    startOf: (pid, expected) => (pid === process.pid ? own : startOf(pid, expected)),
    exited,
    ...(platform.id === 'win32' ? previousJobs() : previousUnix())
  }
}

function previousUnix(): Pick<TurnProcess, 'stopTerminal' | 'terminalPending'> {
  const pending = new Map<string, { ending: ReturnType<typeof sessionEnding>; watching: boolean; detached: boolean }>()
  function terminalPending(pid: number, stamp: string) {
    const key = pid + ':' + stamp
    const handle = pending.get(key)
    if (!handle) return false
    const changed = replaced(pid, stamp)
    if (handle.detached && changed) {
      pending.delete(key)
      return false
    }
    if (!handle.watching && (exited(pid) || changed)) {
      handle.watching = true
      void handle.ending.exited(() => pending.delete(key))
    }
    return true
  }
  return {
    terminalPending,
    async stopTerminal(pid, stamp, force) {
      const key = pid + ':' + stamp
      const previous = pending.get(key)
      if (previous) {
        if (!(await previous.ending.started)) return false
        return force ? previous.ending.force() : true
      }
      if (force) return false
      if (!sameTerminal(pid, stamp)) return false
      const system = psProcesses()
      const rows = await system.snapshot()
      // Nach einem Absturz muss es noch dieselbe eigene Terminalgruppe sein.
      const group = previousGroup(system, rows, pid, stamp)
      if (!group || startOf(pid) !== stamp) return false
      if (pending.has(key)) return false
      const ending = sessionEnding(pid, group.system, rows, group.valid, group.check)
      pending.set(key, { ending, detached: group.detached, watching: false })
      // Die letzte Prüfung vor SIGHUP kann den Auftrag noch verwerfen.
      const sent = await ending.started
      if (!sent) pending.delete(key)
      return sent
    }
  }
}
