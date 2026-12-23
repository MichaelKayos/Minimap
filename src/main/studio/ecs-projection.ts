import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import {
  ecsObjectSchema,
  ecsPlacementSchema,
  ecsRevisionSchema,
  resolveEcsReference
} from '../../shared/studio/ecs-identity'
import type { createEcsRegistry } from '../../shared/studio/ecs-registry'
import type { Disposable } from '../ports/disposable'

const componentEnvelope = v.pipe(v.string(), v.parseJson(), v.object({ id: v.string() }))
const rowSchema = v.strictObject({
  ...ecsRevisionSchema.entries,
  raw: v.string(),
  targets: v.array(ecsPlacementSchema.entries.target)
})
type Row = v.InferOutput<typeof rowSchema>
type Registry = ReturnType<typeof createEcsRegistry>
type Identity = Row['object']
type Snapshot = { revision: number; rows: Row[] }
type Change = { revision: number; upsert: Row[]; remove: Identity[] }

// Interne Fachadapter je Komponente und Aufrufer. Eine Änderung ersetzt den ganzen
// Beitrag zum Objekt. Ein Lesen deckt mindestens alle zuvor gemeldeten Stände ab.
export interface ProjectionSource {
  component: string
  canRead(environment: AbsolutePath): boolean
  subscribe(environment: AbsolutePath, notify: (change: Change) => void): Disposable
  read(environment: AbsolutePath): Promise<Snapshot>
}

function key({ environment, type, id }: Identity) {
  return JSON.stringify([environment, type, id])
}

function track(environment: AbsolutePath, source: ProjectionSource) {
  const rows = new Map<string, Row>()
  let revision = -1
  let announced = 0
  let subscription: Disposable | undefined
  let reading: Promise<void> | undefined
  let generation = 0
  let pending: Map<number, Change> | undefined
  function reset() {
    generation++
    const previous = subscription
    subscription = undefined
    pending = undefined
    reading = undefined
    rows.clear()
    revision = -1
    announced = 0
    previous?.dispose()
  }

  function put(batch: Row[]) {
    for (const item of batch) {
      if (v.is(ecsObjectSchema, item.object)) rows.delete(key(item.object))
      const parsed = v.safeParse(rowSchema, item)
      if (parsed.success && parsed.output.object.environment === environment)
        rows.set(key(parsed.output.object), parsed.output)
    }
  }
  function apply(change: Change) {
    for (const object of change.remove) rows.delete(key(object))
    put(change.upsert)
    revision = change.revision
  }

  function update(change: Change) {
    if (!Number.isSafeInteger(change.revision) || change.revision <= (pending ? revision : announced)) return
    announced = Math.max(announced, change.revision)
    if (pending) {
      if (!pending.has(change.revision)) pending.set(change.revision, structuredClone(change))
    } else if (revision >= 0 && change.revision === revision + 1) apply(change)
  }

  function install(snapshot: Snapshot, changes: Map<number, Change>) {
    rows.clear()
    put(snapshot.rows)
    revision = snapshot.revision
    announced = Math.max(announced, revision)
    // Die Reihenfolge der Zustellung ist unerheblich, nur die nächste Revision zählt.
    while (revision < announced) {
      const next = changes.get(revision + 1)
      if (!next) break
      apply(next)
    }
  }

  async function rebuild(epoch: number) {
    // Höchstens einmal nachlesen. Bei weiterer Lücke bleibt nur diese Quelle
    // bis zum nächsten Abruf verborgen.
    for (let attempt = 0; attempt < 2; attempt++) {
      const minimum = announced
      const changes = new Map<number, Change>()
      pending = changes
      const snapshot = await source.read(environment)
      if (epoch !== generation) return
      pending = undefined
      if (!source.canRead(environment)) {
        reset()
        return
      }
      if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < minimum) return
      install(snapshot, changes)
      if (revision === announced) return
    }
  }

  function subscribe(epoch: number) {
    const handle = source.subscribe(environment, (change) => {
      if (epoch !== generation) return
      if (!source.canRead(environment)) {
        reset()
        return
      }
      update(change)
    })
    // Eine synchrone Meldung kann die Anmeldung bereits beendet haben.
    if (epoch !== generation) handle.dispose()
    else subscription = handle
  }

  return {
    reset,
    sync() {
      if (!source.canRead(environment)) {
        reset()
        return
      }
      const epoch = generation
      if (!subscription) subscribe(epoch)
      if (epoch !== generation || revision === announced) return
      if (reading) return reading
      const task = rebuild(epoch).finally(() => {
        if (epoch === generation) {
          reading = undefined
          pending = undefined
        }
      })
      if (epoch === generation) reading = task
      return task
    },
    visible() {
      if (!source.canRead(environment)) {
        reset()
        return []
      }
      return revision === announced ? [...rows.values()].map((row) => ({ row, id: source.component })) : []
    }
  }
}

interface Entity {
  object: Identity
  revision: number
  components: { id: string; values: Record<string, string | boolean | number> }[]
  targets: Row['targets']
}

function readComponent(registry: Registry, id: string, raw: string) {
  if (registry.find(id)?.kind !== 'component') return
  const envelope = v.safeParse(componentEnvelope, raw)
  if (!envelope.success || envelope.output.id !== id) return
  const data = registry.read(raw)
  if ('values' in data) return { id, values: data.values }
}

function entities(registry: Registry, visible: { row: Row; id: string }[]) {
  const result = new Map<string, Entity>()
  for (const { row, id } of visible) {
    const component = readComponent(registry, id, row.raw)
    if (!component) continue
    const { object, revision } = row
    const identity = key(object)
    let entity = result.get(identity)
    // Keine Eigenschaften einer älteren Fassung in die aktuelle übernehmen.
    if (!entity || entity.revision < revision) {
      entity = { object, revision, components: [], targets: [] }
      result.set(identity, entity)
    }
    if (entity.revision === revision) {
      entity.components.push(component)
      entity.targets.push(...row.targets)
    }
  }
  return [...result].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, entry]) => entry)
}

// Die Umgebung besitzt die Sicht als Disposable. Erst alle sichtbaren Beiträge
// sammeln, dann Kanten innerhalb dieses Bestands auflösen. Zyklen bleiben flach.
export function createEcsProjection(environment: AbsolutePath, registry: Registry, sources: ProjectionSource[]) {
  const tracks = [...sources]
    .sort((a, b) => a.component.localeCompare(b.component))
    .map((source) => track(environment, source))
  let closed = false
  return {
    async query(required: string[] = []) {
      if (closed) return []
      await Promise.all(tracks.map((item) => item.sync()))
      if (closed) return []
      const current = entities(
        registry,
        tracks.flatMap((item) => item.visible())
      )
      const available = current.map(({ object, revision }) => ({ object, current: revision, revisions: [revision] }))
      return structuredClone(
        current
          .filter((entry) => required.every((id) => entry.components.some((component) => component.id === id)))
          .map((entry) => ({
            ...entry,
            targets: entry.targets.flatMap((target) => {
              const resolved = resolveEcsReference(environment, target, available)
              return 'reason' in resolved ? [] : [resolved]
            })
          }))
      )
    },
    dispose() {
      closed = true
      for (const item of tracks) item.reset()
    }
  }
}
