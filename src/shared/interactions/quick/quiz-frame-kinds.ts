/**
 * Was der Rahmen zu den Aufgabenarten aus Ticket 39 zeigt, ohne Lösung: die Vorgaben einer Zuordnung ohne ihr Ziel,
 * die Einträge einer Reihenfolge in der Reihenfolge des Autors (`options`), den Lückentext in Stücken und zu einer
 * Bildmarkierung Bild, Textalternative und die Lage der Bereiche; ihre Beschriftungen stehen unter `options`, damit
 * Antworten und Lösungen wie bei einer Mehrfachwahl lesbar sind.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'
import { clozeSegments } from './quiz-content-kinds'
import type { QuizItem } from './quiz-content'

const permille = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(1_000))

export const extendedFrameFields = {
  /** Die Vorgaben einer Zuordnung, ohne ihr Ziel. */
  prompts: v.exactOptional(v.array(v.object({ id: localIdSchema, label: filledText(200) }))),
  /** Der Lückentext: Text und Lücken in ihrer Reihenfolge. */
  segments: v.exactOptional(
    v.array(v.union([v.object({ text: v.pipe(v.string(), v.nonEmpty()) }), v.object({ gap: localIdSchema })]))
  ),
  /** Das Bild einer Markierung, relativ zum Projekt, mit Textalternative. */
  image: v.exactOptional(v.object({ path: v.pipe(v.string(), v.nonEmpty()), alt: filledText(500) })),
  /** Die Lage der Bereiche in Tausendsteln des Bildes. */
  regions: v.exactOptional(
    v.array(v.object({ id: localIdSchema, x: permille, y: permille, width: permille, height: permille }))
  )
}

/** Die zusätzlichen Felder des Rahmens zu einer Aufgabe; leer für die Grundtypen. */
export function extendedFrameOf(item: QuizItem) {
  if (item.kind === 'matching' && item.prompts) return { prompts: item.prompts.map(({ id, label }) => ({ id, label })) }
  if (item.kind === 'cloze' && item.text !== undefined) return { segments: clozeSegments(item.text) }
  if (item.kind !== 'hotspot') return {}
  return {
    ...(item.image && { image: { path: item.image.path, alt: item.image.alt } }),
    ...(item.regions && {
      options: item.regions.map(({ id, label }) => ({ id, label })),
      regions: item.regions.map(({ id, x, y, width, height }) => ({ id, x, y, width, height }))
    })
  }
}
