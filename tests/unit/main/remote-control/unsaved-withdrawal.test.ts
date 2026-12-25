// Ein Entzug, der sich nicht speichern lässt (agenten-zugriff/58, TUEREN-1): Der Hauptprozess nennt ihn in jeder Antwort,
// auch ohne laufende Freigabe, bis er in der Datei steht. Server, Kopplung und Datei sind echt, nur das Schreiben scheitert.
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { request } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serveRemote } from '@src/main/adapters/remote-control'
import { identity } from '@src/main/adapters/remote-control/identity'
import { shareable } from './computer'

const disk = vi.hoisted(() => ({ broken: false, busy: undefined as Promise<void> | undefined }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  const onDisk =
    <A extends unknown[], R>(work: (...args: A) => Promise<R>) =>
    async (...args: A) => {
      await disk.busy
      if (disk.broken) throw Error('Datenträger voll')
      return work(...args)
    }
  return { ...real, writeFile: onDisk(real.writeFile), rm: onDisk(real.rm) }
})

let folder: string
const cleanups: (() => unknown)[] = []
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-unsaved-'))
  await mkdir(join(folder, 'phone', 'assets'), { recursive: true })
  await writeFile(join(folder, 'phone', 'index.html'), '<html></html>')
  await writeFile(join(folder, 'phone', 'assets', 'index.js'), 'export {}')
})
afterEach(async () => {
  disk.broken = false
  disk.busy = undefined
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
  await rm(folder, { recursive: true, force: true })
})

/** Die Kennungen der Geräte in der Datei: Das gilt nach einem Neustart. */
async function stored(): Promise<string[]> {
  const [name] = (await readdir(folder)).filter((file) => file.endsWith('.json'))
  if (!name) return []
  return JSON.parse(await readFile(join(folder, name), 'utf8')).map(({ id }: { id: string }) => id)
}

/** Ein Rechner, dessen Freigabe läuft, mit so vielen gekoppelten Geräten; `ids` sind ihre Kennungen. */
async function sharing(phones: number) {
  const { shares, host } = shareable()
  const place = { pageRoot: join(folder, 'phone'), folder, addresses: ['127.0.0.1'], port: 0 }
  host.mockImplementation((chat, log) => serveRemote(chat, () => Buffer.of(), 'linux', place, log))
  cleanups.push(() => shares.dispose())
  const inspect = () => shares.change({ enabled: true, inspect: true })
  const devices = async () => {
    const reply = await inspect()
    return 'url' in reply ? (reply.details?.devices ?? []) : []
  }
  /** Koppelt über den Server wie ein Handy; zurück kommt der Status. */
  async function pair() {
    const reply = await shares.change({ enabled: true, invite: true })
    if (!('url' in reply)) throw Error(reply.reason)
    const { url, code } = reply
    const ca = (await identity(folder, ['127.0.0.1']))?.cert
    return new Promise<number | undefined>((resolve) => {
      const headers = { Origin: url, Authorization: 'Bearer ' + code }
      const sent = request(url + '/pair', { method: 'POST', ca, headers, agent: false }, (response) => {
        response.resume()
        resolve(response.statusCode)
      })
      sent.on('error', () => resolve(undefined))
      sent.end()
    })
  }
  expect(await shares.change({ enabled: true })).toHaveProperty('url')
  for (let i = 0; i < phones; i++) expect(await pair()).toBe(200)
  const ids = (await devices()).map(({ id }) => id)
  expect(ids).toHaveLength(phones)
  return { shares, host, inspect, devices, pair, ids: ids as [string, ...string[]] }
}

const start = { enabled: true }
const stop = { enabled: false }
const forget = { enabled: false, forget: true }
const removal = { unsaved: 'removal-unsaved' }

describe('Alle Geräte entfernt und beendet, ungespeichert', () => {
  it('steht in jeder Antwort bei ausgeschalteter Freigabe, bis das Einschalten ihn nachholt', async () => {
    const { shares, inspect, devices, ids } = await sharing(1)
    disk.broken = true
    expect(await shares.change(forget)).toEqual({ reason: 'removal-unsaved', ...removal })
    // Jedes Fenster fragt so; keines braucht dafür ein eigenes Gedächtnis.
    expect(await inspect()).toEqual({ reason: 'off', ...removal })
    expect(await shares.change(stop)).toEqual({ reason: 'off', ...removal })
    expect(await stored()).toEqual(ids)
    disk.broken = false
    expect((await shares.change(start)).unsaved).toBeUndefined()
    expect((await inspect()).unsaved).toBeUndefined()
    expect(await devices()).toEqual([])
    expect(await stored()).toEqual([])
  })

  it('bleibt genannt, wenn auch das Nachholen beim Einschalten scheitert', async () => {
    const { shares, inspect, devices, ids } = await sharing(1)
    disk.broken = true
    await shares.change(forget)
    const again = await shares.change(start)
    expect(again).toMatchObject({ url: expect.any(String), ...removal })
    expect(await inspect()).toMatchObject(removal)
    expect(await devices()).toEqual([])
    expect(await stored()).toEqual(ids)
    expect(await shares.change(stop)).toEqual({ reason: 'off', ...removal })
  })

  it('bleibt genannt, wenn die Freigabe gar nicht beginnt', async () => {
    const { shares, host } = await sharing(1)
    disk.broken = true
    await shares.change(forget)
    host.mockResolvedValueOnce({ reason: 'network' })
    expect(await shares.change(start)).toEqual({ reason: 'network', ...removal })
  })

  it('speichert „Erneut versuchen“ auch bei ausgeschalteter Freigabe, ohne sie zu beginnen', async () => {
    const { shares, host, inspect, ids } = await sharing(1)
    disk.broken = true
    await shares.change(forget)
    expect(await shares.change({ enabled: false, save: true })).toEqual({ reason: 'off', ...removal })
    expect(await stored()).toEqual(ids)
    disk.broken = false
    expect(await shares.change({ enabled: false, save: true })).toEqual({ reason: 'off' })
    expect(await inspect()).toEqual({ reason: 'off' })
    expect(await stored()).toEqual([])
    expect(host).toHaveBeenCalledOnce()
  })
})

