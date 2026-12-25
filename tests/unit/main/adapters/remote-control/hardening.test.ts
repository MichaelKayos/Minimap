// Der Bestand der Geräte und die Einladung, wenn etwas misslingt (agenten-zugriff/58): Entzug ohne Schreiben,
// Fehlversuche im Protokoll, Frist beim Lesen.
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { request } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listen } from '@src/main/adapters/remote-control'
import { identity, pairing } from '@src/main/adapters/remote-control/identity'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'

const disk = vi.hoisted(() => ({ broken: false }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  const onDisk =
    <A extends unknown[], R>(work: (...args: A) => Promise<R>) =>
    async (...args: A) => {
      if (disk.broken) throw Error('Datenträger voll')
      return work(...args)
    }
  return { ...real, writeFile: onDisk(real.writeFile), rename: onDisk(real.rename), rm: onDisk(real.rm) }
})

const DAY = 86400_000
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const wrongFor = (code: string) => (code === '000000' ? '000001' : '000000')
let folder: string
const file = () => join(folder, digest('profil') + '.json')

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-hardening-'))
})
afterEach(async () => {
  disk.broken = false
  vi.useRealTimers()
  await rm(folder, { recursive: true, force: true })
})

async function pairedPair() {
  const devices = await pairing(folder, 'profil')
  const tokens: string[] = []
  for (let i = 0; i < 2; i++) {
    devices.invite()
    tokens.push((await devices.exchange(devices.invitation())) ?? '')
  }
  const [lost, kept] = tokens as [string, string]
  return { devices, lost, kept, id: devices.devices()[0]!.id }
}

describe('Entzug, wenn das Schreiben scheitert', () => {
  it('widerruft das Gerät sofort, meldet den Fehler und lässt es auch nach neuem Einschalten nicht mehr herein', async () => {
    const { devices, lost, kept, id } = await pairedPair()
    disk.broken = true
    const changed = vi.fn(() => devices.allows(lost))
    devices.onChange(changed)
    const removal = devices.manage(id)
    // Noch vor dem Ende des Schreibens.
    expect(devices.allows(lost)).toBe(false)
    expect(changed).toHaveLastReturnedWith(false)
    expect(await removal).toEqual({ reason: 'removal-unsaved' })
    expect(devices.allows(lost)).toBe(false)
    expect(devices.allows(kept)).toBe(true)

    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const again = await pairing(folder, 'profil', log)
    expect([again.allows(lost), again.allows(kept)]).toEqual([false, true])
    expect(log.error).toHaveBeenCalledOnce()

    // Geht das Schreiben wieder, holt das nächste Einschalten es nach.
    expect(await readFile(file(), 'utf8')).toContain(digest(lost))
    disk.broken = false
    await pairing(folder, 'profil')
    expect(await readFile(file(), 'utf8')).not.toContain(digest(lost))
    expect(await readFile(file(), 'utf8')).toContain(digest(kept))
  })

  it('entfernt alle Geräte und entzieht ein Recht ebenso', async () => {
    const { devices, lost, kept, id } = await pairedPair()
    await devices.manage(id, { control: true, start: true })
    disk.broken = true
    expect(await devices.manage(id, { control: false })).toEqual({ reason: 'right-unsaved' })
    expect([devices.controls(lost), devices.starts(lost)]).toEqual([false, true])
    expect(await devices.forget()).toEqual({ reason: 'removal-unsaved' })
    const again = await pairing(folder, 'profil')
    expect([devices, again].flatMap((store) => [store.allows(lost), store.allows(kept)])).not.toContain(true)
  })

  it('gibt ein Recht und eine Kopplung erst, wenn sie gespeichert sind', async () => {
    const { devices, lost, id } = await pairedPair()
    devices.invite()
    disk.broken = true
    await expect(devices.manage(id, { control: true })).rejects.toThrow()
    expect(devices.controls(lost)).toBe(false)
    await expect(devices.exchange(devices.invitation())).rejects.toThrow()
    expect(devices.devices()).toHaveLength(2)
  })

  it('lässt ein Gerät entfernt, dessen neues Recht gerade noch gespeichert wird', async () => {
    const { devices, lost, id } = await pairedPair()
    await Promise.all([devices.manage(id, { control: true }), devices.manage(id)])
    expect(devices.allows(lost)).toBe(false)
    expect(await readFile(file(), 'utf8')).not.toContain(digest(lost))
  })
})

