import { fileDigest } from './import-digest'
import { pathPlatform } from '../platform'
import { randomUUID } from 'node:crypto'
import { chmod, lstat, rename, rmdir, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ImportItem, ImportReason } from '../../../shared/outside-import'
import { originalMode, copyChecked, expired } from './import-backup'
import { inspectTarget, outsideStamp } from './outside-paths'
import { locked, marked } from './write'

type Step = Promise<ImportReason | undefined>
export async function written(env: string, item: ImportItem) {
  const target = await inspectTarget(env, item.target)
  if (!item.written || 'reason' in target || target.value.stamp !== item.written) return false
  return !item.digest || (await fileDigest(target.value.path).catch(() => undefined)) === item.digest
}

async function restore(env: string, item: ImportItem, root: string, path: string): Step {
  if (!item.backup || expired(item.backup, Date.now())) return 'expired'
  if (!(await lstat(root)).isDirectory()) return 'denied'
  const source = join(root, item.backup)
  const backup = await lstat(source).catch(() => undefined)
  if (!backup?.isFile()) return 'expired'
  const temp = join(dirname(path), '.minimap-' + randomUUID())
  try {
    const reason = await copyChecked(source, temp, outsideStamp(backup), new AbortController().signal)
    if (reason) return reason
    if (!(await written(env, item))) return 'changed'
    if (pathPlatform !== 'win32') await chmod(temp, originalMode(item.backup))
    await rename(temp, path)
    return undefined
  } finally {
    await unlink(temp).catch(() => undefined)
  }
}

export async function undoItem(env: string, item: ImportItem, root: string): Step {
  try {
    const path = join(env, item.target)
    return await locked(path, () =>
      marked(path, async () => {
        if (!(await written(env, item))) return 'changed'
        if (item.targetStamp) return restore(env, item, root, path)
        if (item.directory) await rmdir(path)
        else await unlink(path)
        return undefined
      })
    )
  } catch {
    return 'io'
  }
}