describe('Ein Entzug bei laufender Freigabe, ungespeichert', () => {
  it('nennt ein entferntes Gerät und ein entzogenes Recht mit ihrem Grund, auch nach Aus und Ein', async () => {
    const { shares, inspect, devices, ids } = await sharing(2)
    const [device, other] = ids
    await shares.change({ enabled: true, device: other, control: true })
    disk.broken = true
    const right = { unsaved: 'right-unsaved' }
    expect(await shares.change({ enabled: true, device: other, control: false })).toEqual({
      reason: 'right-unsaved',
      ...right
    })
    expect(await inspect()).toMatchObject({ url: expect.any(String), ...right })
    expect(await shares.change({ enabled: true, device })).toMatchObject(removal)
    // Ein weiterer Rechteentzug macht aus dem entfernten Gerät keinen geringeren Hinweis.
    expect(await shares.change({ enabled: true, device: other, start: false })).toMatchObject(removal)
    expect(await shares.change({ enabled: true, device: other, start: true })).toEqual({
      reason: 'right-not-granted',
      ...removal
    })
    expect(await shares.change({ enabled: true, invite: true })).toMatchObject(removal)
    expect(await shares.change(stop)).toEqual({ reason: 'off', ...removal })
    expect(await shares.change(start)).toMatchObject(removal)
    expect(await devices()).toMatchObject([{ id: other, control: false }])
    expect(await stored()).toEqual(ids)
  })

  it('speichert „Erneut versuchen“ den Entzug und lässt inzwischen gekoppelte Geräte stehen', async () => {
    const { shares, inspect, devices, pair, ids } = await sharing(1)
    disk.broken = true
    await shares.change(forget)
    await shares.change(start)
    disk.broken = false
    expect(await pair()).toBe(200)
    // Die Kopplung hat den ganzen Bestand gespeichert, also auch den Entzug.
    expect((await inspect()).unsaved).toBeUndefined()
    const [fresh] = await devices()
    // Ein Dialog, der das noch nicht weiß, versucht es trotzdem.
    expect((await shares.change({ enabled: true, save: true })).unsaved).toBeUndefined()
    expect(await devices()).toEqual([fresh])
    expect(await stored()).toEqual([fresh!.id])
    expect(ids).not.toContain(fresh!.id)
  })

  it('nennt den Entzug weiter, wenn eine neue Kopplung ihn nicht mitspeichern konnte', async () => {
    const { shares, inspect, pair, ids } = await sharing(2)
    disk.broken = true
    await shares.change({ enabled: true, device: ids[0] })
    expect(await pair()).toBeUndefined()
    expect(await inspect()).toMatchObject(removal)
    disk.broken = false
    expect(await shares.change({ enabled: true, save: true })).toHaveProperty('url')
    expect((await inspect()).unsaved).toBeUndefined()
    expect(await stored()).toEqual([ids[1]])
  })

  for (const broken of [true, false])
    it(`nennt einen Entzug während eines laufenden Schreibens, das ${broken ? 'scheitert' : 'gelingt'}`, async () => {
      const { shares, inspect, devices, ids } = await sharing(2)
      const [device, other] = ids
      let release!: () => void
      disk.busy = new Promise((resolve) => (release = resolve))
      const granting = shares.change({ enabled: true, device: other, start: true })
      const removing = shares.change({ enabled: true, device })
      // Noch steht das Gerät in der Datei; endete Minimap jetzt, käme es zurück.
      expect(await inspect()).toMatchObject(removal)
      expect(await devices()).toMatchObject([{ id: other }])
      disk.broken = broken
      release()
      await Promise.all([granting, removing])
      expect((await inspect()).unsaved).toBe(broken ? 'removal-unsaved' : undefined)
      expect(await stored()).toEqual(broken ? ids : [other])
    })
})
