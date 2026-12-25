// Was über Kopplungen festgehalten wird (agenten-zugriff/58): Fehlversuche und Enden der Einladung im Protokoll, und der
// Bestand in der Datei, wenn Entzug, Lesen und Speichern sich überschneiden.
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setImmediate } from 'node:timers/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pairing } from '@src/main/adapters/remote-control/identity'

const disk = vi.hoisted(() => ({ broken: false }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  const writeFile = async (...args: Parameters<typeof real.writeFile>) => {
    if (disk.broken) throw Error('Datenträger voll')
    return real.writeFile(...args)
  }
  return { ...real, writeFile }
})

const sender = '192.168.1.7'
const MINUTES = 60_000
const wrongFor = (code: string) => (code === '000000' ? '000001' : '000000')
const newLog = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() })
/** Die Zeilen zur Kopplung in ihrer Reihenfolge, ohne den Namen des Vorgangs. */
function linesOf({ info, warn }: ReturnType<typeof newLog>) {
  const calls = [info, warn].flatMap(({ mock }) =>
    mock.calls.map(([, details], index) => ({ details, order: mock.invocationCallOrder[index]! }))
  )
  return calls.sort((a, b) => a.order - b.order).map(({ details }) => details)
}
const ended = (cause: string, from?: string) => ({
  reason: 'invitation-ended',
  cause,
  ...(from !== undefined && { sender: from })
})

let folder: string
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-records-'))
})
afterEach(async () => {
  disk.broken = false
  vi.useRealTimers()
  vi.restoreAllMocks()
  await rm(folder, { recursive: true, force: true })
})

describe('Fehlversuche bei offener Einladung', () => {
  it('stehen alle im Protokoll, auch ohne Code und nach einer gedrosselten Zeile desselben Absenders', async () => {
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    await devices.exchange(devices.invitation(), '', sender)
    for (let i = 0; i < 3; i++) await devices.exchange('123456', '', sender)
    devices.invite()
    for (let i = 0; i < 5; i++) expect(await devices.exchange('', '', sender)).toBeUndefined()
    expect(linesOf(log)).toEqual([
      ended('paired', sender),
      { reason: 'no-invitation', sender },
      ...Array.from({ length: 5 }, () => ({ reason: 'no-code', sender }))
    ])
  })

  it('stehen auch bei 16 gekoppelten Geräten alle da, und die Einladung bleibt offen', async () => {
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    for (let i = 0; i < 16; i++) {
      devices.invite()
      await devices.exchange(devices.invitation())
    }
    devices.invite()
    const code = devices.invitation()
    log.warn.mockClear()
    for (let i = 0; i < 3; i++) expect(await devices.exchange(code, '', sender)).toBeUndefined()
    expect(log.warn.mock.calls.map(([, details]) => details)).toEqual(
      Array.from({ length: 3 }, () => ({ reason: 'full', sender }))
    )
    expect(devices.invitation()).toBe(code)
  })
})

describe('Ende der Einladung im Protokoll', () => {
  it('nennt Ersetzen, Entfernen und Ausschalten je einmal, ohne Absender und ohne Code', async () => {
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    const codes = [devices.invitation()]
    devices.invite()
    codes.push(devices.invitation())
    await devices.forget()
    await devices.forget()
    devices.invite()
    codes.push(devices.invitation())
    devices.close()
    devices.close()
    expect(devices.invitation()).toBe('')
    expect(linesOf(log)).toEqual([ended('replaced'), ended('forgotten'), ended('stopped')])
    for (const code of codes) expect(JSON.stringify(linesOf(log))).not.toContain(code)
  })

  it('nennt den Ablauf nach 30 Minuten auch dann, wenn danach niemand anfragt', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    vi.advanceTimersByTime(30 * MINUTES - 1)
    expect(linesOf(log)).toEqual([])
    vi.advanceTimersByTime(1)
    expect(linesOf(log)).toEqual([ended('expired')])
    await devices.exchange('123456', '', sender)
    devices.invite()
    await devices.forget()
    expect(linesOf(log)).toEqual([ended('expired'), { reason: 'no-invitation', sender }, ended('forgotten')])
  })

  it('nennt den Ablauf vor dem nächsten Versuch, wenn der Rechner währenddessen schlief', async () => {
    // Nur die Uhr geht weiter; der Timer kam noch nicht dran.
    vi.useFakeTimers({ toFake: ['Date'] })
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    const code = devices.invitation()
    vi.advanceTimersByTime(30 * MINUTES)
    expect(await devices.exchange(code, '', sender)).toBeUndefined()
    devices.invite()
    expect(linesOf(log)).toEqual([ended('expired'), { reason: 'no-invitation', sender }])
  })

  it('beendet eine Einladung nicht zweimal: Nach falschen Codes oder Kopplung läuft nichts mehr ab', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    for (let i = 0; i < 5; i++) await devices.exchange(wrongFor(devices.invitation()), '', sender)
    devices.invite()
    await devices.exchange(devices.invitation(), '', sender)
    vi.advanceTimersByTime(60 * MINUTES)
    devices.invite()
    devices.close()
    expect(linesOf(log).filter(({ reason }) => reason === 'invitation-ended')).toEqual([
      ended('wrong-codes', sender),
      ended('paired', sender),
      ended('stopped')
    ])
  })

  it('hält mit dem Ablauf weder die App noch einen Test offen', async () => {
    const timers = vi.spyOn(globalThis, 'setTimeout')
    await pairing(folder, 'profil')
    const limits = timers.mock.results.filter((_, index) => timers.mock.calls[index]![1] === 30 * MINUTES)
    expect(limits.map(({ value }) => value.hasRef())).toEqual([false])
  })
})

