// Die Warteschlange schwerer Befehle (testarchitektur/101), mit echten Prozessen in einem eigenen Ordner.
import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fits, isSmallMachine, queues, takeTurn, whileLocked } from '../../../scripts/lib/machine-queue.mjs'

const GB = 1024 ** 3
const need = { gb: 8, cpu: 0.5 }

describe('fits', () => {
  it('lässt den Vordersten immer laufen, auch über dem Budget', () => {
    expect(fits({ gb: 10, cpu: 1 }, [], 8)).toBe(true)
  })

  it('hält drei Viertel des Speichers, den anfangs freien Speicher und die Kerne ein', () => {
    expect(fits(need, [need], 64)).toBe(true)
    expect(fits(need, [need], 20)).toBe(false)
    expect(fits(need, [{ ...need, room: 12 }], 64)).toBe(false)
    expect(fits(need, [need, need], 64)).toBe(false)
    expect(fits({ gb: 1, cpu: 0.4 }, [{ gb: 1, cpu: 0.6 }], 64)).toBe(true)
  })
})

describe('isSmallMachine und queues', () => {
  it('zählt höchstens 12 GB als klein, nie in der CI; die Variable geht vor', () => {
    expect(isSmallMachine({}, 8 * GB)).toBe(true)
    expect(isSmallMachine({}, 16 * GB)).toBe(false)
    expect(isSmallMachine({ CI: 'true' }, 8 * GB)).toBe(false)
    expect(isSmallMachine({ MINIMAP_KLEINER_RECHNER: '0' }, 8 * GB)).toBe(false)
    expect(isSmallMachine({ MINIMAP_KLEINER_RECHNER: '1' }, 64 * GB)).toBe(true)
  })

  it('wartet nicht in der CI, abgeschaltet oder unter einem fremden Anteil', () => {
    expect(queues({})).toBe(true)
    for (const env of [{ CI: 'true' }, { MINIMAP_WARTESCHLANGE: 'aus' }, { MINIMAP_WARTESCHLANGE_ANTEIL: 'x' }])
      expect(queues(env)).toBe(false)
  })
})

describe('whileLocked', () => {
  const locked = (code: string) => Object.assign(new Error(code), { code })

  it('versucht es erneut, solange die Datei gesperrt ist, und gibt danach auf, ohne zu werfen', async () => {
    const change = vi.fn().mockImplementationOnce(() => {
      throw locked('EPERM')
    })
    expect(await whileLocked(change, { waitMs: 1 })).toBe(true)
    expect(change).toHaveBeenCalledTimes(2)
    const never = () => {
      throw locked('EBUSY')
    }
    expect(await whileLocked(never, { tries: 3, waitMs: 1 })).toBe(false)
  })

  it('reicht andere Fehler weiter', async () => {
    const full = () => {
      throw locked('ENOSPC')
    }
    await expect(whileLocked(full)).rejects.toThrow('ENOSPC')
  })
})

