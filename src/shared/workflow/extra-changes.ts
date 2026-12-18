import * as v from 'valibot'
import { patchStamp, reviewScope } from '../git/file-review'
import type { Assignment } from './assignment'
import type { ReviewNote } from './review-notes'

const field = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))
export const extraScope = v.object({ ...reviewScope.entries, head: field, assignment: field })
export const extraChoice = v.object({
  path: field,
  source: v.picklist(['committed', 'open']),
  stamp: patchStamp,
  decision: v.picklist(['accept', 'object', 'clear'])
})
export const extraChoices = v.array(extraChoice)
export type ExtraChoice = v.InferOutput<typeof extraChoice>
export type ExtraScope = v.InferOutput<typeof extraScope>

type Change = Pick<ExtraChoice, 'path' | 'source'> & { from: string | null }
type Scope = Pick<Assignment, 'title' | 'path' | 'description' | 'criteria' | 'sections' | 'sources'>

/** Nur vollständige Pfade als Linkziel, Code oder eigenes Wort. Keine Teiltreffer über Dateinamen. */
function references(paths: Set<string>, text: string) {
  for (const token of text.split(/[\s`"'(),;:<>[\]]+/)) paths.add(token)
  for (const match of text.matchAll(/`([^`\n]+)`|\]\(([^)\n]+)\)/g)) paths.add(match[1] ?? match[2]!)
}
function linkedPaths(original: Scope | null, notes: readonly ReviewNote[]) {
  const paths = new Set<string>()
  if (original) {
    paths.add(original.path)
    for (const text of [
      original.title,
      original.description,
      ...original.criteria,
      ...original.sections.map((item) => item.body)
    ])
      references(paths, text)
    for (const source of original.sources) {
      paths.add(source.path)
      if (source.text) references(paths, source.text)
    }
  }
  // Eine Prüfnotiz ordnet nur die Datei zu, an deren Zeilen sie hängt. Ein Pfad im Notiztext ist keine
  // Beauftragung: „package.json bitte nicht ändern“ darf die Änderung nicht still zuordnen.
  for (const note of notes) {
    if (note.status === 'open' || note.kind === 'draft') continue
    if (note.anchor.kind === 'lines') paths.add(note.anchor.path)
  }
  return paths
}

/** Das Ticket liefert Begründungen, niemals die Entscheidung zur Zusatzänderung. */
export function extraChanges(
  files: readonly Change[],
  original: Scope | null,
  notes: readonly ReviewNote[],
  comments: string
) {
  const paths = linkedPaths(original, notes)
  const explanations = new Map<string, string>()
  const suggestions: string[] = []
  for (const line of comments.split(/\r?\n/)) {
    const reason = /^- Zusatzänderung: (.+?) · (.+)$/.exec(line)
    if (reason?.[2]?.trim()) explanations.set(reason[1]!.trim(), reason[2].trim())
    const suggestion = /^- Vorschlag: (.+)$/.exec(line)
    if (suggestion?.[1]?.trim()) suggestions.push(suggestion[1].trim())
  }
  const items = files
    .filter((file) => !paths.has(file.path) && !(file.from && paths.has(file.from)))
    .map((file) => ({ ...file, explanation: explanations.get(file.path) }))
  return { items, suggestions }
}

export type ExtraChange = ReturnType<typeof extraChanges>['items'][number] & {
  decision: ExtraChoice['decision'] | undefined
}
