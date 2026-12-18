const { DatabaseSync, backup } = require('node:sqlite')
const { parentPort, workerData } = require('node:worker_threads')
const { join } = require('node:path')
const { statSync, copyFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const root = process.env.SQLITE_PROBE_DIR
const file = join(root, 'test.db')
const image = join(root, 'backup.db')
const inspect = db => db.prepare('PRAGMA integrity_check').get().integrity_check
const version = db => db.prepare('PRAGMA user_version').get().user_version
const count = db => db.prepare('SELECT count(*) AS n FROM sessions').get().n
const ms = start => Math.round((performance.now() - start) * 100) / 100

// Bewusst teurer Kontrollfall für den Vergleich zwischen Hauptprozess und Worker.
function scan() {
  const db = new DatabaseSync(file, { readOnly: true })
  const start = performance.now()
  const size = db.prepare('SELECT sum(length(body)) AS n FROM messages').get().n
  db.close()
  return { size, ms: ms(start) }
}

async function seed() {
  const db = new DatabaseSync(file)
  const sqlite = db.prepare('SELECT sqlite_version() AS version').get().version
  const wal = db.prepare('PRAGMA journal_mode=WAL').get().journal_mode
  assert.equal(wal, 'wal')
  db.exec(`
    CREATE TABLE sessions(id INTEGER PRIMARY KEY, title TEXT NOT NULL, owner INTEGER);
    CREATE TABLE messages(id INTEGER PRIMARY KEY, session INTEGER REFERENCES sessions(id), body TEXT NOT NULL);
    CREATE INDEX by_session ON messages(session, id);
    CREATE VIRTUAL TABLE search USING fts5(body, content='messages', content_rowid='id');
    PRAGMA user_version=1;
    BEGIN IMMEDIATE;
  `)
  const start = performance.now()
  const session = db.prepare('INSERT INTO sessions(id,title) VALUES(?,?)')
  const message = db.prepare('INSERT INTO messages(session,body) VALUES(?,?)')
  for (let i=1; i<=10000; i++) {
    session.run(i, 'Nordlicht ' + i)
    for (let j=0; j<10; j++) message.run(i, 'Probe '.repeat(64) + (j === 0 ? 'Prüfstand ' : 'Lauf ') + i)
  }
  db.exec("INSERT INTO search(search) VALUES('rebuild'); COMMIT")
  const writeMs = ms(start)
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  const bytes = statSync(file).size
  const search = db.prepare("SELECT count(*) AS n FROM search WHERE search MATCH 'Prüfstand'")
  const list = db.prepare('SELECT id,title FROM sessions ORDER BY id DESC LIMIT 100')
  const times = stmt => Array.from({ length: 10 }, () => {
    const t = performance.now()
    stmt.all()
    return ms(t)
  })
  const listMs = times(list)
  const searchMs = times(search)
  assert.equal(list.all().length, 100)
  assert.equal(search.get().n, 10000)
  const other = new DatabaseSync(file, { timeout: 0 })
  db.exec('BEGIN IMMEDIATE; INSERT INTO sessions VALUES (10001, \'Kontrolle\', NULL)')
  assert.equal(count(other), 10000)
  let busy
  try { other.exec('BEGIN IMMEDIATE') } catch (error) { busy = error.errcode }
  assert.equal(busy, 5)
  db.exec('ROLLBACK')
  other.exec('BEGIN IMMEDIATE; COMMIT')
  other.close()
  const backupStart = performance.now()
  await backup(db, image)
  const backupMs = ms(backupStart)
  db.close()
  return { sqlite, wal, bytes, writeMs, listMs, searchMs, busy, backupMs }
}

function interrupt() {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA cache_size=-512;
    BEGIN IMMEDIATE;
    ALTER TABLE sessions ADD COLUMN migrated INTEGER DEFAULT 1;
    UPDATE messages SET body=replace(body, 'Probe', 'Umbau');
    PRAGMA user_version=2;`)
  assert.equal(version(db), 2)
  const uncommittedWalBytes = statSync(file + '-wal').size
  assert.ok(uncommittedWalBytes > 0)
  return { db, uncommittedWalBytes }
}

function recover() {
  const db = new DatabaseSync(file)
  assert.equal(inspect(db), 'ok')
  assert.equal(version(db), 1)
  assert.equal(count(db), 10000)
  assert.ok(!db.prepare("PRAGMA table_info('sessions')").all().some(col => col.name === 'migrated'))
  assert.equal(db.prepare("SELECT count(*) AS n FROM messages WHERE body LIKE 'Probe%'").get().n, 100000)
  db.exec("INSERT INTO search(search,rank) VALUES('integrity-check',1)")
  db.exec('BEGIN IMMEDIATE; ALTER TABLE sessions ADD COLUMN migrated INTEGER DEFAULT 1; PRAGMA user_version=2; COMMIT')
  assert.equal(version(db), 2)
  db.close()
  const restored = join(root, 'restored.db')
  copyFileSync(image, restored)
  const check = new DatabaseSync(restored)
  const result = { rolledBackTo: 1, retriedTo: 2, restoredVersion: version(check), restoredCount: count(check), integrity: inspect(check) }
  assert.equal(result.restoredCount, 10000)
  assert.equal(result.restoredVersion, 1)
  assert.equal(result.integrity, 'ok')
  assert.equal(check.prepare("SELECT count(*) AS n FROM search WHERE search MATCH 'Prüfstand'").get().n, 10000)
  check.close()
  return result
}

function reserve(windowId) {
  const db = new DatabaseSync(file, { timeout: 2000 })
  const changed = db.prepare('UPDATE sessions SET owner=? WHERE id=1 AND owner IS NULL').run(windowId).changes
  db.close()
  return changed
}

module.exports = { scan, interrupt }
if (parentPort) {
  const run = { seed, scan, recover, reserve }[workerData.task]
  Promise.resolve(run(workerData.id)).then(value => parentPort.postMessage(value))
}
