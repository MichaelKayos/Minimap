import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import {
  importItemSchema,
  importRunSchema,
  importProfileSchema,
  type ImportState,
  type ImportItem,
  type ImportProfile,
  type ImportRun
} from '../../../shared/outside-import'

const schema = [
  'CREATE TABLE runs(env TEXT,id TEXT,data TEXT NOT NULL, PRIMARY KEY(env,id)) STRICT',
  'CREATE TABLE items(env TEXT,id TEXT,idx INTEGER,data TEXT NOT NULL, PRIMARY KEY(env,id,idx)) STRICT',
  'CREATE TABLE profiles(env TEXT,id TEXT,data TEXT NOT NULL, PRIMARY KEY(env,id)) STRICT',
  'CREATE TABLE settings(key TEXT PRIMARY KEY,bytes INTEGER NOT NULL) STRICT'
]

function transaction(db: DatabaseSync, write: () => void) {
  db.exec('BEGIN IMMEDIATE')
  try {
    write()
    db.exec('COMMIT')
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK')
  }
}

function initialize(db: DatabaseSync) {
  const version = db.prepare('PRAGMA user_version').get()?.['user_version']
  const definitions = db.prepare('SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL').all()
  if (version === 0 && !definitions.length) {
    db.exec(schema.join(';') + '; PRAGMA user_version=1')
    return
  }
  const valid = definitions.every(({ sql }) => typeof sql === 'string' && schema.includes(sql))
  if (version !== 1 || !valid || definitions.length !== schema.length) throw new Error('schema')
}

function decode(data: unknown): unknown {
  return JSON.parse(v.parse(v.string(), data))
}

function journal(db: DatabaseSync) {
  const saveItem = db.prepare('INSERT OR REPLACE INTO items VALUES(?,?,?,?)')
  const getItems = db.prepare('SELECT data FROM items WHERE env=? AND id=? ORDER BY idx')
  function read(env: string, data: unknown): ImportRun {
    const run = v.parse(importRunSchema, decode(data))
    run.items = getItems.all(env, run.id).map((row) => v.parse(importItemSchema, decode(row['data'])))
    return run
  }
  function item(env: string, id: string, index: number, value: ImportItem) {
    saveItem.run(env, id, index, JSON.stringify(value))
  }
  function budget() {
    return v.parse(
      v.number(),
      db.prepare("SELECT bytes FROM settings WHERE key='budget'").get()?.['bytes'] ?? 2_000_000_000
    )
  }
  function removeProfile(env: string, id: string) {
    db.prepare("DELETE FROM profiles WHERE env IN ('',?) AND id=?").run(env, id)
  }
  return {
    close: () => db.close(),
    budget,
    item,
    get(env: string, id: string) {
      const row = db.prepare('SELECT data FROM runs WHERE env=? AND id=?').get(env, id)
      return row ? read(env, row['data']) : undefined
    },
    state(env: string): ImportState {
      const runs = db
        .prepare('SELECT data FROM runs WHERE env=? ORDER BY rowid DESC')
        .all(env)
        .map((row) => read(env, row['data']))
      const profiles = db
        .prepare("SELECT data FROM profiles WHERE env IN ('',?)")
        .all(env)
        .map((row) => v.parse(importProfileSchema, decode(row['data'])))
      return { runs, profiles, budget: budget() }
    },
    setBudget(bytes: number) {
      db.prepare("INSERT OR REPLACE INTO settings VALUES('budget',?)").run(bytes)
    },
    removeProfile,
    saveProfile(env: string, profile: ImportProfile) {
      transaction(db, () => {
        removeProfile(env, profile.id)
        db.prepare('INSERT INTO profiles VALUES(?,?,?)').run(
          profile.global ? '' : env,
          profile.id,
          JSON.stringify(profile)
        )
      })
    },
    insert(env: string, run: ImportRun) {
      transaction(db, () => {
        db.prepare('INSERT INTO runs VALUES(?,?,?)').run(env, run.id, JSON.stringify({ ...run, items: [] }))
        run.items.forEach((value, i) => item(env, run.id, i, value))
      })
    },
    update(env: string, run: ImportRun) {
      db.prepare('UPDATE runs SET data=? WHERE env=? AND id=?').run(JSON.stringify({ ...run, items: [] }), env, run.id)
    }
  }
}

export type ImportJournal = ReturnType<typeof journal>

/** Die öffentliche Portgrenze übersetzt auch Fehler beim Öffnen und bei der Schema-Prüfung. */
export function openJournal(root: string): ImportJournal {
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(root, 'imports.sqlite'))
  try {
    transaction(db, () => initialize(db))
    db.exec('PRAGMA journal_mode=WAL')
    return journal(db)
  } catch (error) {
    db.close()
    throw error
  }
}
