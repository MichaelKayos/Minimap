import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import type { CheckoutOwners } from '../ports/checkout-owners'
import type { WorktreeFiles } from '../ports/git-files'
import { processExited } from './process-exit'

const valid = v.pipe(v.string(), v.regex(/^[1-9]\d{0,9}\.[a-f0-9]{64}\.[a-f0-9-]{36}$/))
const digest = (value: string) => createHash('sha256').update(value).digest('hex')

/** Das Profil gehört einer App-Instanz. Eigene laufende Aufträge kennt die
 * Ordnerprüfung bereits. Sie darf nur für diese eine Zustimmung anbieten. */
export function checkoutOwners(root: string, files: Pick<WorktreeFiles, 'directoryId' | 'realPath'>): CheckoutOwners {
  const local = new Set<string>()
  async function directory(path: string) {
    const real = await files.realPath(path)
    const id = real && (await files.directoryId(real))
    return id ? join(root, digest(id)) : undefined
  }

  async function protectedByPrevious(dir: string) {
    let names: string[]
    try {
      names = await readdir(dir)
    } catch (error) {
      return !v.is(v.object({ code: v.literal('ENOENT') }), error)
    }
    for (const name of names) {
      const file = join(dir, name)
      if (local.has(file)) continue
      if (!v.is(valid, name) || !processExited(Number(name.split('.')[0]))) return true
      await unlink(file).catch(() => undefined)
    }
    return false
  }

  return {
    async occupied(path) {
      try {
        const dir = await directory(path)
        return !dir || (await protectedByPrevious(dir))
      } catch {
        return true
      }
    },
    async mark(path, provider, account, thread, pid, exited) {
      if (!pid || pid <= 0 || !Number.isSafeInteger(pid) || pid > 0x7fffffff) return
      try {
        const dir = await directory(path)
        if (!dir || (await protectedByPrevious(dir))) return
        await mkdir(dir, { recursive: true, mode: 0o700 })
        // Der Name bindet Anbieter, Konto und Thread, enthält aber weder Pfade
        // noch lesbare Kennungen oder Gesprächsinhalte.
        const key = digest(JSON.stringify([provider, account, thread]))
        const file = join(dir, `${pid}.${key}.${randomUUID()}`)
        local.add(file)
        try {
          await writeFile(file, '', { flag: 'wx', mode: 0o600 })
        } catch {
          local.delete(file)
          return
        }
        function dispose() {
          if (!local.delete(file)) return
          void unlink(file).catch(() => undefined)
        }
        void exited.then(dispose)
        if ((await directory(path)) !== dir || !local.has(file)) {
          dispose()
          return
        }
        return { dispose }
      } catch {
        return undefined
      }
    }
  }
}
