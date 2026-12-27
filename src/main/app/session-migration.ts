import { isDeepStrictEqual } from 'node:util'
import type { MigrationProfile, SessionMigration } from '../ports/session-migration'
import { migrationPlan } from '../sessions'
import type { StorageReply, SessionStorage, StorageChange } from '../ports/session-storage'

type Point = 'locked' | 'checked' | 'backed-up' | 'restored' | 'verified' | 'published'
interface MigrationOptions {
  claude: unknown
  checkpoint?(stage: Point): void | Promise<void>
}

async function matches(store: SessionStorage, item: StorageChange) {
  const { sessionId } = item
  switch (item.kind) {
    case 'session':
      return isDeepStrictEqual(await store.session(sessionId), { value: item })
    case 'alias':
      return isDeepStrictEqual(await store.resolve(item.alias), { value: sessionId })
    case 'event':
      return isDeepStrictEqual(await store.events(sessionId, item.generation, item.sequence - 1, 1), { value: [item] })
    case 'relation':
      return isDeepStrictEqual(await store.relations(sessionId), { value: [item] })
    case 'payload':
      return isDeepStrictEqual(await store.payload(sessionId), { value: item.data })
    case 'update':
    case 'cache':
      return false
  }
}

async function verify(store: SessionStorage, changes: StorageChange[]): Promise<StorageReply<true>> {
  try {
    const result = await store.migrate(changes)
    if ('reason' in result) return result
    for (const item of changes) if (!(await matches(store, item))) return { reason: 'conflict' }
    const count = changes.filter((item) => item.kind === 'session').length
    const extra = await store.page(count, 1)
    if (!isDeepStrictEqual(extra, { value: [] })) return { reason: 'conflict' }
    const marker = await store.migrated()
    return 'value' in marker && marker.value ? { value: true } : { reason: 'conflict' }
  } finally {
    await store.close()
  }
}

async function prepare(
  profile: MigrationProfile,
  options: MigrationOptions
): Promise<StorageReply<{ backup: string; changes: StorageChange[] }>> {
  const files = await profile.read()
  if ('reason' in files) return files
  const source = profile.decode(files.value)
  if ('reason' in source) return source
  const plan = migrationPlan(source.value, options.claude)
  if ('reason' in plan) return plan
  await options.checkpoint?.('checked')
  const saved = await profile.backup(files.value)
  if ('reason' in saved) return saved
  await options.checkpoint?.('backed-up')
  const probe = await saved.value.restoreCopy()
  if ('reason' in probe) return probe
  if (!isDeepStrictEqual(probe.value, files.value)) return { reason: 'corrupt' }
  await options.checkpoint?.('restored')
  const stage = await saved.value.openStage()
  if ('reason' in stage) return stage
  const verified = await verify(stage.value, plan.value)
  if ('reason' in verified) return verified
  await options.checkpoint?.('verified')
  const current = await profile.read()
  if ('reason' in current) return current
  if (!isDeepStrictEqual(current.value, files.value)) return { reason: 'conflict' }
  return { value: { backup: saved.value.location, changes: plan.value } }
}

/** Ein produktiver Start darf erst nach Plattformfreigabe hierher gelangen.
 * Die Umschaltung ist ausschließlich die atomare Marke im Zielbestand. */
export async function migrateProfile(
  exclusive: SessionMigration,
  options: MigrationOptions
): Promise<StorageReply<string>> {
  return exclusive(async (profile) => {
    await options.checkpoint?.('locked')
    const store = profile.target
    if (profile.exists) {
      const done = await store.migrated()
      if ('reason' in done) return done
      if (done.value) return { value: 'current' }
    }
    const prepared = await prepare(profile, options)
    if ('reason' in prepared) return prepared
    const result = await store.migrate(prepared.value.changes)
    if ('reason' in result) return result
    await options.checkpoint?.('published')
    return { value: prepared.value.backup }
  })
}
