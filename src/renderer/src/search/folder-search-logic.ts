/**
 * Was `FolderSearch.vue` über Treffer und das Ende der Suche entscheidet, ohne
 * Oberfläche.
 */

/** So viele Treffer zeigt die Ordnersuche höchstens. */
export const SHOWN_FOLDER_HITS = 50

/** Der Index der Markierung `step` Plätze weiter, rundum. `undefined` ohne Treffer. */
export function steppedHighlight(highlighted: number, step: number, count: number): number | undefined {
  return count ? (highlighted + step + count) % count : undefined
}

/** Die Liste steht offen, solange das Feld den Fokus hat und gesucht wird. */
export function isListOpen(focused: boolean, query: string | undefined): boolean {
  return focused && query !== undefined
}

/** Der Text im Feld: die Eingabe, solange man sucht, sonst der gewählte Ordner. */
export function fieldText(query: string | undefined, folderLabel: string): string {
  return query ?? folderLabel
}

/** Wie eine Suche endet; die Ordnersuche und „Verknüpfen mit“ (sessions/60) teilen das. */
type Resolution<Hit> =
  /** Nichts eingegeben und nichts gewählt: Die alte Wahl gilt. */
  | { kind: 'keep' }
  | { kind: 'pick'; hit: Hit }
  /** Nichts passt: Die Eingabe bleibt stehen, und die alte Wahl gilt nicht. */
  | { kind: 'invalid' }

/**
 * Wer etwas eingegeben oder mit den Pfeiltasten gewählt hat (`moved`), meint
 * den markierten Treffer.
 */
export function resolution<Hit>(query: string | undefined, moved: boolean, hit: Hit | undefined): Resolution<Hit> {
  if (!query && !moved) return { kind: 'keep' }
  return hit === undefined ? { kind: 'invalid' } : { kind: 'pick', hit }
}

/** Der Hinweis unter den Treffern: keiner passt, oder es sind mehr, als zu sehen sind. */
export function hitsNote(count: number): 'noMatch' | 'firstHits' | undefined {
  if (!count) return 'noMatch'
  return count === SHOWN_FOLDER_HITS ? 'firstHits' : undefined
}

/** Ein Hinweis unter den Treffern; nur „keiner passt“ ist Ziel von `aria-describedby` und wird angesagt. */
export interface HitsHint {
  kind: 'noMatch' | 'firstHits' | 'tooManyFolders'
  id?: string
  role?: 'status'
}

/** Die Hinweise unter den Treffern, in ihrer Reihenfolge: erst `hitsNote`, dann „zu viele Ordner“. */
export function hitsHints(count: number, truncated: boolean): HitsHint[] {
  const note = hitsNote(count)
  const hints: HitsHint[] = []
  if (note === 'noMatch') hints.push({ kind: 'noMatch', id: 'folder-search-hint', role: 'status' })
  else if (note === 'firstHits') hints.push({ kind: 'firstHits' })
  if (truncated) hints.push({ kind: 'tooManyFolders' })
  return hints
}

/** Wie das Feld auf die offene Liste zeigt: auf die Treffer, den markierten oder den Hinweis. */
export function listAria(open: boolean, hasList: boolean, hitCount: number, highlighted: number): ComboboxAria {
  if (!open) return {}
  // Treffer gibt es nur mit gelesener Liste.
  if (hitCount) return { controls: 'folder-hits', activeDescendant: `folder-hit-${highlighted}` }
  return { ...(hasList ? { controls: 'folder-hits' } : {}), describedBy: 'folder-search-hint' }
}

/** Worauf das Feld bei offener Liste zeigt (`listAria`). */
export interface ComboboxAria {
  controls?: string
  activeDescendant?: string
  describedBy?: string
}

/** Was eine Taste im Feld bewirkt: Pfeile markieren, Enter ohne Zusatztaste wählt, Esc schließt die Liste. */
type ComboboxKey = 'down' | 'up' | 'enter' | 'escape' | undefined

const PLAIN_KEYS: ReadonlyMap<string, ComboboxKey> = new Map([
  ['ArrowDown', 'down'],
  ['ArrowUp', 'up'],
  ['Escape', 'escape']
])

export function comboboxKey(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>
): ComboboxKey {
  if (event.key !== 'Enter') return PLAIN_KEYS.get(event.key)
  return event.ctrlKey || event.shiftKey || event.altKey || event.metaKey ? undefined : 'enter'
}
