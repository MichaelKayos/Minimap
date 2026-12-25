// sandbox-projekt/06: Die Sperre gilt über Prozesse hinweg, und nach einem Absturz ist sie frei.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { instanceLock } from '@src/main/adapters/app-data/instance-lock'

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-sperre-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }))

it('hält sie bis zum Freigeben, auch bei einem zweiten Aufruf', () => {
  const file = join(folder, 'neu', 'sandboxes.lock')
  const first = instanceLock(file)
  const second = instanceLock(file)
  expect(first.acquire()).toBe(true)
  expect(first.acquire()).toBe(true)
  expect(second.acquire()).toBe(false)
  first.dispose()
  expect(second.acquire()).toBe(true)
  second.dispose()
})

it('respektiert einen anderen laufenden Prozess und bekommt sie, sobald er abstürzt', async () => {
  const file = join(folder, 'sandboxes.lock')
  // Ein eigener Prozess mit derselben Sperre; SQLite ist dort dasselbe wie im Adapter.
  const holder = spawn(process.execPath, [
    '-e',
    `const { DatabaseSync } = require('node:sqlite')
     const db = new DatabaseSync(process.argv[1]); db.exec('BEGIN IMMEDIATE')
     console.log('hält'); setInterval(() => db, 1000)`,
    file
  ])
  try {
    await once(holder.stdout, 'data')
    const lock = instanceLock(file)
    expect(lock.acquire()).toBe(false)
    const exited = once(holder, 'exit')
    holder.kill('SIGKILL')
    await exited
    await vi.waitFor(() => expect(lock.acquire()).toBe(true))
    lock.dispose()
  } finally {
    holder.kill('SIGKILL')
  }
})
