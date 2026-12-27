import { randomUUID } from 'node:crypto'
import { constants, createWriteStream } from 'node:fs'
import { lstat, mkdir, readdir, statfs, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'

import type { ImportItem, ImportResult, ImportReason } from '../../../shared/outside-import'
import { inspectTarget, outsideStamp } from './outside-paths'
import { openNoFollow } from './no-follow'
import { codeOf } from './write'

type Demand = { device: number; available: number; bytes: number }
const week = 7 * 86400000
const backupName = /^(\d+)-[a-f0-9-]{36}(?:-([0-7]{3}))?$/

export function originalMode(name: string) {
  const mode = backupName.exec(name)?.[2]
  return mode ? Number.parseInt(mode, 8) : 0o600
}
export function expired(name: string, now: number) {
  const match = backupName.exec(name)
  return !match || Number(match[1]) + week <= now
}

export async function inventory(root: string, now: number) {
  await mkdir(root, { recursive: true, mode: 0o700 })
  if (!(await lstat(root)).isDirectory()) throw Error('backup')
  let used = 0
  for (const name of await readdir(root)) {
    if (!backupName.test(name)) continue
    const file = join(root, name)
    if (expired(name, now)) await unlink(file)
    else used += (await lstat(file)).size
  }
  return used
}

export function checkSpace(volumes: Demand[], required: number, budget: number): ImportReason | undefined {
  if (required > budget) return 'budget'
  const used = new Map<number, number>()
  for (const volume of volumes) {
    const sum = (used.get(volume.device) ?? 0) + volume.bytes
    if (sum > volume.available) return 'space'
    used.set(volume.device, sum)
  }
  return undefined
}

async function volume(path: string, bytes: number): Promise<Demand> {
  const [stat, space] = await Promise.all([lstat(path), statfs(path)])
  return { device: stat.dev, available: space.bavail * space.bsize, bytes }
}

async function existingParent(file: string): Promise<string> {
  const path = dirname(file)
  try {
    await lstat(path)
    return path
  } catch (error) {
    if (codeOf(error) !== 'ENOENT' || file === path) throw error
    return existingParent(path)
  }
}

export async function preflight(root: string, env: string, items: ImportItem[], budget: number, signal: AbortSignal) {
  const used = await inventory(root, Date.now())
  const demands: Demand[] = []
  let backupBytes = 0
  for (const item of items) {
    if (signal.aborted) return 'cancelled'
    if (item.directory) continue
    const target = await inspectTarget(env, item.target)
    if ('reason' in target) continue
    demands.push(await volume(await existingParent(target.value.path), item.size))
    backupBytes += target.value.size
  }
  demands.push(await volume(root, backupBytes))
  return checkSpace(demands, used + backupBytes, budget)
}

/** Nur eine exklusive, fertige Kopie darf später veröffentlicht werden. */
export async function copyChecked(
  source: string,
  destination: string,
  stamp: string,
  signal: AbortSignal
): Promise<ImportReason | undefined> {
  const input = await openNoFollow(source, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0))
  try {
    const before = await input.stat()
    if (!before.isFile() || outsideStamp(before) !== stamp) return 'changed'
    const output = createWriteStream(destination, { flags: 'wx', mode: 0o600, flush: true })
    await pipeline(input.createReadStream({ autoClose: false }), output, { signal })
    if (outsideStamp(await input.stat()) !== stamp) return 'changed'
    return undefined
  } finally {
    await input.close()
  }
}

export async function backupFile(
  root: string,
  file: string,
  stamp: string,
  signal: AbortSignal
): Promise<ImportResult<string>> {
  const mode = (await lstat(file)).mode & 0o777
  const name = Date.now() + '-' + randomUUID() + '-' + mode.toString(8).padStart(3, '0')
  const path = join(root, name)
  try {
    const reason = await copyChecked(file, path, stamp, signal)
    if (!reason) return { value: name }
    await unlink(path).catch(() => undefined)
    return { reason }
  } catch (error) {
    if (codeOf(error) !== 'EEXIST') await unlink(path).catch(() => undefined)
    return { reason: signal.aborted ? 'cancelled' : 'io' }
  }
}
