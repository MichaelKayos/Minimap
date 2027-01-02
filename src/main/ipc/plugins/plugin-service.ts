/**
 * Ein PluginService je Profil. Der Kern meldet nutzbare Haupt-Teile, der Host seine aktuelle
 * Besetzung und erfolgreiche Starts. Eine Abfrage startet keinen Code. Die Instanzkennung
 * trennt Ordner, die Verbindung trennt aufeinanderfolgende Läufe desselben Hosts.
 */
import { corePlugins } from '../../../shared/plugins'
import type { Plugin } from '../../../shared/plugins/define'
import type { FailureReason } from '../../../shared/plugins/failure'
import { isSwitchedOff } from '../../../shared/plugins/order'
import type { Settings } from '../../settings'
import type { WindowConnection } from '../../ports/connection'
import type { MainPart } from './user-extensions'
import type { PluginLifecycle } from '../../../shared/plugins/lifecycle'

type Instance = Pick<MainPart, 'key' | 'id'>

export type PluginService = ReturnType<typeof createPluginService>
type CoreRow = { id: string; lifecycle: PluginLifecycle }

export function createPluginService(
  changed: (part: Instance, state: PluginLifecycle) => void,
  refresh: () => void,
  notifyCore?: (rows: CoreRow[]) => void
) {
  let coreRows: CoreRow[] = []
  let failures: ReadonlyMap<string, FailureReason> = new Map()
  const coreLifecycle = () => coreRows.map((row) => ({ ...row }))
  let available: readonly string[] = []
  let present = new Map<string, Instance>()
  const active = new Set<string>()

  function core(
    ids: readonly string[],
    started: ReadonlySet<string> = new Set(),
    failed: ReadonlyMap<string, FailureReason> = new Map()
  ): void {
    const changedSet = ids.length !== available.length || ids.some((id, i) => available[i] !== id)
    const rows: CoreRow[] = ids.map((id) => ({ id, lifecycle: started.has(id) ? 'active' : 'ready' }))
    const changedFailure =
      failures.size !== failed.size || [...failed].some(([id, reason]) => failures.get(id) !== reason)
    if (!changedSet && !changedFailure && rows.every((row, i) => row.lifecycle === coreRows[i]?.lifecycle)) return
    available = [...ids]
    failures = new Map(failed)
    coreRows = rows
    notifyCore?.(coreLifecycle())
    if (changedSet) refresh()
  }

  function parts(next: readonly Instance[]): void {
    const before = present
    present = new Map(next.map((part) => [part.key, part]))
    for (const [key, part] of before) {
      if (present.has(key)) continue
      active.delete(key)
      changed(part, 'registered')
    }
    for (const part of next) if (!before.has(part.key)) changed(part, 'ready')
  }

  function activated(key: string): void {
    const part = present.get(key)
    if (!part || active.has(key)) return
    active.add(key)
    changed(part, 'active')
  }

  function lifecycle(key: string): PluginLifecycle {
    if (!present.has(key)) return 'registered'
    return active.has(key) ? 'active' : 'ready'
  }

  return {
    reports: { core, parts, activated },
    read: { core: () => available, coreLifecycle, coreFailures: () => new Map(failures), lifecycle }
  }
}

interface SwitchParts {
  settings: Pick<Settings, 'get' | 'change'>
  mayDisable(id: string, sender: WindowConnection): Promise<boolean>
  selected(id: string, sender: WindowConnection): string | undefined
  failed(id: string): boolean
}

type SwitchRequest = { id: string; action: 'enable' | 'disable' | 'retry' }

/** Die Schreibseite des Profils. Nur ein Fenster darf während einer Rückfrage schalten. */
export function createPluginCommands({ settings, mayDisable, selected, failed }: SwitchParts) {
  let pending = false
  const core: readonly Plugin[] = corePlugins
  const current = () => settings.get('pluginSwitches')
  function write(id: string, value: 'on' | 'off', sender: WindowConnection) {
    settings.change({ key: 'pluginSwitches', value: { ...current(), [id]: value } }, sender)
    return current()[id] === value
  }
  function switchable({ id, action }: SwitchRequest, sender: WindowConnection): string | undefined {
    if (sender.isClosed() || (action === 'retry' && !failed(id))) return undefined
    const plugin = core.find((one) => one.id === id)
    if (plugin?.switch === 'fixed') return undefined
    return plugin?.id ?? selected(id, sender)
  }

  async function switchPlugin(request: SwitchRequest, sender: WindowConnection): Promise<boolean> {
    if (pending) return false
    const instance = switchable(request, sender)
    if (!instance) return false
    const { id, action } = request
    if (action === 'enable') return write(id, 'on', sender)
    if (isSwitchedOff(id, core, current())) return action === 'disable'
    pending = true
    try {
      if (!(await mayDisable(id, sender))) return false
      if (switchable(request, sender) !== instance) return false
      if (!write(id, 'off', sender)) return false
      return action === 'disable' || write(id, 'on', sender)
    } finally {
      pending = false
    }
  }
  return { switchPlugin }
}
