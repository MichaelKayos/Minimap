/** Eine direkte Session kann Kinder in anderen Prozessgruppen halten. Bis zu deren Ende
 * bleibt das Handle erreichbar. Ein späteres Force gilt nur noch den beobachteten Gruppen. */
import { killTargets, type UnixProcesses, type ProcessTable } from './process-tree'

export function sessionEnding(
  root: number,
  system: UnixProcesses,
  initial?: ProcessTable,
  valid: () => boolean = () => true,
  belongs?: (rows: ProcessTable, group: number) => boolean | undefined
) {
  let remaining: ReadonlySet<number> | undefined
  let stopped = false
  // Unbekannte Gruppen weiter beobachten, aber nur nachgewiesen eigene erreichen.
  function select(rows: ProcessTable, groups: readonly number[]) {
    const tracked = new Set<number>()
    const selected = groups.filter((group) => {
      const own = belongs ? belongs(rows, group) : true
      if (own !== false) tracked.add(group)
      return own === true
    })
    remaining = tracked
    return { groups: selected, pids: [] }
  }
  const started = (initial ? Promise.resolve(initial) : system.snapshot()).then((rows) => {
    if (!rows || stopped || !valid()) return false
    const targets = select(rows, killTargets(rows, root, 'session', system.self).groups)
    if (!targets.groups.length) return false
    system.kill(targets, 'SIGHUP')
    return true
  })
  function present(rows: ProcessTable) {
    return [...(remaining ?? [])].filter((group) => rows.some((row) => row.pgid === group))
  }
  async function force() {
    await started
    const rows = await system.snapshot()
    if (!rows || !valid()) return false
    const groups = stopped ? present(rows) : killTargets(rows, root, 'session', system.self).groups
    // Die Wurzel kann während der Abfrage enden. Früher belegte Jobs nur mit erneuter Sitzungsprüfung mitnehmen.
    const candidates = belongs && !stopped ? [...new Set([...groups, ...present(rows)])] : groups
    const targets = select(rows, candidates)
    if (!targets.groups.length) return false
    system.kill(targets)
    return true
  }
  async function exited(done: () => void) {
    stopped = true
    await started
    // Nach dem Ende der Wurzel nur die noch lebenden Gruppen weiter beobachten.
    while (remaining?.size) {
      const rows = await system.snapshot()
      if (rows) select(rows, present(rows))
      if (remaining?.size) await new Promise((resolve) => setTimeout(resolve, 300))
    }
    done()
  }
  return { started, force, exited }
}
