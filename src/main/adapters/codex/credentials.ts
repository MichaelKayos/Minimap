import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import { registration, type Registration } from './access'

interface Vault {
  encryptString(value: string): Buffer
  decryptString(data: Buffer): string
}

export function protectedStore(root: string, vault: Vault) {
  const file = join(root, 'registration.bin')
  async function write(value: Registration) {
    const encrypted = vault.encryptString(JSON.stringify(value))
    await mkdir(root, { recursive: true, mode: 0o700 })
    const temp = file + '.' + randomUUID()
    try {
      await writeFile(temp, encrypted, { flag: 'wx', mode: 0o600 })
      await rename(temp, file)
    } finally {
      await unlink(temp).catch(() => undefined)
    }
  }
  return {
    write,
    async read(): Promise<Registration> {
      const data = await readFile(file).catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return undefined
        throw error
      })
      if (data) return v.parse(registration, JSON.parse(vault.decryptString(data)))
      const saved = { host: 'urn:uuid:' + randomUUID() }
      await write(saved)
      return saved
    }
  }
}