describe('Fehlversuche im Protokoll', () => {
  it('nennt jeden falschen Code und das Ende der Einladung mit dem Absender, nie den Code', async () => {
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const devices = await pairing(folder, 'profil', log)
    const code = devices.invitation()
    const wrong = wrongFor(code)
    for (let i = 0; i < 5; i++) expect(await devices.exchange(wrong, 'iPhone', '192.168.1.7')).toBeUndefined()
    expect(devices.invitation()).toBe('')
    const sender = '192.168.1.7'
    expect(log.warn.mock.calls.map(([, details]) => details)).toEqual([
      ...[4, 3, 2, 1, 0].map((left) => ({ reason: 'wrong-code', sender, left })),
      { reason: 'invitation-ended', cause: 'wrong-codes', sender }
    ])
    devices.invite()
    const right = devices.invitation()
    const token = (await devices.exchange(right, '', '192.168.1.8')) ?? ''
    expect(token).toMatch(/^[0-9a-f]{64}$/)
    expect(log.info.mock.calls.map(([, details]) => details)).toEqual([
      { reason: 'invitation-ended', cause: 'paired', sender: '192.168.1.8' }
    ])
    const written = JSON.stringify([log.info.mock.calls, log.warn.mock.calls, log.error.mock.calls])
    for (const secret of [code, wrong, right, token]) expect(written).not.toContain(secret)
  })

  it('schreibt ohne offene Einladung je Absender höchstens eine Zeile je Minute', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const devices = await pairing(folder, 'profil', log)
    await devices.exchange(devices.invitation())
    // 1 000 Versuche in 100 Sekunden.
    for (let i = 0; i < 1000; i++) {
      expect(await devices.exchange('123456', '', '192.168.1.7')).toBeUndefined()
      vi.advanceTimersByTime(100)
    }
    expect(log.warn.mock.calls).toEqual(
      Array.from({ length: 2 }, () => [
        'remote-control.pairing.unlimited',
        { reason: 'no-invitation', sender: '192.168.1.7' }
      ])
    )
    await devices.exchange('123456', '', '192.168.1.8')
    expect(log.warn).toHaveBeenCalledTimes(3)
  })

  it('bekommt die Adresse vom Server, auch bei einer Anfrage ohne Code', async () => {
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const devices = await pairing(folder, 'profil', log)
    const keys = await identity(folder, ['127.0.0.1'])
    if (!keys) throw Error('Kein Zertifikat')
    const server = await listen(fakeRemoteChat(), keys, devices, { page: new Map() }, 0)
    if ('reason' in server) throw Error(server.reason)
    const pair = (code: string) =>
      new Promise<number | undefined>((resolve, reject) => {
        const headers = { Origin: server.url, Authorization: 'Bearer ' + code }
        const sent = request(server.url + '/pair', { method: 'POST', ca: keys.cert, headers }, (response) => {
          response.resume()
          resolve(response.statusCode)
        })
        sent.on('error', reject)
        sent.end()
      })
    try {
      expect([await pair(wrongFor(server.code)), await pair('kein Code')]).toEqual([401, 401])
    } finally {
      server.dispose()
    }
    expect(log.warn.mock.calls.map(([, details]) => details)).toEqual([
      { reason: 'wrong-code', sender: '127.0.0.1', left: 4 },
      { reason: 'no-code', sender: '127.0.0.1' }
    ])
  })

  it('zählt auch falsche Codes, wenn schon 16 Geräte gekoppelt sind', async () => {
    const devices = await pairing(folder, 'profil')
    for (let i = 0; i < 16; i++) {
      devices.invite()
      await devices.exchange(devices.invitation())
    }
    devices.invite()
    expect(await devices.exchange(devices.invitation())).toBeUndefined()
    for (let i = 0; i < 5; i++) await devices.exchange(wrongFor(devices.invitation()))
    expect(devices.invitation()).toBe('')
    expect(devices.devices()).toHaveLength(16)
  })
})

it('kürzt beim Lesen einen Ablauf über 90 Tagen und speichert ihn so', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const latest = Date.now() + 90 * DAY
  const entry = (token: string, until: number) => ({
    id: crypto.randomUUID(),
    name: '',
    control: false,
    start: false,
    hash: digest(token),
    until
  })
  const untils = async () => JSON.parse(await readFile(file(), 'utf8')).map((item: { until: number }) => item.until)
  await writeFile(file(), JSON.stringify([entry('unter', latest - 1), entry('genau', latest)]))
  await pairing(folder, 'profil')
  expect(await untils()).toEqual([latest - 1, latest])

  await writeFile(file(), JSON.stringify([entry('unter', latest - 1), entry('über', latest + 1)]))
  const devices = await pairing(folder, 'profil')
  expect(devices.devices().map(({ until }) => until)).toEqual([latest - 1, latest])
  expect(await untils()).toEqual([latest - 1, latest])

  await writeFile(file(), JSON.stringify({ hash: digest('alt'), until: latest + DAY }))
  expect((await pairing(folder, 'profil')).allows('alt')).toBe(true)
  expect(await untils()).toEqual([latest])
})
