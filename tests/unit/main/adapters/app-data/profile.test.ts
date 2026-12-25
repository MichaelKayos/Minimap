import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { memoryAppData } from '@tests/fakes/app-data'

const root = absolutePath('/repo')
const other = absolutePath('/zweites')
const log = { error: vi.fn() }

describe.each(['Datei', 'Speicherersatz'])('Profil über %s', (backend) => {
  it('trennt Erweiterungen und Umgebungen über mehrere Zugänge hinweg', ({ onTestFinished }) => {
    const folder = mkdtempSync(join(tmpdir(), 'minimap-profil-'))
    onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
    const memory = memoryAppData()
    const open = () =>
      jsonProfile(backend === 'Datei' ? createAppData((name) => join(folder, name)) : memory.appData, log, 'posix')
    const first = open()
    const second = open()
    expect(first.extensions.setSetting('probe', 'farbe', 'rot')).toEqual({ saved: true })
    expect(second.extensions.setSetting('probe', 'breite', 30)).toEqual({ saved: true })
    expect(first.extensions.saveData('probe', { version: 9 })).toEqual({ saved: true })
    expect(first.costs.saveMachine({ label: 'Lokal', machineId: 'workstation' })).toBe(true)
    first.windows.sidebar.remember(root, { kind: 'shell', shell: 'test' })
    expect(first.reviews.saveTimes(root, '.scratch', { a: 25 })).toBe(true)
    const fresh = open()
    expect(fresh.extensions.settings('probe')).toEqual({ farbe: 'rot', breite: 30 })
    expect(fresh.extensions.loadData('probe')).toEqual({ data: { version: 9 } })
    expect(fresh.extensions.loadData('andere')).toEqual({ data: {} })
    expect(fresh.extensions.saveData('../fremd', {})).toEqual({ reason: 'failed' })
    expect(fresh.costs.machine()).toEqual({ ok: true, value: { label: 'Lokal', machineId: 'workstation' } })
    expect(fresh.windows.sidebar.remembered(other)).toBeNull()
    expect(fresh.windows.sidebar.remembered(root)).toEqual({ kind: 'shell', shell: 'test' })
    expect(fresh.reviews.times(root, '.scratch')).toEqual({ a: 25 })
    expect(fresh.reviews.times(other, '.scratch')).toEqual({})
  })
})

it('bestätigt bei neuerem Format weder Freigaben noch das Speichern von Kosten', ({ onTestFinished }) => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-neuer-'))
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
  const text = '{"version":99,"unbekannt":true}'
  const names = ['machine-label.json', 'extension-development.json', 'review-times.json']
  for (const name of names) writeFileSync(join(folder, name), text)
  const profile = jsonProfile(
    createAppData((name) => join(folder, name)),
    log,
    'posix'
  )
  expect(profile.extensions.saveDevelopment({})).toEqual({ reason: 'failed' })
  expect(profile.costs.saveMachine({ label: 'Neu', machineId: 'test' })).toBe(false)
  expect(profile.reviews.saveTimes(root, '.scratch', {})).toBe(false)
  for (const name of names) expect(readFileSync(join(folder, name), 'utf8')).toBe(text)
})

it('lässt accounts.json einer neueren Fassung unverändert (mehrere-konten/02)', ({ onTestFinished }) => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-konten-'))
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
  const text = '{"version":99,"accounts":[{"id":"claude:neu"}]}'
  const file = join(folder, 'accounts.json')
  writeFileSync(file, text)
  const { accounts } = jsonProfile(
    createAppData((name) => join(folder, name)),
    log,
    'posix'
  )
  expect(accounts.read()).toEqual({ ok: false, reason: 'unsupported-version' })
  const change = vi.fn(() => ({ accounts: [] }))
  accounts.update(change)
  expect(change).not.toHaveBeenCalled()
  expect(readFileSync(file, 'utf8')).toBe(text)
  writeFileSync(file, '{"version":1,"accounts":[]}')
  accounts.update(() => undefined)
  expect(readFileSync(file, 'utf8')).toBe('{"version":1,"accounts":[]}')
})
