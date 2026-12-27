import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, afterEach, expect, it } from 'vitest'
import { defaultImportOptions, type ImportRun } from '@src/shared/outside-import'
import { openJournal } from '@src/main/adapters/sqlite/import-journal'

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'imports-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))
const options = defaultImportOptions()
const profile = { id: 'p', name: 'Bilder', global: false, options }
const run: ImportRun = {
  id: 'r',
  started: 1,
  sources: ['q'],
  options,
  status: 'running',
  items: [
    {
      source: 'q',
      target: 't',
      size: 1,
      sourceStamp: 'a',
      targetStamp: '',
      directory: false,
      sensitive: false,
      conflict: 'none',
      git: 'unknown',
      status: 'pending'
    }
  ]
}

it('trennt Umgebungen und hält Teilerfolge über erneutes Öffnen fest', () => {
  const db = openJournal(root)
  const second = openJournal(root)
  try {
    db.insert('a', run)
    second.insert('b', run)
    db.item('a', 'r', 0, { ...run.items[0]!, status: 'copied', written: 'b' })
    db.saveProfile('a', profile)
    second.saveProfile('a', { ...profile, id: 'g', global: true })
    db.setBudget(55)
    expect(second.state('a').profiles).toHaveLength(2)
    expect(second.state('b').profiles).toHaveLength(1)
    expect(second.get('b', 'r')).toEqual(run)
    expect(() => second.insert('a', run)).toThrow()
  } finally {
    db.close()
    second.close()
  }
  const reopened = openJournal(root)
  try {
    expect(reopened.state('a')).toMatchObject({ budget: 55, runs: [{ items: [{ written: 'b', status: 'copied' }] }] })
    reopened.removeProfile('a', 'g')
    expect(reopened.state('b').profiles).toEqual([])
  } finally {
    reopened.close()
  }
})

it('lässt neuere und fremde Datenbanken in Ruhe', () => {
  const file = join(root, 'imports.sqlite')
  const db = new DatabaseSync(file)
  db.exec('PRAGMA user_version=9')
  db.close()
  expect(() => openJournal(root)).toThrow()
  writeFileSync(file, 'defekt')
  expect(() => openJournal(root)).toThrow()
  expect(() => openJournal(file)).toThrow()
})
