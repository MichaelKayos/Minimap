/**
 * Zuordnung von Arbeitskopien im Bestand (Tickets 49 und 57). `bind` verbindet nur bei
 * eindeutigem Befund. Ist er unklar, wählt der Nutzer mit `relink` ausdrücklich ein bekanntes oder
 * ein neues Projekt; nie automatisch. Jede Arbeitskopie trägt ihren eigenen bestätigten Anker
 * (Schritt aus 57): So bleibt eine manuell gebundene Kopie bekannt, auch wenn ihr Projekt einen
 * anderen Anker hat, und die übrigen Kopien eines Projekts bleiben es ebenso.
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { decideBinding, isSameFolder, type CheckoutFacts } from '../../../shared/work-contexts/binding'
import type { RelinkTarget } from '../../../shared/work-contexts/relink'
import { transaction } from './work-context-schema'
import { nextGeneration, refuse, rowOf } from './work-context-rows'

type Op<K> = Extract<WorkContextRequest, { op: K }>
type Known = Exclude<CheckoutFacts, { kind: 'unreadable' }>

const text = v.string()
const projectRow = v.object({ projectId: text, anchor: text, anchorPath: text })
const checkoutRow = v.object({ ...projectRow.entries, checkoutId: text, path: text, folder: text })

const knownCheckout =
  'SELECT c.checkoutId,c.projectId,c.path,c.folder,coalesce(c.anchor,p.anchor) AS anchor,' +
  'coalesce(c.anchorPath,p.anchorPath) AS anchorPath FROM checkouts c JOIN projects p USING(projectId) WHERE '

/** Das Projekt am Anker der Fakten; `renumbered`, wenn sich seither nur die Nummer des Laufwerks änderte. */
function projectAt(db: DatabaseSync, { anchor, anchorPath }: Known) {
  const columns = 'SELECT projectId,anchor,anchorPath FROM projects WHERE '
  const exact = rowOf(projectRow, db.prepare(columns + 'anchor=?').get(anchor))
  if (exact) return { project: exact, renumbered: false }
  const project = db
    .prepare(columns + 'anchorPath=? ORDER BY created')
    .all(anchorPath)
    .map((row) => rowOf(projectRow, row))
    .find((row) => row && isSameFolder(row.anchor, anchor))
  return { project, renumbered: !!project }
}

/** Die gespeicherten Bindungen, die zu den Fakten passen könnten, und die Entscheidung darüber. */
function decide(db: DatabaseSync, facts: Known) {
  const lookup = (where: string, value: string) => rowOf(checkoutRow, db.prepare(knownCheckout + where).get(value))
  const byPath = lookup('c.path=?', facts.path)
  const byFolder = lookup('c.folder=?', facts.folder)
  const { project: byAnchor, renumbered } = projectAt(db, facts)
  return {
    decision: decideBinding(facts, { byPath, byFolder, byAnchor }),
    involved: [byPath, byFolder, byAnchor],
    renumbered: {
      project: renumbered ? byAnchor?.projectId : undefined,
      checkout: !!byPath && (byPath.folder !== facts.folder || byPath.anchor !== facts.anchor)
    }
  }
}

/** Übernimmt die neue Nummer des Laufwerks in die erkannten Bindungen. */
function renumber(db: DatabaseSync, facts: Known, { project, checkout }: ReturnType<typeof decide>['renumbered']) {
  if (project) db.prepare('UPDATE projects SET anchor=? WHERE projectId=?').run(facts.anchor, project)
  if (checkout)
    db.prepare('UPDATE checkouts SET folder=?,anchor=? WHERE path=?').run(facts.folder, facts.anchor, facts.path)
}

const insertCheckout =
  'INSERT INTO checkouts(checkoutId,projectId,path,folder,confirmed,anchor,anchorPath) VALUES(?,?,?,?,?,?,?)'

export function bind(db: DatabaseSync, { facts, at }: Op<'bind'>) {
  if (facts.kind === 'unreadable') return decideBinding(facts, {})
  return transaction(db, () => {
    const { decision, renumbered } = decide(db, facts)
    if (decision.kind === 'unclear') return decision
    if (decision.kind !== 'known' || renumbered.project || renumbered.checkout) nextGeneration(db)
    renumber(db, facts, renumbered)
    if (decision.kind === 'known')
      return { kind: 'bound', projectId: decision.projectId, checkoutId: decision.checkoutId }
    const projectId = decision.kind === 'join' ? decision.projectId : randomUUID()
    if (decision.kind === 'new')
      db.prepare('INSERT INTO projects VALUES(?,?,?,?,?)').run(
        projectId,
        facts.kind,
        facts.anchor,
        facts.anchorPath,
        at
      )
    const checkoutId = randomUUID()
    db.prepare(insertCheckout).run(checkoutId, projectId, facts.path, facts.folder, at, facts.anchor, facts.anchorPath)
    return { kind: 'bound', projectId, checkoutId }
  })
}

