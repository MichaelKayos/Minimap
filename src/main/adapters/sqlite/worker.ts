import { DatabaseSync } from 'node:sqlite'
import { parentPort, workerData } from 'node:worker_threads'
import * as v from 'valibot'
import type { StorageRequest, StorageChange, StorageReason } from '../../ports/session-storage'

const schema = `
 CREATE TABLE sessions(sessionId TEXT PRIMARY KEY, generation INTEGER NOT NULL, data TEXT NOT NULL) STRICT;
 CREATE TABLE aliases(provider TEXT,instance TEXT NOT NULL,scope TEXT,account TEXT,thread TEXT,
    sessionId TEXT NOT NULL REFERENCES sessions, PRIMARY KEY(provider,scope,account,thread)) STRICT;
 CREATE TABLE relations(sessionId TEXT REFERENCES sessions,target TEXT REFERENCES sessions,relation TEXT,
    PRIMARY KEY(sessionId,target,relation)) STRICT;
 CREATE TABLE events(sessionId TEXT REFERENCES sessions,generation INTEGER,sequence INTEGER,id TEXT NOT NULL,data TEXT NOT NULL,
    PRIMARY KEY(sessionId,generation,sequence),UNIQUE(sessionId,generation,id)) STRICT;
 CREATE TABLE payload(sessionId TEXT PRIMARY KEY REFERENCES sessions,data TEXT NOT NULL) STRICT;
 CREATE TABLE cache(sessionId TEXT PRIMARY KEY REFERENCES sessions,data TEXT NOT NULL) STRICT;
 CREATE TABLE migration(done INTEGER PRIMARY KEY CHECK(done=1)) STRICT;
 PRAGMA user_version=1;
`

function reason(error: unknown): StorageReason {
  const code = v.safeParse(v.object({ errcode: v.number() }), error)
  if (!code.success) return 'storage'
  // SQLite erweitert die primären Fehlercodes in den oberen Bits.
  switch (code.output.errcode & 255) {
    case 5:
    case 6:
      return 'busy'
    case 1:
    case 11:
    case 26:
      return 'corrupt'
    case 19:
      return 'conflict'
    default:
      return 'storage'
  }
}

// Auch eine Datei mit der richtigen Versionsnummer kann fremde oder fehlende Tabellen haben.
function matchesSchema(db: DatabaseSync) {
  const normalize = (sql: string) => sql.trim().replace(/\s+/gu, ' ')
  const expected = new Set(
    schema
      .split(';')
      .map(normalize)
      .filter((sql) => sql.startsWith('CREATE TABLE'))
  )
  const actual = db.prepare('SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL').all()
  return (
    actual.length === expected.size &&
    actual.every(({ sql }) => typeof sql === 'string' && expected.has(normalize(sql)))
  )
}

function createSchema(db: DatabaseSync) {
  db.exec('BEGIN IMMEDIATE')
  try {
    if (db.prepare('PRAGMA user_version').get()?.['user_version'] !== 0) return 'busy'
    if (db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get()) return 'corrupt'
    db.exec(schema)
    db.exec('COMMIT')
    return undefined
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK')
  }
}

function prepareVersion(db: DatabaseSync): StorageReason | undefined {
  const version = db.prepare('PRAGMA user_version').get()?.['user_version']
  if (typeof version !== 'number' || version < 0) return 'corrupt'
  if (version > 1) return 'unsupported-version'
  if (db.prepare('PRAGMA quick_check').get()?.['quick_check'] !== 'ok') return 'corrupt'
  return version === 0 ? createSchema(db) : undefined
}

function initialize(db: DatabaseSync): StorageReason | undefined {
  const failure = prepareVersion(db)
  if (failure) return failure
  if (!matchesSchema(db)) return 'corrupt'
  if (db.prepare('PRAGMA foreign_key_check').get()) return 'corrupt'
  db.exec('PRAGMA journal_mode=WAL')
  return undefined
}

type Change<K> = Extract<StorageChange, { kind: K }>
function append(db: DatabaseSync, item: Change<'event'>): StorageReason | undefined {
  const { sessionId, generation, sequence, id, data } = item
  const last = db
    .prepare('SELECT COALESCE(MAX(sequence),0) AS last FROM events WHERE sessionId=? AND generation=?')
    .get(sessionId, generation)?.['last']
  if (typeof last !== 'number') return 'corrupt'
  if (sequence > last + 1) return 'gap'
  if (sequence <= last) return 'conflict'
  db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(sessionId, generation, sequence, id, data)
  return undefined
}

