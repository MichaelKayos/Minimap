/**
 * Schema und Öffnen des Bestands der Arbeitsstände (Ticket 49). Die Fassung steht in
 * `user_version`. Eine neuere Fassung bleibt Byte für Byte unberührt: Die Prüfung läuft
 * vor jeder schreibenden Verbindung, Transaktion und dem Wechsel der Journalbetriebsart (Forschung 47, wie `prepareVersion` in `worker.ts`).
 */
import { closeSync, openSync, readSync, statSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { WorkContextReason } from '../../../shared/work-contexts/model'

/**
 * Die Schritte der Fassungen: Schritt n hebt Fassung n auf n + 1, Schritt 0 legt Fassung 1 an.
 * Jede Datei, auch eine neue, durchläuft dieselben Schritte ab ihrer Fassung, alle in einer
 * Transaktion mit dem Hochzählen von `user_version`. Revisionen bleiben unverändert; der Stand
 * nennt seine aktuelle. Historie und Konflikte (50), Abschnittsrechte und Freigaben (51), Struktur und
 * Vorlagen (54), Lebenszyklus und Verknüpfungen (57), Zuordnung der Arbeitskopien (75), Sessions und Verwendungen (58), technische Fakten (62) hängen weitere Schritte an.
 */
export type SchemaSteps = readonly (readonly string[])[]
export const SCHEMA_STEPS: SchemaSteps = [
  [
    'CREATE TABLE store(singleton INTEGER PRIMARY KEY CHECK(singleton=1),storeId TEXT NOT NULL,generation INTEGER NOT NULL) STRICT',
    'CREATE TABLE projects(projectId TEXT PRIMARY KEY,kind TEXT NOT NULL,anchor TEXT NOT NULL UNIQUE,anchorPath TEXT NOT NULL,created INTEGER NOT NULL) STRICT',
    'CREATE TABLE checkouts(checkoutId TEXT PRIMARY KEY,projectId TEXT NOT NULL REFERENCES projects,path TEXT NOT NULL UNIQUE,folder TEXT NOT NULL UNIQUE,confirmed INTEGER NOT NULL) STRICT',
    'CREATE TABLE contexts(contextId TEXT PRIMARY KEY,projectId TEXT NOT NULL REFERENCES projects,revision INTEGER NOT NULL,created INTEGER NOT NULL) STRICT',
    'CREATE TABLE revisions(contextId TEXT NOT NULL REFERENCES contexts,revision INTEGER NOT NULL,generation INTEGER NOT NULL,origin TEXT NOT NULL,title TEXT NOT NULL,content TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(contextId,revision)) STRICT',
    'CREATE INDEX contexts_by_project ON contexts(projectId)',
    // Die Kennung des Bestands unterscheidet ihn von Kopien und Sicherungen (Forschung 47).
    'INSERT INTO store VALUES(1,lower(hex(randomblob(16))),0)'
  ],
  // Ticket 50: Einträge statt eines Texts, Herkunft je Revision, Vorgänge, Konflikte und Entwürfe.
  [
    'CREATE TABLE entries(contextId TEXT NOT NULL REFERENCES contexts,entryId TEXT NOT NULL,section TEXT NOT NULL,revision INTEGER NOT NULL,PRIMARY KEY(contextId,entryId)) STRICT',
    // Je Eintrag eine Zeile je Revision, die ihn änderte; `text` NULL heißt gelöscht.
    'CREATE TABLE entry_versions(contextId TEXT NOT NULL,entryId TEXT NOT NULL,revision INTEGER NOT NULL,text TEXT,PRIMARY KEY(contextId,entryId,revision),FOREIGN KEY(contextId,entryId) REFERENCES entries) STRICT',
    'ALTER TABLE revisions ADD COLUMN author TEXT',
    'ALTER TABLE revisions ADD COLUMN sourceSession TEXT',
    'ALTER TABLE revisions ADD COLUMN operationId TEXT',
    'CREATE TABLE operations(operationId TEXT PRIMARY KEY,digest TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES contexts,revision INTEGER NOT NULL) STRICT',
    // `entryId` NULL: der Titel. `proposal` ist die abweichende Fassung als JSON; `resolved` setzt die Entscheidung (55).
    'CREATE TABLE conflicts(conflictId TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES contexts,entryId TEXT,base INTEGER NOT NULL,revision INTEGER NOT NULL,kept INTEGER NOT NULL,proposal TEXT NOT NULL,resolved INTEGER) STRICT',
    'CREATE INDEX conflicts_open ON conflicts(contextId) WHERE resolved IS NULL',
    'CREATE TABLE drafts(draftId TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES contexts,base INTEGER NOT NULL,operationId TEXT NOT NULL,title TEXT,titleBase INTEGER,changes TEXT NOT NULL,saved INTEGER NOT NULL) STRICT',
    'CREATE INDEX drafts_by_context ON drafts(contextId)',
    // Der bisherige Text wird ein Eintrag mit der ID des Stands, mit seiner Fassung je Revision.
    "INSERT INTO entries SELECT contextId,contextId,'notes',min(revision) FROM revisions WHERE content<>'' GROUP BY contextId",
    'INSERT INTO entry_versions SELECT r.contextId,r.contextId,r.revision,r.content FROM revisions r JOIN entries e ON e.contextId=r.contextId AND e.entryId=r.contextId WHERE r.revision>=e.revision',
    'ALTER TABLE revisions DROP COLUMN content'
  ],
  // Ticket 51: Abschnittsrechte und Freigaben je Stand, außerhalb der Revisionen. Ein Widerruf setzt
  // `revoked` und löscht nichts; eine neue Freigabe bekommt eine neue ID (Forschung 47).
  [
    'CREATE TABLE section_rights(contextId TEXT NOT NULL REFERENCES contexts,section TEXT NOT NULL,role TEXT NOT NULL,confirm INTEGER NOT NULL,export INTEGER NOT NULL,changed INTEGER NOT NULL,PRIMARY KEY(contextId,section)) STRICT',
    'CREATE TABLE grants(grantId TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES contexts,scope TEXT NOT NULL,use TEXT NOT NULL,session TEXT,instance TEXT,agent TEXT NOT NULL,account TEXT NOT NULL,created INTEGER NOT NULL,revoked INTEGER) STRICT',
    'CREATE INDEX grants_by_context ON grants(contextId)'
  ],
  // Ticket 54: Struktur je Stand, außerhalb der Revisionen. `section` ist der stabile Schlüssel von
  // Einträgen und Rechten; `name` NULL heißt der Name der Art. Stände ohne Zeilen bleiben, wie sie sind.
  [
    'CREATE TABLE sections(contextId TEXT NOT NULL REFERENCES contexts,section TEXT NOT NULL,kind TEXT NOT NULL,name TEXT,position INTEGER NOT NULL,hidden INTEGER NOT NULL,base INTEGER NOT NULL,changed INTEGER NOT NULL,PRIMARY KEY(contextId,section)) STRICT'
  ],
  // Ticket 56: Meilensteine nennen eine feste Revision, außerhalb der Revisionen. Je Revision ein
  // Name; neu benennen ersetzt ihn. Normale Bearbeitung und Neustart lassen sie unberührt.
  [
    'CREATE TABLE milestones(contextId TEXT NOT NULL REFERENCES contexts,revision INTEGER NOT NULL,name TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(contextId,revision),FOREIGN KEY(contextId,revision) REFERENCES revisions) STRICT'
  ],
  // Ticket 57: Lebenszyklus je Stand außerhalb der Revisionen; `previous` ist der Zustand vor dem
  // Archivieren. Jede Arbeitskopie trägt ihren eigenen bestätigten Anker, damit eine manuelle
  // Wiederverknüpfung (49) hält. Verknüpfungen sind Verweise ohne Fremdschlüssel auf Arbeitskopien:
  // Ein entfernter Worktree lässt sie bestehen.
  [
    "ALTER TABLE contexts ADD COLUMN state TEXT NOT NULL DEFAULT 'active'",
    'ALTER TABLE contexts ADD COLUMN previous TEXT',
    'ALTER TABLE checkouts ADD COLUMN anchor TEXT',
    'ALTER TABLE checkouts ADD COLUMN anchorPath TEXT',
    'UPDATE checkouts SET anchor=(SELECT p.anchor FROM projects p WHERE p.projectId=checkouts.projectId),' +
      'anchorPath=(SELECT p.anchorPath FROM projects p WHERE p.projectId=checkouts.projectId)',
    'CREATE TABLE links(linkId TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES contexts,kind TEXT NOT NULL,ref TEXT NOT NULL,checkoutId TEXT,version TEXT,created INTEGER NOT NULL,UNIQUE(contextId,kind,ref)) STRICT'
  ],
  // Ticket 75: Zuordnung von Ständen und Arbeitskopien über die Kopie-ID, ohne Fremdschlüssel auf
  // Arbeitskopien: Eine Wiederverknüpfung löscht die Bindung am wiederbelegten Pfad, die Zuordnung
  // bleibt als veralteter Verweis. Pfad und Ordner-Identität halten fest, wo sie zuletzt galt.
  [
    'CREATE TABLE assignments(contextId TEXT NOT NULL REFERENCES contexts,checkoutId TEXT NOT NULL,path TEXT NOT NULL,folder TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(contextId,checkoutId)) STRICT',
    'CREATE INDEX assignments_by_checkout ON assignments(checkoutId)'
  ],
  // Ticket 58: Sessions und Stände mit Startort, heutiger Rolle und vorbereitetem Anhang, dazu die
  // Verwendungen des Grundkontexts je Auftrag. Die Session ist eine Kennung, kein Fremdschlüssel.
  [
    'CREATE TABLE session_links(session TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES contexts,origin INTEGER NOT NULL,role TEXT NOT NULL,attachedRevision INTEGER,attachedDigest TEXT,instance TEXT NOT NULL,account TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL,PRIMARY KEY(session,contextId)) STRICT',
    'CREATE TABLE context_uses(session TEXT NOT NULL,commandId TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES contexts,revision INTEGER NOT NULL,outcome TEXT NOT NULL,grantId TEXT,at INTEGER NOT NULL,PRIMARY KEY(session,commandId)) STRICT'
  ],
  // Ticket 61: Vorschläge der Agenten außerhalb der Revisionen. Ein offener Vorschlag ändert keinen
  // Inhalt; `change` ist die Änderung als JSON, der Empfänger steht vollständig dabei, damit die Annahme
  // seine heutigen Rechte erneut prüft. `state`: open, accepted oder rejected; `decidedBy` ist der Vorgang
  // der Annahme. `contributions` macht Beiträge mit Vorgangs-ID idempotent.
  [
    'CREATE TABLE suggestions(suggestionId TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES contexts,operationId TEXT NOT NULL,entryId TEXT NOT NULL,section TEXT NOT NULL,change TEXT NOT NULL,base INTEGER NOT NULL,session TEXT NOT NULL,instance TEXT NOT NULL,agent TEXT NOT NULL,account TEXT NOT NULL,created INTEGER NOT NULL,state TEXT NOT NULL,decided INTEGER,decidedBy TEXT) STRICT',
    'CREATE INDEX suggestions_by_context ON suggestions(contextId,state)',
    'CREATE TABLE contributions(operationId TEXT PRIMARY KEY,digest TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES contexts,revision INTEGER NOT NULL,applied INTEGER NOT NULL) STRICT'
  ],
  // Ticket 63: Wissensquellen je Session mit gespeicherter Versionswahl und bestätigter Auswahl, dazu
  // die tatsächlichen Verwendungen je Auftrag. `owner` ist das Projekt der Session; die Quelle kann
  // einem anderen gehören. Die Session ist eine Kennung, kein Fremdschlüssel. Steht an Stelle 9,
  // hinter 58 (7) und 61 (8).
  [
    'CREATE TABLE session_sources(owner TEXT NOT NULL REFERENCES projects,session TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES contexts,mode TEXT NOT NULL,fixed INTEGER,prepared TEXT,created INTEGER NOT NULL,updated INTEGER NOT NULL,PRIMARY KEY(session,contextId)) STRICT',
    'CREATE INDEX session_sources_by_owner ON session_sources(owner,session)',
    'CREATE TABLE source_uses(owner TEXT NOT NULL REFERENCES projects,session TEXT NOT NULL,commandId TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES contexts,revision INTEGER NOT NULL,sections TEXT NOT NULL,digest TEXT NOT NULL,grantId TEXT NOT NULL,outcome TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(session,commandId,contextId)) STRICT'
  ],
  // Ticket 64: Ableitungen je Stand außerhalb von Revisionen und Einträgen. `origin` ist die Herkunft
  // als JSON, NULL oder unlesbar heißt unklar; `released` die Freigabe eines redigierten Texts mit
  // dessen Prüfsumme. Steht an Stelle 10, hinter 63 (9).
  [
    'CREATE TABLE derivations(derivationId TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES contexts,kind TEXT NOT NULL,text TEXT NOT NULL,origin TEXT,parent TEXT,released TEXT,created INTEGER NOT NULL) STRICT',
    'CREATE INDEX derivations_by_context ON derivations(contextId)'
  ],
  // Ticket 62: technische Fakten außerhalb der Revisionen. `run_targets` hält das Schreibziel einer
  // Session zu Beginn eines Laufs fest (`contextId` NULL: ohne Ziel); `factKey` macht jeden Fakt
  // einmalig. `state`: applied, held, recorded oder discarded; `revision` nennt, wo er in den Inhalt
  // kam. `closing_answers` merkt sich je Anlass die Antwort auf einen Abschlussvorschlag. Steht an
  // Stelle 11, hinter 64 (10).
  [
    'CREATE TABLE run_targets(session TEXT NOT NULL,runId TEXT NOT NULL,contextId TEXT REFERENCES contexts,at INTEGER NOT NULL,PRIMARY KEY(session,runId)) STRICT',
    'CREATE TABLE context_facts(factKey TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES contexts,kind TEXT NOT NULL,outcome TEXT,subject TEXT NOT NULL,source TEXT NOT NULL,session TEXT,runId TEXT,checkoutId TEXT,at INTEGER NOT NULL,text TEXT NOT NULL,state TEXT NOT NULL,revision INTEGER,recorded INTEGER NOT NULL) STRICT',
    'CREATE INDEX context_facts_by_context ON context_facts(contextId,state)',
    'CREATE TABLE closing_answers(contextId TEXT NOT NULL REFERENCES contexts,cause TEXT NOT NULL,decision TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(contextId,cause)) STRICT'
  ],
  // Ticket 67: Austauschfassungen je Stand und Arbeitskopie. `base` ist die letzte bestätigte Fassung,
  // `pending` ein Versuch vor dem Schreiben, beide als JSON ohne Text. Die Arbeitskopie ist eine Kennung
  // ohne Fremdschlüssel. Steht an Stelle 12, als letzter Schritt hinter 62 (11).
  [
    'CREATE TABLE exchanges(contextId TEXT NOT NULL REFERENCES contexts,checkoutId TEXT NOT NULL,base TEXT,pending TEXT,updated INTEGER NOT NULL,PRIMARY KEY(contextId,checkoutId)) STRICT'
  ],
  // Ticket 72: endgültig gelöschte Stände als inhaltsfreie Kennung mit Generation, ohne Namen. Ihre
  // Vorgangs-IDs weisen eine verspätete Wiederholung des Anlegens ab; `deleted_refs` hält je Session
  // fest, dass sie den Stand als Ziel, Grundkontext oder Quelle hatte („Quelle gelöscht“). Steht an
  // Stelle 13, als letzter Schritt hinter 67 (12).
  [
    'CREATE TABLE deletions(contextId TEXT PRIMARY KEY,projectId TEXT NOT NULL REFERENCES projects,generation INTEGER NOT NULL,at INTEGER NOT NULL) STRICT',
    'CREATE TABLE deleted_operations(operationId TEXT PRIMARY KEY,contextId TEXT NOT NULL REFERENCES deletions) STRICT',
    'CREATE TABLE deleted_refs(owner TEXT NOT NULL REFERENCES projects,session TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES deletions,kind TEXT NOT NULL,revision INTEGER,outcome TEXT,at INTEGER NOT NULL,PRIMARY KEY(owner,session,contextId,kind)) STRICT'
  ],
  // Ticket 70: bestätigte Übergaben in einen neuen Chat. Je neuem Chat höchstens eine Bindung an eine
  // Ableitung des Nutzers (64) mit der Prüfsumme des bestätigten Texts und der Identität des Chats.
  // `commandId`, `grantId` und `outcome` (pending, sent, unclear) halten die Verwendung fest;
  // `blocked` den Grund der letzten Ablehnung vor dem Versand. Die Session ist eine Kennung, kein
  // Fremdschlüssel. Steht an Stelle 14, hinter 67 (12) und 72 (13).
  [
    'CREATE TABLE continuations(session TEXT PRIMARY KEY,owner TEXT NOT NULL,contextId TEXT NOT NULL REFERENCES contexts,derivationId TEXT NOT NULL,digest TEXT NOT NULL,source TEXT NOT NULL,instance TEXT NOT NULL,account TEXT NOT NULL,created INTEGER NOT NULL,commandId TEXT,grantId TEXT,outcome TEXT,blocked TEXT,at INTEGER) STRICT',
    'CREATE INDEX continuations_by_owner ON continuations(owner)'
  ],
  // Die Herkunft bleibt auch nach Umbenennen und Wechsel der Arbeitskopie erhalten.
  ['ALTER TABLE contexts ADD COLUMN purpose TEXT']
]

const codes: Partial<Record<number, WorkContextReason>> = {
  1: 'corrupt',
  5: 'busy',
  6: 'busy',
  11: 'corrupt',
  26: 'corrupt'
}
/** Der Grund zu einem Fehler von SQLite; die erweiterten Codes stehen in den oberen Bits. */
export function failureOf(error: unknown): WorkContextReason {
  const read = v.safeParse(v.object({ errcode: v.number() }), error)
  return (read.success && codes[read.output.errcode & 0xff]) || 'storage'
}

type Opened = { db: DatabaseSync } | { reason: WorkContextReason }

/** Ganz oder gar nicht; was `work` wirft, rollt zurück. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK')
  }
}

function versionOf(db: DatabaseSync): number | undefined {
  const version = db.prepare('PRAGMA user_version').get()?.['user_version']
  return typeof version === 'number' && version >= 0 ? version : undefined
}

const MAGIC = 'SQLite format 3\0'
function readFileHead(path: string) {
  const handle = openSync(path, 'r')
  try {
    const head = Buffer.alloc(100)
    return head.subarray(0, readSync(handle, head, 0, head.length, 0))
  } finally {
    closeSync(handle)
  }
}

/** Die Fassung, wie sie nach einem Absturz noch im WAL stehen kann; nur lesend, ohne Checkpoint. */
function versionInWal(path: string, latest: number): WorkContextReason | undefined {
  if (!(statSync(path + '-wal', { throwIfNoEntry: false })?.size ?? 0)) return undefined
  try {
    const db = new DatabaseSync(path, { readOnly: true })
    try {
      const version = versionOf(db)
      if (version === undefined) return 'corrupt'
      return version > latest ? 'unsupported-version' : undefined
    } finally {
      db.close()
    }
  } catch (error) {
    return failureOf(error)
  }
}

/**
 * Prüft die Fassung vor jeder schreibenden Verbindung: zuerst den Kopf der Datei ohne SQLite,
 * bei nicht leerem WAL zusätzlich nur lesend. Fehlt die Datei oder ist sie leer, `undefined`.
 */
function probe(path: string, latest: number): WorkContextReason | undefined {
  let head: Buffer
  try {
    head = readFileHead(path)
  } catch (error) {
    return v.is(v.object({ code: v.literal('ENOENT') }), error) ? undefined : 'storage'
  }
  if (head.length === 0) return undefined
  if (head.length < 100 || head.toString('latin1', 0, MAGIC.length) !== MAGIC) return 'corrupt'
  if (head.readUInt32BE(60) > latest) return 'unsupported-version'
  return versionInWal(path, latest)
}

function upgrade(db: DatabaseSync, steps: SchemaSteps): WorkContextReason | undefined {
  return transaction(db, () => {
    const version = versionOf(db)
    if (version === undefined) return 'corrupt'
    if (version > steps.length) return 'unsupported-version'
    if (version === 0 && db.prepare('SELECT 1 FROM sqlite_schema').get()) return 'corrupt'
    for (const step of steps.slice(version)) for (const sql of step) db.exec(sql)
    db.exec(`PRAGMA user_version=${steps.length}`)
    return undefined
  })
}

const SHAPE =
  'SELECT m.type,m.name,m.tbl_name,p.name AS col,p.type AS kind,p."notnull",p.pk,p.dflt_value FROM sqlite_schema m ' +
  "LEFT JOIN pragma_table_info(m.name) p WHERE m.name NOT LIKE 'sqlite_%' ORDER BY m.type,m.name,p.cid"
/** Tabellen, Spalten und Indizes; unabhängig davon, ob sie mit CREATE oder ALTER entstanden. */
const shapeOf = (db: DatabaseSync) => JSON.stringify(db.prepare(SHAPE).all())

/** Die Gestalt, die die Schritte auf einer leeren Datenbank ergeben. */
function expectedShape(steps: SchemaSteps) {
  const db = new DatabaseSync(':memory:')
  try {
    for (const sql of steps.flat()) db.exec(sql)
    return shapeOf(db)
  } finally {
    db.close()
  }
}

/** Auch eine Datei mit der richtigen Fassung kann fremde oder fehlende Tabellen haben. */
function intact(db: DatabaseSync, steps: SchemaSteps) {
  return shapeOf(db) === expectedShape(steps) && !!db.prepare('SELECT 1 FROM store').get()
}

function prepare(db: DatabaseSync, steps: SchemaSteps, memory: boolean): WorkContextReason | undefined {
  const version = versionOf(db)
  if (version === undefined) return 'corrupt'
  if (version > steps.length) return 'unsupported-version'
  if (db.prepare('PRAGMA quick_check').get()?.['quick_check'] !== 'ok') return 'corrupt'
  if (version < steps.length) {
    const failure = upgrade(db, steps)
    if (failure) return failure
  }
  if (!intact(db, steps) || db.prepare('PRAGMA foreign_key_check').get()) return 'corrupt'
  if (!memory) db.exec('PRAGMA journal_mode=WAL')
  return undefined
}

/** Öffnet den Bestand, legt ihn bei Bedarf an oder hebt ihn auf die aktuelle Fassung. */
export function openStore(path: string, steps: SchemaSteps): Opened {
  const memory = path === ':memory:'
  const refused = memory ? undefined : probe(path, steps.length)
  if (refused) return { reason: refused }
  let db: DatabaseSync | undefined
  try {
    db = new DatabaseSync(path, { timeout: 150 })
    const failure = prepare(db, steps, memory)
    if (!failure) return { db }
    db.close()
    return { reason: failure }
  } catch (error) {
    db?.close()
    return { reason: failureOf(error) }
  }
}