const choiceRow = v.object({ projectId: text, path: text, contexts: v.number() })
/** Die bekannten Projekte, zuerst die zum Befund gehörenden, dann die mit den meisten Ständen. */
export function projects(db: DatabaseSync, { facts }: Op<'projects'>) {
  if (facts.kind === 'unreadable') return refuse('invalid')
  const { decision, involved } = decide(db, facts)
  if (decision.kind !== 'unclear') return refuse('stale')
  const suggested = new Set(involved.flatMap((row) => (row ? [row.projectId] : [])))
  const rows = db
    .prepare(
      'SELECT p.projectId,coalesce((SELECT c.path FROM checkouts c WHERE c.projectId=p.projectId ORDER BY c.confirmed DESC,' +
        'c.rowid DESC LIMIT 1),p.anchorPath) AS path,(SELECT count(*) FROM contexts x WHERE x.projectId=p.projectId) AS contexts ' +
        'FROM projects p ORDER BY contexts DESC,p.created'
    )
    .all()
    .map((row) => rowOf(choiceRow, row))
    .flatMap((row) => (row ? [{ ...row, suggested: suggested.has(row.projectId) }] : []))
  return {
    cause: decision.cause,
    projects: [...rows.filter((row) => row.suggested), ...rows.filter((row) => !row.suggested)]
  }
}

/** Gibt den Anker eines anderen Projekts frei; seine Arbeitskopien behalten ihren eigenen. */
function releaseAnchor(db: DatabaseSync, anchor: string, keep: string | undefined) {
  db.prepare("UPDATE projects SET anchor='released:'||projectId WHERE anchor=? AND projectId IS NOT ?").run(
    anchor,
    keep ?? null
  )
}

/** Das gewählte Projekt mit dem Anker der Fakten; ein neues wird angelegt. */
function targetProject(db: DatabaseSync, facts: Known, target: RelinkTarget, at: number): string | undefined {
  if (target.kind === 'new') {
    releaseAnchor(db, facts.anchor, undefined)
    const projectId = randomUUID()
    db.prepare('INSERT INTO projects VALUES(?,?,?,?,?)').run(projectId, facts.kind, facts.anchor, facts.anchorPath, at)
    return projectId
  }
  if (!db.prepare('SELECT 1 FROM projects WHERE projectId=?').get(target.projectId)) return undefined
  // Weitere Worktrees desselben Repositorys folgen der ausdrücklichen Wahl (D30).
  releaseAnchor(db, facts.anchor, target.projectId)
  db.prepare('UPDATE projects SET anchor=?,anchorPath=? WHERE projectId=?').run(
    facts.anchor,
    facts.anchorPath,
    target.projectId
  )
  return target.projectId
}

/**
 * Bindet eine unklare Arbeitskopie: Ein Ordner, der umzog, behält seine Kopie-ID; eine fremde
 * Bindung am selben Pfad entfällt. Stände und Verknüpfungen bleiben unberührt.
 */
export function relink(db: DatabaseSync, { facts, target, at }: Op<'relink'>) {
  if (facts.kind === 'unreadable') return refuse('invalid')
  return transaction(db, () => {
    if (decide(db, facts).decision.kind !== 'unclear') return refuse('stale')
    const projectId = targetProject(db, facts, target, at)
    if (!projectId) return refuse('not-found')
    nextGeneration(db)
    db.prepare('DELETE FROM checkouts WHERE path=? AND folder<>?').run(facts.path, facts.folder)
    const moved = rowOf(
      v.object({ checkoutId: text }),
      db.prepare('SELECT checkoutId FROM checkouts WHERE folder=?').get(facts.folder)
    )
    const checkoutId = moved?.checkoutId ?? randomUUID()
    if (moved)
      db.prepare('UPDATE checkouts SET projectId=?,path=?,confirmed=?,anchor=?,anchorPath=? WHERE checkoutId=?').run(
        projectId,
        facts.path,
        at,
        facts.anchor,
        facts.anchorPath,
        checkoutId
      )
    else
      db.prepare(insertCheckout).run(
        checkoutId,
        projectId,
        facts.path,
        facts.folder,
        at,
        facts.anchor,
        facts.anchorPath
      )
    return { kind: 'bound', projectId, checkoutId }
  })
}
