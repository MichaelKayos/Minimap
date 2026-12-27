import type { Stats } from 'node:fs'
import { lstat, realpath } from 'node:fs/promises'
import { isAbsolute, join, normalize, parse, sep } from 'node:path'
import type { ImportResult } from '../../../shared/outside-import'
import { containsPath, isRelativeInside, sameFolder } from '../../../shared/path-containment'
import { entryNamesAllowed } from '../../../shared/workflow/paths'
import { pathPlatform } from '../platform'

type OutsideEntry = { path: string; stamp: string; size: number; directory: boolean }
type Inspection = ImportResult<OutsideEntry>
const denied = { reason: 'denied' } as const

/** Der Stand eines Ordners bleibt beim Anlegen seiner Kinder gültig. */
export function outsideStamp(stat: Stats): string {
  return [stat.dev, stat.ino, stat.isDirectory() ? 'd' : stat.size + ':' + stat.mtimeMs].join(':')
}

function valid(entry: string): boolean {
  return (
    isRelativeInside(entry) &&
    !entry.includes('\\') &&
    !entry.includes('\0') &&
    entry.split('/').every((part) => part !== '' && !/^[a-z]:/i.test(part)) &&
    entryNamesAllowed(entry, pathPlatform)
  )
}

const inside = (root: string, path: string) => containsPath(root, path, pathPlatform)

async function inspected(path: string, stat: Stats): Promise<Inspection> {
  if (!sameFolder(path, await realpath(path), pathPlatform)) return denied
  return {
    value: { path, stamp: outsideStamp(stat), size: stat.isDirectory() ? 0 : stat.size, directory: stat.isDirectory() }
  }
}

function permitted(stat: Stats, last: boolean) {
  return !stat.isSymbolicLink() && (stat.isDirectory() || (last && stat.isFile()))
}

async function inspect(root: string, entry: string, target: boolean): Promise<Inspection> {
  const path = join(root, entry)
  const parts = entry.split('/')
  let cursor = root
  for (const [index, part] of parts.entries()) {
    cursor = join(cursor, part)
    const stat = await lstat(cursor).catch((error: unknown) =>
      error instanceof Error && 'code' in error && error.code === 'ENOENT' ? undefined : null
    )
    if (stat === null) return { reason: 'io' }
    if (!stat) return target ? { value: { path, stamp: '', directory: false, size: 0 } } : { reason: 'missing' }
    const last = index === parts.length - 1
    if (!permitted(stat, last)) return denied
    if (last) return inspected(path, stat)
  }
  return denied
}

async function project(env: string) {
  const real = await realpath(env)
  return sameFolder(real, env, pathPlatform) ? real : undefined
}

export async function inspectTarget(env: string, target: string): Promise<Inspection> {
  if (!valid(target)) return { reason: 'invalid' }
  try {
    const root = await project(env)
    return root ? await inspect(root, target, true) : denied
  } catch {
    return { reason: 'io' }
  }
}

export async function inspectSource(env: string, source: string): Promise<Inspection> {
  if (!isAbsolute(source)) return { reason: 'invalid' }
  const root = parse(source).root
  const relative = source.slice(root.length).split(sep).join('/')
  if (!valid(relative)) return { reason: 'invalid' }
  try {
    const folder = await project(env)
    if (!folder || inside(folder, source) || inside(source, folder)) return denied
    const result = await inspect(root, relative, false)
    if ('reason' in result) return result
    const real = await realpath(normalize(source))
    return inside(folder, real) || inside(real, folder) ? denied : result
  } catch {
    return { reason: 'io' }
  }
}
