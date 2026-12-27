/**
 * Zusammenführen je Eintrag gegen die Ausgangsrevision (D23, ADR 0028). Rein: Der Bestand liest
 * die Stände, diese Funktion entscheidet, was geschrieben wird und wo ein Konflikt entsteht.
 *
 * - Neue Einträge haben eigene IDs und kollidieren nie.
 * - Eine Änderung an einem seit der Basis unveränderten Eintrag gilt.
 * - Haben andere denselben Eintrag inzwischen anders geändert oder gelöscht, oder löscht dieser
 *   Vorgang einen inzwischen geänderten Eintrag, bleibt die vorhandene Fassung im Inhalt und die
 *   abweichende als Konflikt erhalten. Niemand gewinnt still.
 * - Gleiche Ergebnisse auf beiden Seiten sind kein Konflikt.
 */
import type { EntryChange, Proposal } from './entries'

/** Ein Eintrag zu einer Revision; `text: null` heißt gelöscht. */
export interface EntryState {
  section: string
  text: string | null
  /** Die Revision, die diese Fassung schrieb. */
  revision: number
}

export interface MergeInput {
  /** Je betroffenem Eintrag der Stand zur Ausgangsrevision; fehlt er, gab es ihn da nicht. */
  atBase: ReadonlyMap<string, EntryState>
  /** Je betroffenem Eintrag der Stand jetzt; fehlt er, gibt es ihn nicht. */
  now: ReadonlyMap<string, EntryState>
  title: { atBase: string; now: string; next?: string | undefined; keptSince: number }
  changes: readonly EntryChange[]
  /**
   * Einträge, deren Konflikt dieser Vorgang entscheidet (55). Für sie darf eine Bearbeitung eine
   * gelöschte behaltene Fassung ersetzen: Die abweichende oder kombinierte Fassung stellt ihn wieder her.
   */
  resolving?: ReadonlySet<string> | undefined
}

export type EntryWrite =
  | { kind: 'add'; id: string; section: string; text: string }
  | { kind: 'set'; id: string; text: string | null }

interface ConflictDraft {
  entryId: string | null
  kept: number
  proposal: Proposal
}

type MergeOutcome =
  | { reason: 'invalid' }
  | { writes: EntryWrite[]; conflicts: ConflictDraft[]; title: string; changed: boolean }

type Step = EntryWrite | ConflictDraft | 'none' | 'invalid'

function add(change: Extract<EntryChange, { kind: 'add' }>, now: EntryState | undefined): Step {
  const { id, section, text } = change.entry
  if (!now) return { kind: 'add', id, section, text }
  // Ein wiederholtes Anlegen mit gleichem Inhalt wirkt nicht noch einmal.
  return now.section === section && now.text === text ? 'none' : 'invalid'
}

function edit(
  id: string,
  text: string,
  base: EntryState | undefined,
  now: EntryState | undefined,
  restoring = false
): Step {
  if (!now || !base || (base.text === null && !restoring)) return 'invalid'
  if (now.text === text) return 'none'
  if (now.text === base.text) return { kind: 'set', id, text }
  return { entryId: id, kept: now.revision, proposal: { kind: 'edit', text } }
}

function remove(id: string, base: EntryState | undefined, now: EntryState | undefined): Step {
  if (!now || base?.text == null) return 'invalid'
  if (now.text === null) return 'none'
  if (now.text === base.text) return { kind: 'set', id, text: null }
  return { entryId: id, kept: now.revision, proposal: { kind: 'remove' } }
}

function step(change: EntryChange, input: MergeInput): Step {
  const id = change.kind === 'add' ? change.entry.id : change.id
  const now = input.now.get(id)
  if (change.kind === 'add') return add(change, now)
  const base = input.atBase.get(id)
  return change.kind === 'edit' ? edit(id, change.text, base, now, input.resolving?.has(id)) : remove(id, base, now)
}

function renamed(title: MergeInput['title']): { title: string; conflict?: ConflictDraft } {
  const { atBase, now, next, keptSince } = title
  if (next === undefined || next === now) return { title: now }
  if (now === atBase) return { title: next }
  return { title: now, conflict: { entryId: null, kept: keptSince, proposal: { kind: 'rename', title: next } } }
}

export function mergeChanges(input: MergeInput): MergeOutcome {
  const ids = input.changes.map((change) => (change.kind === 'add' ? change.entry.id : change.id))
  if (new Set(ids).size !== ids.length) return { reason: 'invalid' }
  const writes: EntryWrite[] = []
  const conflicts: ConflictDraft[] = []
  for (const change of input.changes) {
    const result = step(change, input)
    if (result === 'invalid') return { reason: 'invalid' }
    if (result === 'none') continue
    if ('kind' in result) writes.push(result)
    else conflicts.push(result)
  }
  const title = renamed(input.title)
  if (title.conflict) conflicts.push(title.conflict)
  const changed = writes.length > 0 || conflicts.length > 0 || title.title !== input.title.now
  return { writes, conflicts, title: title.title, changed }
}
