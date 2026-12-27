import { registrationSources } from '../../../shared/registration'
import type { StudioInventory } from '../../../shared/studio/inventory'
import type { productModel } from '../../../shared/i18n/de/product-model'

type Labels = typeof productModel.activity
type Watcher = StudioInventory['watchers'][number]
interface InventoryEntry {
  key: string
  name: string
  kind: string
  state: string
  group: 'providers' | 'instances' | 'watchers' | (typeof registrationSources)[keyof typeof registrationSources]['kind']
  registration?: StudioInventory['registrations'][number]
  unassigned?: boolean
  activeCount?: number
  condition?: string
  watcher?: Watcher
}

const owner = (name: string, labels: Labels) => (!name || name === 'unknown' ? labels.unknown : name)

function watcherState(row: Watcher, labels: Labels) {
  if (row.ended !== undefined) return labels.closed
  if (row.last?.kind === 'error') return labels.error
  return row.hub === undefined ? labels.pending : labels.attached
}

type Registration = StudioInventory['registrations'][number]
function registrationInfo(source: Registration['source'], labels: Labels) {
  if (typeof source === 'string') {
    const { owner, kind } = registrationSources[source]
    return {
      owner,
      kind,
      key: source,
      name: labels.sources[source],
      label: labels.owners[owner],
      condition: labels.filters[source]
    }
  }
  const key = source.owner + '.' + source.name
  return {
    owner: 'plugin:' + source.owner,
    kind: source.kind,
    key,
    name: key,
    label: source.owner,
    condition: source.interval === undefined ? labels.environment : labels.interval(source.interval)
  }
}

export function inventoryEntries(data: StudioInventory, labels: Labels): InventoryEntry[] {
  const counts = new Map<string, number>()
  function count(owner: string, ended?: number) {
    if (ended === undefined) counts.set(owner, (counts.get(owner) ?? 0) + 1)
  }
  for (const row of data.watchers) count(row.owner, row.ended)
  for (const row of data.registrations) count(registrationInfo(row.source, labels).owner, row.ended)
  return [
    ...data.providers.map(({ id, availability }): InventoryEntry => ({
      key: 'provider:' + id,
      name: id,
      kind: labels.provider,
      state: labels[availability],
      group: 'providers'
    })),
    {
      key: 'host',
      name: labels.host,
      kind: labels.provider,
      state: data.host ? labels.registered : labels.unavailable,
      group: 'providers'
    },
    ...data.instances.map(({ instance, owner: name, kind, state }): InventoryEntry => ({
      key: 'run:' + instance,
      name: owner(name, labels),
      kind: labels[kind],
      state: labels[state],
      group: 'instances'
    })),
    ...data.registrations.map((registration): InventoryEntry => {
      const { kind, owner, key, name, label, condition } = registrationInfo(registration.source, labels)
      return {
        key: key + ':' + registration.id,
        name,
        condition,
        kind: label,
        group: kind,
        activeCount: counts.get(owner) ?? 0,
        state: registration.ended === undefined ? labels.attached : labels.closed,
        registration
      }
    }),
    ...data.watchers.map((watcher): InventoryEntry => ({
      key: 'watch:' + watcher.id,
      name: owner(watcher.owner, labels),
      kind: watcher.hub === undefined ? labels.consumer : labels.watcher + ' ' + watcher.hub,
      state: watcherState(watcher, labels),
      group: 'watchers',
      unassigned: !watcher.owner || watcher.owner === 'unknown',
      ...(watcher.owner && watcher.owner !== 'unknown' && { activeCount: counts.get(watcher.owner) ?? 0 }),
      watcher
    }))
  ]
}

/** Nur aktive Verbraucher derselben Momentaufnahme und derselben Quelle. */
export function otherConsumers(watchers: Watcher[], current: Watcher, labels: Labels) {
  if (current.hub === undefined || current.ended !== undefined) return []
  return watchers
    .filter((row) => row.id !== current.id && row.hub === current.hub && row.ended === undefined)
    .map((row) => owner(row.owner, labels) + ' · ' + row.id)
}