function advance(db: DatabaseSync, item: Change<'event' | 'update'>): StorageReason | undefined {
  const { sessionId, generation } = item
  const previous = db.prepare('SELECT generation FROM sessions WHERE sessionId=?').get(sessionId)?.['generation']
  if (typeof previous !== 'number') return 'conflict'
  if (generation < previous) return 'stale'
  if (generation > previous + (item.kind === 'update' ? 1 : 0)) return 'gap'
  if (item.kind === 'event') return append(db, item)
  db.prepare('UPDATE sessions SET generation=?,data=? WHERE sessionId=?').run(generation, item.data, sessionId)
  return undefined
}

function apply(db: DatabaseSync, item: StorageChange): StorageReason | undefined {
  const { sessionId } = item
  switch (item.kind) {
    case 'session':
      db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sessionId, item.generation, item.data)
      break
    case 'event':
    case 'update':
      return advance(db, item)
    case 'alias': {
      const { provider, instance, scope, account, thread } = item.alias
      db.prepare('INSERT INTO aliases VALUES(?,?,?,?,?,?)').run(provider, instance, scope, account, thread, sessionId)
      break
    }
    case 'relation':
      db.prepare('INSERT INTO relations VALUES(?,?,?)').run(sessionId, item.target, item.relation)
      break
    case 'cache':
      if (item.data === null) db.prepare('DELETE FROM cache WHERE sessionId=?').run(sessionId)
      else db.prepare('INSERT OR REPLACE INTO cache VALUES(?,?)').run(sessionId, item.data)
      break
    case 'payload':
      db.prepare('INSERT OR REPLACE INTO payload VALUES(?,?)').run(sessionId, item.data)
  }
  return undefined
}

const migrated = (db: DatabaseSync) => !!db.prepare('SELECT 1 FROM migration').get()
function write(db: DatabaseSync, changes: readonly StorageChange[], migrate: boolean) {
  db.exec('BEGIN IMMEDIATE')
  try {
    if (migrate && (migrated(db) || db.prepare('SELECT 1 FROM sessions LIMIT 1').get())) return { reason: 'conflict' }
    for (const item of changes) {
      const failure = apply(db, item)
      if (failure) return { reason: failure }
    }
    if (migrate) db.exec('INSERT INTO migration VALUES(1)')
    db.exec('COMMIT')
    return true
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK')
  }
}

const overview = "SELECT 'session' AS kind,sessionId,generation,data FROM sessions"
function page(db: DatabaseSync, q: Extract<StorageRequest, { limit: number }>) {
  switch (q.op) {
    case 'page':
      return db.prepare(overview + ' ORDER BY rowid LIMIT ? OFFSET ?').all(q.limit, q.offset)
    case 'relations':
      return db
        .prepare("SELECT 'relation' AS kind,* FROM relations WHERE sessionId=? ORDER BY rowid LIMIT ? OFFSET ?")
        .all(q.id, q.limit, q.offset)
    case 'events':
      return db
        .prepare(
          "SELECT 'event' AS kind,* FROM events WHERE sessionId=? AND generation=? AND sequence>? ORDER BY sequence LIMIT ?"
        )
        .all(q.id, q.generation, q.after, q.limit)
  }
}

function execute(db: DatabaseSync, q: StorageRequest) {
  if ('limit' in q) return page(db, q)
  if ('changes' in q) return write(db, q.changes, q.op === 'migrate')
  switch (q.op) {
    case 'migrated':
      return migrated(db)
    case 'session':
      return db.prepare(overview + ' WHERE sessionId=?').get(q.id)
    case 'payload':
    case 'cache':
      return db.prepare('SELECT data FROM ' + q.op + ' WHERE sessionId=?').get(q.id)?.['data']
    case 'resolve': {
      const { provider, scope, account, thread } = q.key
      return db
        .prepare('SELECT sessionId FROM aliases WHERE provider=? AND scope=? AND account=? AND thread=?')
        .get(provider, scope, account, thread)?.['sessionId']
    }
    case 'close':
      db.close()
      return true
  }
}

/** Eine Verbindung je Arbeits-Thread. Auch nach fehlgeschlagenem Öffnen darf der Aufrufer erneut prüfen. */
export function database(path: string) {
  let connection: DatabaseSync | undefined
  return (request: StorageRequest) => {
    try {
      if (!connection) {
        if (request.op === 'close') return true
        const db = new DatabaseSync(path, { timeout: 150 })
        try {
          const failure = initialize(db)
          if (failure) return { reason: failure }
          connection = db
        } finally {
          if (!connection) db.close()
        }
      }
      const result = execute(connection, request)
      if (request.op === 'close') connection = undefined
      return result
    } catch (error) {
      return { reason: reason(error) }
    }
  }
}

const start = v.safeParse(v.object({ sessionDatabase: v.string() }), workerData)
if (parentPort && start.success) {
  const port = parentPort
  const execute = database(start.output.sessionDatabase)
  port.on('message', (request: StorageRequest) => {
    port.postMessage(execute(request))
    if (request.op === 'close') port.close()
  })
}
