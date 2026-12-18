import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import { APP_FILES } from '../../ports/app-data'
import { messages } from '../../../shared/i18n/current'
import { templateIdOf } from '../../../shared/workflow/templates'
import type { StorageReply } from '../../ports/session-storage'

const database = 'sessions.sqlite'
const templates = 'templates'
const sourceNames = [
  APP_FILES.nativeSessions,
  APP_FILES.startedFrom,
  APP_FILES.layouts,
  APP_FILES.newSession,
  APP_FILES.workflow
]
async function regular(path: string, folder = false) {
  const stat = await lstat(path).catch((error: unknown) => {
    if (v.is(v.object({ code: v.literal('ENOENT') }), error)) return undefined
    throw error
  })
  if (!stat) return false
  if (!(folder ? stat.isDirectory() : stat.isFile())) throw Error(messages().failures.profileFileType)
  return true
}

export async function profileFiles(root: string) {
  const files = new Map<string, Buffer>()
  for (const name of sourceNames) {
    const path = join(root, name)
    if (await regular(path)) files.set(name, await readFile(path))
  }
  const folder = join(root, templates)
  if (await regular(folder, true)) {
    for (const file of (await readdir(folder)).sort()) {
      if (!templateIdOf(file)) continue
      const path = join(folder, file)
      if (await regular(path)) files.set(templates + '/' + file, await readFile(path))
    }
  }
  return files
}

async function digest(root: string, files: Map<string, Buffer>) {
  const hash = createHash('sha256')
  for (const [name, bytes] of files) hash.update(JSON.stringify([name, bytes.length])).update(bytes)
  const path = join(root, database)
  if (await regular(path)) hash.update(database).update(await readFile(path))
  return hash.digest('hex')
}

async function writeCopies(path: string, files: Map<string, Buffer>) {
  await mkdir(join(path, templates), { mode: 0o700 })
  for (const [name, bytes] of files) await writeFile(join(path, name), bytes, { flag: 'wx', mode: 0o600 })
}

function checked(path: string) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    return (
      db.prepare('PRAGMA integrity_check').get()?.['integrity_check'] === 'ok' &&
      !db.prepare('PRAGMA foreign_key_check').get()
    )
  } finally {
    db.close()
  }
}

async function copyDatabase(root: string, path: string) {
  const file = join(root, database)
  if (!(await regular(file))) return true
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    await backup(db, join(path, database))
    return checked(join(path, database))
  } finally {
    db.close()
  }
}

export async function backupProfile(root: string, files: Map<string, Buffer>): Promise<StorageReply<string>> {
  const path = await mkdtemp(join(root, 'session-backup-'))
  await writeCopies(path, files)
  if (!(await copyDatabase(root, path))) return { reason: 'corrupt' }
  await writeFile(join(path, 'sha256'), await digest(path, files), { flag: 'wx', mode: 0o600 })
  return { value: path }
}

/** Rücksicherung stets in einen neuen Ordner. Der aktuelle Stand bleibt vollständig erhalten. */
export async function restoreCopy(path: string): Promise<StorageReply<string>> {
  try {
    const files = await profileFiles(path)
    const expected = await readFile(join(path, 'sha256'), 'utf8')
    if (expected !== (await digest(path, files))) return { reason: 'corrupt' }
    const result = await mkdtemp(join(path, 'restored-'))
    await writeCopies(result, files)
    const db = join(path, database)
    if (await regular(db)) {
      const target = join(result, database)
      await writeFile(target, await readFile(db), { flag: 'wx', mode: 0o600 })
      if (!checked(target)) return { reason: 'corrupt' }
    }
    if (expected !== (await digest(result, await profileFiles(result)))) return { reason: 'corrupt' }
    return { value: result }
  } catch {
    return { reason: 'storage' }
  }
}

/** SQLite gibt die exklusive Sperre auch nach einem Prozessabbruch wieder frei. */
export async function withProfileLock(
  root: string,
  run: (path: string, exists: boolean) => Promise<StorageReply<string>>
): Promise<StorageReply<string>> {
  const path = join(root, database)
  const lock = join(root, 'session-migration.lock')
  await regular(lock)
  const db = new DatabaseSync(lock)
  try {
    db.exec('BEGIN EXCLUSIVE')
    return await run(path, await regular(path))
  } catch (error) {
    if (v.is(v.object({ errcode: v.picklist([5, 6]) }), error)) return { reason: 'busy' }
    return { reason: 'storage' }
  } finally {
    db.close()
  }
}
