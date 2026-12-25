import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Job-Objekt und process.exit gehören nur in den Kindprozess des Tests.
function run(script: string) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: join(import.meta.dirname, '../../..'),
    encoding: 'utf8',
    timeout: 10_000
  })
}

describe('Starttest des Windows-Pakets (infrastructure/17)', () => {
  it('erfasst nur die eigene von zwei Instanzen derselben ausführbaren Datei', ({ skip }) => {
    if (process.platform !== 'win32') return skip('Das Job-Objekt gibt es unter Windows.')
    // Auch der Testläufer ist eine Instanz derselben node.exe außerhalb des Jobs.
    const result = run(`
      import { spawn } from 'node:child_process'
      import { createRequire } from 'node:module'
      import { windowsSmokeJob } from './scripts/lib/win-smoke.mjs'
      const addon = createRequire(import.meta.url)('./native/job-object/prebuilds/win32-x64/job_object.node')
      const leftover = windowsSmokeJob(addon)
      const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], { stdio: 'ignore' })
      child.unref()
      console.log(JSON.stringify({ child: child.pid, pids: leftover().map(p => p.pid) }))
    `)
    expect(result.status, result.stderr).toBe(0)
    const { child, pids } = JSON.parse(result.stdout)
    expect(pids).toEqual([child])
    expect(pids).not.toContain(process.pid)
  })

  it.for([
    { title: 'meldet nach 15 s die noch laufende App', exitCode: null },
    { title: 'scheitert auch nach regulärem Ende der App am Restprozess', exitCode: 0 }
  ])('$title und lässt eine neu vergebene PID unberührt', ({ exitCode }, { onTestFinished }) => {
    const work = mkdtempSync(join(tmpdir(), 'minimap-smoke-test-'))
    onTestFinished(() => rmSync(work, { recursive: true, force: true }))
    const result = run(`
      import { finish } from './scripts/lib/smoke.mjs'
      let now = 0
      Date.now = () => now += 10_000
      // Nur das Handle der eigenen App bleibt gültig. PID 42 ist inzwischen fremd.
      const app = { pid: 41, exitCode: ${exitCode}, signalCode: null, kill: () => console.log('App') }
      const leftover = () => [{ pid: 42, name: 'Minimap.exe' }]
      process.kill = pid => console.log('PID ' + pid)
      await finish({ app, leftover, work: ${JSON.stringify(work)}, settle: 0 })
    `)
    expect(result.status).toBe(1)
    expect(result.stdout.trim()).toBe(exitCode === null ? 'App' : '')
    expect(result.stderr.includes('App (PID 41) nach 15 s nicht beendet.')).toBe(exitCode === null)
    expect(result.stderr).toContain('Minimap.exe (42)')
  })
})

describe('Profil der Rauchtests (app-rahmen/79)', () => {
  it('lässt Schließen die App beenden statt sie im Tray zu halten', ({ onTestFinished }) => {
    const profile = mkdtempSync(join(tmpdir(), 'minimap-smoke-'))
    onTestFinished(() => rmSync(profile, { recursive: true, force: true }))
    const result = run(`
      import { seedSmokeProfile } from './scripts/lib/smoke.mjs'
      seedSmokeProfile(${JSON.stringify(profile)}, 'C:\\\\Projekt')
    `)
    expect(result.status).toBe(0)
    const read = (name: string) => JSON.parse(readFileSync(join(profile, name), 'utf8'))
    expect(read('settings.json')).toEqual({ setupAutoOffer: false, closeButton: 'quit' })
    expect(read('environments.json')).toEqual([{ path: 'C:\\Projekt', openedAt: expect.any(Number) }])
  })
})
