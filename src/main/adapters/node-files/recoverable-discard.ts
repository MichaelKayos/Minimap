import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'
import { lstat, realpath, mkdir, mkdtemp, open, rename, unlink, link } from 'node:fs/promises'
import { isSafeRepoPath } from '../../../shared/git/repo-path'
import { bytesOf } from '../../../shared/util/async-iterable'

async function direct(root: string, path: string) {
  if (!isSafeRepoPath(path) || path.split('/').some((part) => /^\.git$/i.test(part) || /[:]|[. ]$/.test(part)))
    return false
  let parent = root
  for (const part of path.split('/').slice(0, -1)) {
    parent = join(parent, part)
    if (!(await lstat(parent)).isDirectory() || (await realpath(parent)) !== parent) return false
  }
  return (await realpath(root)) === root
}

async function stamp(path: string) {
  const before = await lstat(path, { bigint: true }).catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null
    return undefined
  })
  if (before === null) return 'missing'
  if (!before) return
  if (!before.isFile() || !before.ino || before.nlink !== 1n) return
  const file = await open(path, 'r')
  try {
    const info = await file.stat({ bigint: true })
    if (info.ino !== before.ino || info.dev !== before.dev) return
    const hash = createHash('sha256')
    for await (const chunk of bytesOf(file.createReadStream({ autoClose: false }))) hash.update(chunk)
    return [info.dev, info.ino, info.size, info.mtimeNs, info.mode, hash.digest('hex')].join('/')
  } finally {
    await file.close()
  }
}

export async function fileStamp(root: string, path: string) {
  try {
    if (await direct(root, path)) return await stamp(join(root, path))
  } catch {
    return
  }
}

export async function recoveryFolder(gitDir: string) {
  try {
    return await mkdtemp(join(gitDir, 'minimap-recovery-'))
  } catch {
    return
  }
}

/** Das reguläre Ziel verhindert, dass rename einen untergeschobenen Ordner verschiebt.
 * Bei Austausch am letzten Übergang niemals eine neue Datei überschreiben. */
export async function secureFile(root: string, folder: string, path: string, expected: string) {
  if (expected === 'missing') return 'refused' as const
  const from = join(root, path)
  const to = join(folder, path)
  try {
    if ((await fileStamp(root, path)) !== expected) return 'refused' as const
    await mkdir(dirname(to), { recursive: true })
    if (!(await direct(folder, path))) return 'refused' as const
    const placeholder = await open(to, 'wx', 0o600)
    await placeholder.close()
    try {
      if ((await fileStamp(root, path)) !== expected) {
        await unlink(to)
        return 'refused' as const
      }
      await rename(from, to)
    } catch {
      await unlink(to)
      return 'refused' as const
    }
  } catch {
    return 'refused' as const
  }
  if ((await fileStamp(folder, path)) === expected) return 'saved' as const
  try {
    if ((await direct(root, path)) && (await lstat(to)).isFile()) {
      await link(to, from)
      await unlink(to)
      return 'refused' as const
    }
  } catch {
    /* Die einzige Kopie bleibt in der Sicherung. */
  }
  return 'changed' as const
}
