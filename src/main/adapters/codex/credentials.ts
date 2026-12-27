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
  async function existing(): Promise<Registration | undefined> {
    const data = await readFile(file).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return undefined
      throw error
    })
    return data ? v.parse(registration, JSON.parse(vault.decryptString(data))) : undefined
  }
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
    /** Reine Leseprobe ohne Anlage, Erneuerung oder Anmeldung. */
    async matches(account: string, token: string) {
      if (!/^[a-f0-9]{64}$/.test(account)) return false
      const saved = await existing().catch(() => undefined)
      if (!saved?.grant) return false
      return saved.account === account && saved.grant.access === token && saved.grant.expires > Date.now()
    },
    async read(): Promise<Registration> {
      const current = await existing()
      if (current) return current
      const saved = { host: 'urn:uuid:' + randomUUID() }
      await write(saved)
      return saved
    }
  }
}
