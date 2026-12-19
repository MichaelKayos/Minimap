/**
 * Was der Bestand für Ableitungen nachschlägt (Ticket 64): die heutigen Tatsachen je Quelle, die
 * Wissensquellen, die eine Session tatsächlich verwendet hat, und wer eine Ableitung sichern darf.
 */
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { AccessScope } from '../../ports/work-context-access'
import { allowed, type Denied } from '../../../shared/work-contexts/access'
import { sectionsDigest, type DerivationFacts, type DerivationSource } from '../../../shared/work-contexts/derivations'
import { lifecycleBlocks } from '../../../shared/work-contexts/lifecycle'
import { selected, sourceSections } from '../../../shared/work-contexts/sources'
import { revisionOf, rowOf } from './work-context-rows'
import { accessOf, decide } from './work-context-access'
import { contextOf } from './work-context-sources'
import { structureOf } from './work-context-structure'

const text = v.string()
const entryRow = v.object({ id: text, section: text, text })

/**
 * Alle Abschnitte einer Fassung ohne Filter nach Rechten. Nur für Prüfsummen: Ein Rechtewechsel
 * allein lässt nichts veralten, nur geänderter Inhalt. Ein Abschnitt hat denselben Inhalt wie in
 * `sectionsAt`, solange er dort angeboten wird.
 */
function allSectionsAt(db: DatabaseSync, projectId: string, contextId: string, revision: number) {
  const content = revisionOf(db, projectId, contextId, revision)
  if ('reason' in content) return undefined
  const entries = content.entries.flatMap((entry) => rowOf(entryRow, entry) ?? [])
  const layouts = structureOf(db, contextId)
  const keys = new Set([...layouts.map((layout) => layout.section), ...entries.map((entry) => entry.section)])
  const open = [...keys].map((section) => ({ section, role: 'read' as const, confirm: false, export: true }))
  return sourceSections(entries, layouts, open)
}

/** Die Prüfsumme der genannten Abschnitte einer Fassung; leer, wenn die Fassung fehlt. */
function digestAt(db: DatabaseSync, projectId: string, contextId: string, revision: number, keys: string[]) {
  return sectionsDigest(selected(allSectionsAt(db, projectId, contextId, revision) ?? [], keys))
}

/** Die heutigen Tatsachen: Fassung, Prüfsumme derselben Abschnitte und Rechte je Quelle. */
export function factsOf(db: DatabaseSync, projectId: string, id: string, at: number): DerivationFacts {
  const home = accessOf(db, { op: 'access', projectId, id })
  return {
    at,
    home: 'reason' in home ? { sections: [], grants: [] } : home,
    source: (source) => {
      const context = contextOf(db, source.contextId)
      if (!context) return undefined
      const access = accessOf(db, { op: 'access', projectId: context.projectId, id: source.contextId })
      if ('reason' in access) return undefined
      const digest = digestAt(db, context.projectId, source.contextId, context.revision, source.sections)
      return { revision: context.revision, digest, access }
    }
  }
}

const useRow = v.object({ contextId: text, revision: v.number(), sections: text })
const keysOf = (value: string): string[] => {
  try {
    return rowOf(v.array(text), JSON.parse(value)) ?? []
  } catch {
    return []
  }
}

/**
 * Die Wissensquellen, die diese Session nachweislich oder ungewiss übermittelt hat (63), je Stand die
 * zuletzt verwendete Fassung. Eine Zusammenfassung des Agenten kann aus ihnen schöpfen und erbt ihre
 * Einschränkungen; ein Widerruf der Quelle sperrt sie deshalb mit.
 */
export function usedSources(db: DatabaseSync, owner: string, session: string, home: string): DerivationSource[] {
  const rows = db
    .prepare(
      "SELECT contextId,revision,sections FROM source_uses WHERE owner=? AND session=? AND outcome IN ('sent','unclear') ORDER BY at,rowid"
    )
    .all(owner, session)
    .flatMap((row) => rowOf(useRow, row) ?? [])
  const latest = new Map(rows.filter((row) => row.contextId !== home).map((row) => [row.contextId, row]))
  return [...latest.values()].flatMap(({ contextId, revision, sections }) => {
    const keys = keysOf(sections)
    if (!keys.length) return []
    const projectId = contextOf(db, contextId)?.projectId
    const digest = projectId ? digestAt(db, projectId, contextId, revision, keys) : sectionsDigest([])
    return [{ contextId, revision, sections: keys, digest }]
  })
}

/**
 * Wer eine Ableitung an diesem Stand sichern oder ändern darf. Abgeschlossen und archiviert sperren
 * alle, pausiert sperrt Agenten (57). Ein Agent sichert nur mit einer Sessionfreigabe als Schreibziel:
 * Dauerrecht und zusätzliche Quelle bleiben nur lesend; die Prüfung ohne Abschnitt antwortet sonst mit
 * `title-reserved`, weil der Stand als Ganzes keinem Abschnitt gehört.
 */
export function writeDenied(db: DatabaseSync, id: string, as?: AccessScope): Denied | undefined {
  const state = contextOf(db, id)?.state ?? 'active'
  const agent = as && as.recipient.kind !== 'user'
  const blocked = lifecycleBlocks(state, agent ? 'other' : 'user')
  if (blocked) return { reason: 'denied', cause: blocked }
  if (!agent) return undefined
  const decision = decide(db, id, as, 'suggest')
  return allowed(decision) || decision.cause === 'title-reserved' ? undefined : decision
}
