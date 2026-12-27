/**
 * Was die Prüfung einer Datei in einer nativen Session nennt (aus NativeReview.vue gezogen,
 * infrastructure/27): die Grundlage der gewählten Ansicht, die Zeile zum Übernehmen und die Hinweise
 * darunter. Reine Funktionen.
 */
import type { Messages } from '../../../shared/i18n'
import type { NativeReview } from '../../../shared/sessions/native-review'

type ReviewWords = Messages['nativeChat']['review']
type ReviewSide = 'source' | 'diff' | 'patch'

/** Länger lässt sich eine Zeile nicht übernehmen. */
const LONGEST_LINE = 4096

/** Worauf die Ansicht beruht: Stand und Version, die Vergleichsbasis oder die Art des Patches. */
export function reviewBasis(review: NativeReview | undefined, side: ReviewSide, words: ReviewWords): string {
  if (!review) return ''
  if (side === 'patch') return review.partial ? words.partial : words.patchBasis
  if (side === 'diff') return [words.base, review.base, '·', words.scope].join(' ')
  return [words[review.state], review.version ?? '', review.base ? '' : words.noBase].join(' ').trim()
}

/** Der Text der gewählten Zeile, wenn sie gilt und höchstens 4096 Zeichen hat. */
export function selectedLine(text: string | null | undefined, line: number, valid: boolean): string | undefined {
  if (!text || !valid) return undefined
  const value = text.split('\n')[line - 1]
  return value !== undefined && value.length <= LONGEST_LINE ? value : undefined
}

/** Die Hinweise unter der Prüfung: veraltet geprüft, Zeile zu lang, Verweise voll. */
export function reviewHints(
  state: { stale: boolean; tooLong: boolean; referenceFull: boolean },
  words: Pick<Messages, 'nativeChat' | 'nativeReferences'>
) {
  const hints: { text: string; role: 'status' | 'alert' }[] = []
  if (state.stale) hints.push({ text: words.nativeChat.review.stale, role: 'status' })
  if (state.tooLong) hints.push({ text: words.nativeChat.review.longLine, role: 'status' })
  if (state.referenceFull) hints.push({ text: words.nativeReferences.limit, role: 'alert' })
  return hints
}
