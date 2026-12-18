import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { mkdir } from 'node:fs/promises'
import { backupProfile, profileFiles, restoreCopy, withProfileLock } from '../adapters/sqlite/profile'
import { migrationPlan } from '../sessions'
import type { StorageReply, SessionStorage, StorageChange } from '../ports/session-storage'

type Point = 'locked' | 'checked' | 'backed-up' | 'restored' | 'verified' | 'published'
interface MigrationOptions {
  open(path: string): SessionStorage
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

async function rehearse(
  root: string,
  files: Map<string, Buffer>,
  options: MigrationOptions
): Promise<StorageReply<string>> {
  const saved = await backupProfile(root, files)
  if ('reason' in saved) return saved
  await options.checkpoint?.('backed-up')
  const probe = await restoreCopy(saved.value)
  if ('reason' in probe) return probe
  if (!isDeepStrictEqual(await profileFiles(probe.value), files)) return { reason: 'corrupt' }
  await options.checkpoint?.('restored')
  return saved
}

async function prepare(
  root: string,
  options: MigrationOptions
): Promise<StorageReply<{ backup: string; changes: StorageChange[] }>> {
  const files = await profileFiles(root)
  const plan = migrationPlan(files, options.claude)
  if ('reason' in plan) return plan
  await options.checkpoint?.('checked')
  const saved = await rehearse(root, files, options)
  if ('reason' in saved) return saved
  const stage = join(saved.value, 'staging')
  await mkdir(stage, { mode: 0o700 })
  const verified = await verify(options.open(join(stage, 'sessions.sqlite')), plan.value)
  if ('reason' in verified) return verified
  await options.checkpoint?.('verified')
  if (!isDeepStrictEqual(await profileFiles(root), files)) return { reason: 'conflict' }
  return { value: { backup: saved.value, changes: plan.value } }
}

/** Ein produktiver Start darf erst nach Plattformfreigabe hierher gelangen.
 * Die Umschaltung ist ausschließlich die atomare Marke im Zielbestand. */
export async function migrateProfile(root: string, options: MigrationOptions): Promise<StorageReply<string>> {
  try {
    return await withProfileLock(root, async (path, exists) => {
      await options.checkpoint?.('locked')
      const store = options.open(path)
      try {
        if (exists) {
          const done = await store.migrated()
          if ('reason' in done) return done
          if (done.value) return { value: 'current' }
        }
        const prepared = await prepare(root, options)
        if ('reason' in prepared) return prepared
        const result = await store.migrate(prepared.value.changes)
        if ('reason' in result) return result
        await options.checkpoint?.('published')
        return { value: prepared.value.backup }
      } finally {
        await store.close()
      }
    })
  } catch {
    return { reason: 'storage' }
  }
}
