// Sperre über Prozesse hinweg, für die Zwischenablage der parallelen E2E-Teile.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { acquireLock, processAlive } from '../../../scripts/lib/file-lock.mjs'

let dir: string
let lock: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'minimap-sperre-'))
  lock = join(dir, 'sperre.lock')
})
afterEach(() => rm(dir, { recursive: true, force: true }))

const exists = (path: string) =>
  readFile(path, 'utf8').then(
    () => true,
    () => false
  )

describe('acquireLock', () => {
  it('hält die Sperre als Datei und gibt sie wieder frei', async () => {
    const release = await acquireLock(lock)
    expect(JSON.parse(await readFile(lock, 'utf8'))).toMatchObject({ pid: process.pid })
    await release()
    expect(await exists(lock)).toBe(false)
  })

  it('lässt den Zweiten warten, bis der Erste freigibt', async () => {
    const order: string[] = []
    const first = await acquireLock(lock, { pollMs: 5 })
    const second = acquireLock(lock, { pollMs: 5 }).then((release) => {
      order.push('zweiter')
      return release
    })
    await new Promise((done) => setTimeout(done, 50))
    order.push('erster gibt frei')
    await first()
    await (
      await second
    )()
    expect(order).toEqual(['erster gibt frei', 'zweiter'])
  })

  it('übernimmt die Sperre eines Prozesses, der nicht mehr läuft', async () => {
    await writeFile(lock, JSON.stringify({ pid: 4242, token: 'alt', at: Date.now() }))
    const release = await acquireLock(lock, { pollMs: 5, timeoutMs: 1_000, isAlive: () => false })
    expect(JSON.parse(await readFile(lock, 'utf8'))).toMatchObject({ pid: process.pid })
    await release()
  })

  it('übernimmt eine Sperre, die älter ist als staleMs, auch wenn ihr Prozess läuft', async () => {
    await writeFile(lock, JSON.stringify({ pid: process.pid, token: 'alt', at: Date.now() - 10_000 }))
    const release = await acquireLock(lock, { pollMs: 5, timeoutMs: 1_000, staleMs: 1_000 })
    await release()
    expect(await exists(lock)).toBe(false)
  })

  it('übernimmt eine unlesbare Sperre', async () => {
    await writeFile(lock, 'halb')
    const release = await acquireLock(lock, { pollMs: 5, timeoutMs: 1_000 })
    await release()
  })

  it('gibt nach timeoutMs mit einem Fehler auf, solange der Halter läuft', async () => {
    await writeFile(lock, JSON.stringify({ pid: process.pid, token: 'fremd', at: Date.now() }))
    await expect(acquireLock(lock, { pollMs: 5, timeoutMs: 30 })).rejects.toThrow('nicht frei')
  })

  it('löscht beim Freigeben keine fremde Sperre', async () => {
    const release = await acquireLock(lock)
    const foreign = JSON.stringify({ pid: process.pid, token: 'fremd', at: Date.now() })
    await writeFile(lock, foreign)
    await release()
    expect(await readFile(lock, 'utf8')).toBe(foreign)
  })
})

describe('processAlive', () => {
  it('kennt den eigenen Prozess und keinen ohne Nummer', () => {
    expect(processAlive(process.pid)).toBe(true)
    expect(processAlive(2 ** 30)).toBe(false)
  })
})
