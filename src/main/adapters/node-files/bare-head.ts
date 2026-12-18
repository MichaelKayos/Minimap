import { fileURLToPath } from 'node:url'
import { isAbsolute, join, normalize } from 'node:path'
import { lstat, open, readFile, realpath, unlink } from 'node:fs/promises'
import { isSafeRefName } from '../../../shared/git/ref-name'

async function localBare(url: string) {
  const folder = url.startsWith('file://') ? fileURLToPath(url) : url
  if (!isAbsolute(folder) || /^[\\/]{2}/.test(folder)) return
  const root = await realpath(folder)
  if (normalize(folder) !== root) return
  const config = join(root, 'config')
  if (!(await lstat(config)).isFile() || !/^\s*bare\s*=\s*true\s*$/im.test(await readFile(config, 'utf8'))) return
  for (const name of ['objects', 'refs']) {
    if (!(await lstat(join(root, name))).isDirectory()) return
  }
  const info = await lstat(root, { bigint: true })
  if (info.ino) return { root, id: info.dev + '/' + info.ino }
}

async function hold(path: string) {
  const handle = await open(path, 'wx', 0o600)
  const owner = await handle.stat({ bigint: true }).catch(() => undefined)
  if (!owner?.ino) {
    await handle.close().catch(() => undefined)
    return
  }
  const held = async () => {
    const now = await lstat(path, { bigint: true }).catch(() => undefined)
    return now?.ino === owner.ino && now.dev === owner.dev
  }
  const release = async (keep = false) => {
    let cleared = false
    try {
      if (!keep && (await held())) {
        await unlink(path)
        cleared = true
      }
    } catch {
      /* Die Sperre muss manuell geprüft werden. */
    }
    return handle.close().then(
      () => cleared,
      () => false
    )
  }
  return { held, release }
}

async function directHead(root: string, branch: string) {
  const path = join(root, 'refs', 'heads', branch)
  const info = await lstat(path).catch((error: unknown) =>
    error instanceof Error && 'code' in error && error.code === 'ENOENT' ? null : undefined
  )
  if (info === null) return true
  if (!info?.isFile() || info.size > 128 || (await realpath(path)) !== path) return false
  return /^[a-f0-9]{40}(?:[a-f0-9]{24})?\r?\n?$/.test(await readFile(path, 'utf8'))
}

/** Nur für lokale, eigenständige Bare-Repositories mit dem üblichen Dateispeicher.
 * Git benötigt dieselbe Sperre, um HEAD umzuhängen. */
export async function bareHead(url: string, lock: boolean) {
  let guard = { release: async (_keep?: boolean) => true, held: async () => false }
  try {
    const bare = await localBare(url)
    if (!bare) return
    const path = join(bare.root, 'HEAD')
    if (lock) {
      const held = await hold(path + '.lock')
      if (!held) return
      guard = held
    }
    const info = await lstat(path)
    if (info.isFile() && info.size < 4096) {
      const branch = /^ref: refs\/heads\/([^\r\n]+)\r?\n?$/.exec(await readFile(path, 'utf8'))?.[1]
      if (branch && isSafeRefName(branch) && (await directHead(bare.root, branch)))
        return { branch, id: bare.id, ...guard }
    }
  } catch {
    /* Kein verlässlicher Schutz für diesen Endpunkt. */
  }
  await guard.release()
}
