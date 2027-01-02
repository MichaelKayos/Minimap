/** Lesesicht für das Tor. Die Auswahl des Laders enthält nur Profil und angefragten Ordner. */
import type { PluginList } from '../../../shared/agent-api/operations/plugins'
import { instanceKeyOf, type UserExtension } from '../../../shared/extension-api/discover'
import { corePlugins } from '../../../shared/plugins'
import { CLI_NAME } from '../../../shared/plugins/define'
import type { FailureReason } from '../../../shared/plugins/failure'
import {
  isSwitchedOff,
  startOrder,
  switchedOff,
  switchedOrder,
  type PluginSwitches
} from '../../../shared/plugins/order'
import type { PluginService } from './plugin-service'

type Row = PluginList['plugins'][number]
type Read = PluginService['read']

function coreList(read: Read, switches: PluginSwitches): Row[] {
  const failures = read.coreFailures()
  const order = switchedOrder(corePlugins, switchedOff(corePlugins, switches), [...failures.keys()])
  const available = new Map(read.coreLifecycle().map(({ id, lifecycle }) => [id, lifecycle]))
  return corePlugins.map(({ id }) => {
    const state = order.states.get(id)?.state
    const reason = failures.get(id) ?? (state === 'ready' ? undefined : state)
    return { id, scope: 'core', lifecycle: available.get(id) ?? 'registered', ...(reason && { reason }) }
  })
}

function blocked(one: UserExtension, switches: PluginSwitches, failures: ReadonlyMap<string, FailureReason>) {
  if (one.state.kind === 'failed') return one.state.reason
  if (one.state.kind !== 'ready') return one.state.kind
  if (isSwitchedOff(one.id, corePlugins, switches)) return 'off'
  return failures.get(instanceKeyOf(one))
}

/** Das Profil darf keinen Anbieter aus einem Projekt verwenden. */
function group(
  list: UserExtension[],
  scope: 'profile' | 'project',
  present: readonly string[],
  read: Read,
  switches: PluginSwitches,
  failures: ReadonlyMap<string, FailureReason>
) {
  const rows: Row[] = list.map((one) => {
    const { id } = one
    const key = instanceKeyOf(one)
    const reason = blocked(one, switches, failures)
    const lifecycle =
      !reason && one.manifest?.main && (scope === 'profile' || one.scope) ? read.lifecycle(key) : 'registered'
    return { id, scope, lifecycle, ...(reason && { reason }) }
  })
  const nodes = list.flatMap(({ id, manifest }, i) => (rows[i]?.reason ? [] : [{ id, uses: manifest?.uses }]))
  const order = startOrder([...present.map((id) => ({ id })), ...nodes])
  for (const row of rows) {
    const state = order.states.get(row.id)?.state
    if (!row.reason && (state === 'needs' || state === 'cycle')) {
      row.reason = state
      row.lifecycle = 'registered'
    }
  }
  return { rows, available: order.start }
}

export function pluginList(
  read: Read,
  listed: UserExtension[],
  switches: PluginSwitches,
  failures: ReadonlyMap<string, FailureReason>
): PluginList {
  const valid = listed.filter(({ id, manifest }) => manifest?.id === id && id.length <= 64 && CLI_NAME.test(id))
  const profile = group(
    valid.filter((one) => one.place === 'user'),
    'profile',
    read.core(),
    read,
    switches,
    failures
  )
  const project = group(
    valid.filter((one) => one.place === 'folder'),
    'project',
    profile.available,
    read,
    switches,
    failures
  )
  return { plugins: [...coreList(read, switches), ...profile.rows, ...project.rows] }
}
