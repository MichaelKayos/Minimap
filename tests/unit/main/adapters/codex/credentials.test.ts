import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { protectedStore } from '@src/main/adapters/codex/credentials'

const account = 'a'.repeat(64)
const grant = { access: 'testzugang', refresh: 'erneuern', identity: 'testidentität', expires: Number.MAX_SAFE_INTEGER }
const host = 'urn:uuid:184f9afa-4e27-4ff1-8207-15fbd3f78e33'
let folder: string
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-test-profil-'))
})
afterEach(async () => {
  await rm(folder, { recursive: true, force: true })
})

function testProfile() {
  const vault = {
    encryptString: vi.fn((text: string) => Buffer.from(text)),
    decryptString: vi.fn((bytes: Buffer) => bytes.toString())
  }
  return { vault, store: protectedStore(folder, vault) }
}

it('prüft fehlende Anmeldung nur lesend und legt erst auf Anforderung eine lokale Kennung an', async () => {
  const { store, vault } = testProfile()
  expect(await store.matches(account, grant.access)).toBe(false)
  expect(await readdir(folder)).toEqual([])
  expect(vault.encryptString).not.toHaveBeenCalled()
  const initial = await store.read()
  expect(initial.host).toMatch(/^urn:uuid:/)
  expect(await store.read()).toEqual(initial)
  expect(await store.matches(account, grant.access)).toBe(false)
  expect(vault.encryptString).toHaveBeenCalledOnce()
})

it('akzeptiert nur eine gültige Anmeldung für dasselbe Konto und denselben Zugang', async () => {
  const { store, vault } = testProfile()
  await store.write({ host, account, grant })
  const file = join(folder, 'registration.bin')
  const before = await readFile(file)
  expect(await store.matches('ungültig', grant.access)).toBe(false)
  expect(vault.decryptString).not.toHaveBeenCalled()
  expect(await store.matches(account, grant.access)).toBe(true)
  expect(await store.matches('b'.repeat(64), grant.access)).toBe(false)
  expect(await store.matches(account, 'anderer Zugang')).toBe(false)
  expect(await readFile(file)).toEqual(before)
  expect(vault.encryptString).toHaveBeenCalledOnce()
  await store.write({ host, account, grant: { ...grant, expires: 0 } })
  expect(await store.matches(account, grant.access)).toBe(false)
})

it.each(['{', '{}'])('verweigert beschädigte Registrierung %s ohne Ersatzdatei', async (bytes) => {
  const file = join(folder, 'registration.bin')
  await writeFile(file, bytes)
  const { store } = testProfile()
  expect(await store.matches(account, grant.access)).toBe(false)
  expect(await readFile(file, 'utf8')).toBe(bytes)
})