describe('Kopplung und Protokoll', () => {
  it('meldet eine Kopplung erst, wenn sie gespeichert ist, und koppelt mit einem Code nur ein Gerät', async () => {
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    const code = devices.invitation()
    const stored: number[] = []
    log.info.mockImplementation(() => stored.push(devices.devices().length))
    const tokens = await Promise.all([devices.exchange(code, '', sender), devices.exchange(code, '', '192.168.1.8')])
    expect(tokens.map(Boolean)).toEqual([true, false])
    expect(devices.devices()).toHaveLength(1)
    expect(stored).toEqual([1])
    expect(log.info.mock.calls.map(([, details]) => details)).toEqual([ended('paired', sender)])
  })

  it('nennt den Schreibfehler und ein eigenes Ende, wenn sich das Gerät nicht speichern lässt', async () => {
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    const code = devices.invitation()
    disk.broken = true
    await expect(devices.exchange(code, '', sender)).rejects.toThrow('Datenträger voll')
    disk.broken = false
    expect(linesOf(log)).toEqual([ended('not-saved', sender)])
    expect(log.error).toHaveBeenCalledExactlyOnceWith(
      'remote-control.devices.write',
      expect.objectContaining({ message: 'Datenträger voll' })
    )
    // Der Code bleibt verbraucht.
    expect(await devices.exchange(code, '', sender)).toBeUndefined()
    expect(devices.devices()).toEqual([])
  })
})

describe('Entzug, während dieselbe Datei neu gelesen wird', () => {
  const stored = async () => {
    const [name] = (await readdir(folder)).filter((file) => file.endsWith('.json'))
    return name === undefined ? '' : readFile(join(folder, name), 'utf8')
  }
  const ticks = async (count: number) => {
    for (let i = 0; i < count; i++) await setImmediate()
  }
  for (const readsFirst of [false, true])
    it(`lässt das Gerät entfernt, wenn ${readsFirst ? 'pairing()' : 'forget()'} zuerst beginnt`, async () => {
      const revived: number[] = []
      for (let round = 0; round < 100; round++) {
        const profile = 'profil-' + round
        const devices = await pairing(folder, profile)
        const token = (await devices.exchange(devices.invitation())) ?? ''
        const gap = round % 5
        let removal: Promise<unknown> | undefined
        if (!readsFirst) {
          removal = devices.forget()
          await ticks(gap)
        }
        const reading = pairing(folder, profile)
        if (readsFirst) {
          await ticks(gap)
          removal = devices.forget()
        }
        const [again] = await Promise.all([reading, removal])
        if (again.allows(token)) revived.push(round)
      }
      expect(revived).toEqual([])
      expect(await stored()).toBe('')
    })

  it('gilt für jede Freigabe derselben Datei, auch für die gerade erst gelesene', async () => {
    const devices = await pairing(folder, 'profil')
    const token = (await devices.exchange(devices.invitation())) ?? ''
    const reading = pairing(folder, 'profil')
    const removal = devices.forget()
    const again = await reading
    expect(again.allows(token)).toBe(false)
    await removal
    again.invite()
    expect(await again.exchange(again.invitation())).toBeTruthy()
    expect(JSON.parse(await stored())).toHaveLength(1)
  })

  it('verliert nichts, wenn zwei Freigaben derselben Datei gleichzeitig speichern', async () => {
    const one = await pairing(folder, 'profil')
    const two = await pairing(folder, 'profil')
    const tokens = await Promise.all([one.exchange(one.invitation()), two.exchange(two.invitation())])
    expect(JSON.parse(await stored())).toHaveLength(2)
    const again = await pairing(folder, 'profil')
    expect(tokens.map((token) => again.allows(token ?? ''))).toEqual([true, true])
  })

  it('nennt den Schreibfehler eines Entzugs im Protokoll und speichert ihn beim erneuten Versuch', async () => {
    const log = newLog()
    const devices = await pairing(folder, 'profil', log)
    for (let i = 0; i < 2; i++) {
      devices.invite()
      await devices.exchange(devices.invitation())
    }
    const { id } = devices.devices()[0]!
    disk.broken = true
    expect(await devices.manage(id)).toEqual({ reason: 'removal-unsaved' })
    expect(log.error).toHaveBeenCalledOnce()
    expect(await stored()).toContain(id)
    disk.broken = false
    expect(await devices.manage(id)).toBeUndefined()
    expect(await stored()).not.toContain(id)
    expect(devices.devices()).toHaveLength(1)
  })

  it('speichert nach einer gescheiterten Schreibung weiter und behält die übrigen Geräte', async () => {
    const one = await pairing(folder, 'profil')
    const kept = (await one.exchange(one.invitation())) ?? ''
    const two = await pairing(folder, 'profil')
    two.invite()
    disk.broken = true
    await expect(two.exchange(two.invitation())).rejects.toThrow()
    expect([one.allows(kept), two.allows(kept)]).toEqual([true, true])
    disk.broken = false
    one.invite()
    expect(await one.exchange(one.invitation())).toBeTruthy()
    expect(JSON.parse(await stored())).toHaveLength(2)
  })
})
