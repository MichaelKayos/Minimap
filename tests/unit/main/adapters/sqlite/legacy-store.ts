import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { SchemaSteps } from '@src/main/adapters/sqlite/work-context-schema'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

type Known = Exclude<CheckoutFacts, { kind: 'unreadable' }>
interface LegacyEntry {
  id: string
  section: string
  text: string
}

/**
 * Ein Bestand einer älteren Fassung (ab Fassung 2), mit SQL angelegt: Der heutige Code schreibt
 * schon in Spalten späterer Schritte und kann alte Dateien nicht mehr füllen. Ein Projekt mit einer
 * Arbeitskopie und einem Stand mit einer Revision; `right` setzt ab Fassung 3 ein Abschnittsrecht.
 */
export function legacyStore(
  path: string,
  steps: SchemaSteps,
  facts: Known,
  entries: LegacyEntry[],
  right?: { section: string; role: string; confirm: boolean; export: boolean }
) {
  const db = new DatabaseSync(path)
  try {
    for (const sql of steps.flat()) db.exec(sql)
    db.exec(`PRAGMA user_version=${steps.length}`)
    const projectId = randomUUID()
    const id = randomUUID()
    db.prepare('INSERT INTO projects VALUES(?,?,?,?,1)').run(projectId, facts.kind, facts.anchor, facts.anchorPath)
    db.prepare('INSERT INTO checkouts(checkoutId,projectId,path,folder,confirmed) VALUES(?,?,?,?,1)').run(
      randomUUID(),
      projectId,
      facts.path,
      facts.folder
    )
    db.prepare('INSERT INTO contexts(contextId,projectId,revision,created) VALUES(?,?,1,1000)').run(id, projectId)
    db.prepare(
      "INSERT INTO revisions(contextId,revision,generation,origin,title,created,operationId) VALUES(?,1,1,'user','Stand',1000,?)"
    ).run(id, randomUUID())
    for (const entry of entries) {
      db.prepare('INSERT INTO entries VALUES(?,?,?,1)').run(id, entry.id, entry.section)
      db.prepare('INSERT INTO entry_versions VALUES(?,?,1,?)').run(id, entry.id, entry.text)
    }
    if (right)
      db.prepare('INSERT INTO section_rights VALUES(?,?,?,?,?,1000)').run(
        id,
        right.section,
        right.role,
        right.confirm ? 1 : 0,
        right.export ? 1 : 0
      )
    return { projectId, id }
  } finally {
    db.close()
  }
}