describe('takeTurn', { timeout: 30_000 }, () => {
  let dir = ''
  let children: ChildProcess[] = []
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'minimap-warteschlange-'))
  })
  afterEach(() => {
    for (const child of children) child.kill('SIGKILL')
    children = []
    // Windows gibt den Ordner erst frei, wenn die beendeten Prozesse wirklich weg sind.
    rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
  })

  const claims = () => readdirSync(dir).filter((file) => file.endsWith('.json'))
  const module = pathToFileURL(join(process.cwd(), 'scripts/lib/machine-queue.mjs')).href
  /** Ein Prozess, der den ganzen Rechner belegt, `los` schreibt und danach `then` ausführt. */
  function start(then: string) {
    const code = `const { takeTurn } = await import(${JSON.stringify(module)})
      await takeTurn('probe', { need: { gb: 1, cpu: 1 }, pollMs: 50 })
      console.log('los'); ${then}`
    const env: NodeJS.ProcessEnv = { ...process.env, MINIMAP_WARTESCHLANGE_ORDNER: dir }
    for (const key of ['CI', 'MINIMAP_WARTESCHLANGE', 'MINIMAP_WARTESCHLANGE_ANTEIL']) delete env[key]
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], { env })
    children.push(child)
    const output = { out: '', err: '' }
    child.stdout.on('data', (data) => (output.out += String(data)))
    child.stderr.on('data', (data) => (output.err += String(data)))
    return { child, output }
  }
  const forever = 'setInterval(() => {}, 1000)'
  const until = (check: () => void) => vi.waitFor(check, { timeout: 15_000, interval: 50 })

  it('lässt den Zweiten warten, nennt, worauf, und startet ihn, wenn der Erste hart endet', async () => {
    const first = start(forever)
    await until(() => expect(first.output.out).toContain('los'))
    const second = start('')
    await until(() => expect(second.output.err).toContain(`probe wartet auf: probe in ${process.cwd()}`))
    expect(second.output.err).toContain(`(Prozess ${first.child.pid})`)
    expect(second.output.out).toBe('')
    first.child.kill('SIGKILL')
    await until(() => expect(second.output.out).toContain('los'))
    if (second.child.exitCode === null) await once(second.child, 'close')
    expect(claims()).toEqual([])
  })

  it('lässt einen Befehl, den der Inhaber startet, nicht auf ihn warten', async () => {
    const nested = `const { spawnSync } = await import('node:child_process')
      const r = spawnSync(process.execPath, ['--input-type=module', '-e', ${JSON.stringify(
        `const { takeTurn } = await import(${JSON.stringify(module)}); await takeTurn('innen', { need: { gb: 1, cpu: 1 } }); console.log('innen los')`
      )}], { encoding: 'utf8', timeout: 10000 }); console.log(r.stdout)`
    const outer = start(nested)
    await until(() => expect(outer.output.out).toContain('innen los'))
    expect(outer.output.err).toBe('')
  })

  it('übersteht viele Befehle zugleich, die einander die Marken lesen', async () => {
    const many = Array.from({ length: 6 }, () => start(''))
    await until(() => expect(many.map(({ output }) => output.out.trim())).toEqual(many.map(() => 'los')))
    expect(many.map(({ output }) => output.err).join('')).not.toContain('Error')
  })

  it('meldet sich regelmäßig und schreibt eine weggeräumte Marke neu', async () => {
    const env = { MINIMAP_WARTESCHLANGE_ORDNER: dir }
    const release = await takeTurn('probe', { env, need: { gb: 1, cpu: 1 }, pollMs: 20, beatMs: 20 })
    const [name = ''] = claims()
    const old = new Date(Date.now() - 120_000)
    utimesSync(join(dir, name), old, old)
    await until(() => expect(statSync(join(dir, name)).mtimeMs).toBeGreaterThan(old.getTime() + 60_000))
    rmSync(join(dir, name))
    await until(() => expect(claims()).toEqual([name]))
    release()
    expect(claims()).toEqual([])
  })

  it('zählt eine Marke ohne Meldung nicht, auch wenn ihre Prozessnummer wieder vergeben ist', async () => {
    const stale = join(dir, '000000000000001-1-alt.json')
    writeFileSync(stale, JSON.stringify({ pid: process.pid, name: 'alt', cwd: dir, gb: 1, cpu: 1 }))
    const old = new Date(Date.now() - 120_000)
    utimesSync(stale, old, old)
    const env = { MINIMAP_WARTESCHLANGE_ORDNER: dir }
    const release = await takeTurn('probe', { env, need: { gb: 1, cpu: 1 }, pollMs: 20 })
    expect(claims()).toHaveLength(1)
    expect(env).toHaveProperty('MINIMAP_WARTESCHLANGE_ANTEIL')
    release()
    expect(claims()).toEqual([])
  })
})
