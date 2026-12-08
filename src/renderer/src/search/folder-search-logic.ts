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

/** Wie eine Suche endet. */
export type Resolution =
  /** Nichts eingegeben und nichts gewählt: Der alte Ordner gilt. */
  | { kind: 'keep' }
  | { kind: 'pick'; folder: string }
  /** Nichts passt: Die Eingabe bleibt stehen, und der alte Ordner gilt nicht. */
  | { kind: 'invalid' }

/**
 * Wer etwas eingegeben oder mit den Pfeiltasten gewählt hat (`moved`), meint
 * den markierten Treffer.
 */
export function resolution(query: string | undefined, moved: boolean, hit: string | undefined): Resolution {
  if (!query && !moved) return { kind: 'keep' }
  return hit === undefined ? { kind: 'invalid' } : { kind: 'pick', folder: hit }
}

/** Der Hinweis unter den Treffern: keiner passt, oder es sind mehr, als zu sehen sind. */
export function hitsNote(count: number): 'noMatch' | 'firstHits' | undefined {
  if (!count) return 'noMatch'
  return count === SHOWN_FOLDER_HITS ? 'firstHits' : undefined
}

/** Wie das Feld auf die offene Liste zeigt: auf die Treffer, den markierten oder den Hinweis. */
export function listAria(
  open: boolean,
  hasList: boolean,
  hitCount: number,
  highlighted: number
): { controls?: string; activeDescendant?: string; describedBy?: string } {
  if (!open) return {}
  // Treffer gibt es nur mit gelesener Liste.
  if (hitCount) return { controls: 'folder-hits', activeDescendant: `folder-hit-${highlighted}` }
  return { ...(hasList ? { controls: 'folder-hits' } : {}), describedBy: 'folder-search-hint' }
}
