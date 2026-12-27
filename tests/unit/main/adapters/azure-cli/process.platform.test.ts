/**
 * Wie az auf jedem System startet und endet (azure-devops/02): ohne Shell, mit heilen Umlauten, und Abbruch oder
 * Zeitgrenze beenden auch die Kindprozesse. Ein Ersatz für `az` läuft als echter Prozess (`tests/fakes/azure-cli.mjs`).
 */
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { azureCliOn, type AzureCliOptions } from '@src/main/adapters/azure-cli'

const system = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
const standIn = join(import.meta.dirname, '../../../../fakes/azure-cli.mjs')
/** Umlaute, und Zeichen, die eine Shell auslegen würde. */
const connection = { organization: 'nordlicht', project: 'Übersicht Süd (^!)' }

// Echte Prozesse starten unter Last langsam. Vor den Tests, sonst gilt es für den laufenden nicht.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 })

let home: string
beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-az-')))
})
afterEach(() => rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))

const version = { stdout: JSON.stringify({ 'azure-cli': '2.85.0', extensions: { 'azure-devops': '1.0.3' } }) }

function client(answers: Record<string, object>, options: Partial<AzureCliOptions> = {}) {
  writeFileSync(join(home, 'az.json'), JSON.stringify({ version, ...answers }))
  return azureCliOn(system, {
    home,
    bodyFolder: join(home, 'bodys'),
    env: { ...process.env },
    program: () => ({ file: process.execPath, before: [standIn] }),
    ...options
  })
}
const never = () => new AbortController().signal
const childPid = () => Number(readFileSync(join(home, 'child.pid'), 'utf8'))
const alive = (pid: number): boolean => {
  try {
    return process.kill(pid, 0)
  } catch {
    return false
  }
}

it('reicht Umlaute und Sonderzeichen unverändert hin und zurück', async () => {
  const project = { id: 'a1', name: connection.project }
  const devops = { stdout: JSON.stringify({ ...project, state: 'wellFormed' }) }
  expect(await client({ devops }).project(connection, never())).toEqual({ value: project })
  const calls = readFileSync(join(home, 'calls.jsonl'), 'utf8').trim().split('\n')
  const { args } = JSON.parse(calls.at(-1) ?? '') as { args: string[] }
  expect(args).toContain('--project=' + connection.project)
})

it('Abbrechen beendet az samt Kindprozess', async () => {
  const controller = new AbortController()
  const running = client({ devops: { hang: true } }).project(connection, controller.signal)
  await vi.waitFor(() => expect(childPid()).toBeGreaterThan(0), { timeout: 30_000 })
  const pid = childPid()
  expect(alive(pid)).toBe(true)
  controller.abort()
  expect(await running).toEqual({ reason: 'cancelled' })
  await vi.waitFor(() => expect(alive(pid)).toBe(false), { timeout: 10_000 })
})

it('die Zeitgrenze beendet az samt Kindprozess', async () => {
  const slow = client({ version: { hang: true } }, { timeoutMs: 3_000 })
  expect(await slow.project(connection, never())).toEqual({ reason: 'timeout' })
  const pid = childPid()
  await vi.waitFor(() => expect(alive(pid)).toBe(false), { timeout: 10_000 })
})
