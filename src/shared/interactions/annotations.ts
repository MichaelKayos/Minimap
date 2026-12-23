/**
 * Markierungen mit Kommentar (agent-driven-interactions/18, Q21, bedienung.md „Prüfen und überarbeiten“): Der Rahmen
 * legt sie an, ohne dass die Seite mithilft. Eine Markierung ist das Ereignis `feedback` der Fassung, die der Nutzer
 * sah; ihr Ort steht im Anker des Ereignisses (`anchorText`, höchstens 200 Zeichen). So gehört sie fest zu ihrer
 * Fassung und übersteht einen Neustart wie jedes Ereignis.
 *
 * Ein Anker nennt die ganze Seite, einen Abschnitt eines Bausteins (ein Objekt mit eindeutiger `id`, wie beim
 * Teilersetzen, Ticket 17) oder eine Stelle einer Custom-Seite in CSS-Pixeln des sichtbaren Ausschnitts, mit dessen
 * Größe (das eingefrorene Bild, auf dem sie gesetzt wurde). Eine Zeile eines Datenknotens (Ticket 37) liest sich als eigener Anker.
 *
 * Kommt eine neue Fassung, bleibt eine Markierung an ihrem Ziel, solange es dasselbe gibt: dieselbe Abschnitts-ID,
 * dieselbe Zeile, die ganze Seite. Sonst ist sie verwaist (`orphaned`) und bleibt in der Liste. Eine Stelle einer
 * Custom-Seite ist in einer anderen Fassung nie prüfbar und verwaist darum immer; nichts wird verschoben.
 */
import * as v from 'valibot'
import { MAX_ANNOTATIONS } from './annotation-limit'
import { pageOf } from './custom-page'
import type { InteractionEvent } from './events'
import { counterSchema, ID_PATTERN } from './ids'
import type { Interaction } from './interaction'
import { anchorKnown } from './quick/compose-comment'
import { quickFrameOf } from './quick/read'
import { refuse, type Refusal } from './reasons'
import { hasSection } from './sections'

/** Größte Koordinate und Bildkante einer Stelle in CSS-Pixeln. */
const MAX_COORDINATE = 100_000

const coordinate = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(MAX_COORDINATE))
const edge = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(MAX_COORDINATE))

/** Der Ort, den der Rahmen schickt: die ganze Seite, ein Abschnitt oder eine Stelle auf dem Bild der Seite. */
export const annotationAnchorSchema = v.variant('kind', [
  v.object({ kind: v.literal('page') }),
  v.object({ kind: v.literal('section'), sectionId: v.pipe(v.string(), v.regex(ID_PATTERN)) }),
  v.object({ kind: v.literal('point'), x: coordinate, y: coordinate, width: edge, height: edge })
])

export type AnnotationAnchor = v.InferOutput<typeof annotationAnchorSchema>

/** Ein gelesener Anker: dazu die Zeile eines Datenknotens (Ticket 37), die nur ihr eigener Weg anlegt. */
export type ReadAnchor = AnnotationAnchor | { kind: 'row'; anchor: string }

const annotationSchema = v.object({
  eventId: v.pipe(v.string(), v.maxLength(64)),
  version: counterSchema,
  anchor: v.union([
    annotationAnchorSchema,
    v.object({ kind: v.literal('row'), anchor: v.pipe(v.string(), v.maxLength(200)) })
  ]),
  comment: v.pipe(v.string(), v.maxLength(2_000)),
  orphaned: v.exactOptional(v.literal(true))
})

/** Die Markierungen einer Frage im Vertrag des Rahmens. */
export const annotationsSchema = v.pipe(v.array(annotationSchema), v.maxLength(MAX_ANNOTATIONS))

/** Eine Markierung mit ihrer Fassung; `orphaned`, wenn die gezeigte Fassung ihr Ziel nicht mehr hat. */
export type Annotation = v.InferOutput<typeof annotationSchema>

/** Der Anker als Text im Ereignis `feedback`. */
export function anchorText(anchor: AnnotationAnchor): string {
  if (anchor.kind === 'page') return 'page'
  if (anchor.kind === 'section') return `section:${anchor.sectionId}`
  return `point:${anchor.x},${anchor.y}@${anchor.width}x${anchor.height}`
}

const POINT = /^point:(\d+),(\d+)@(\d+)x(\d+)$/
const ROW = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}\/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/

/** Ein Anker aus dem Text eines Ereignisses; ein unbekannter Text ist `undefined`. */
export function readAnchor(text: string): ReadAnchor | undefined {
  if (text === 'page') return { kind: 'page' }
  if (text.startsWith('section:')) {
    const read = v.safeParse(annotationAnchorSchema, { kind: 'section', sectionId: text.slice('section:'.length) })
    return read.success ? read.output : undefined
  }
  const point = POINT.exec(text)
  if (point) {
    const [x, y, width, height] = point.slice(1).map(Number)
    const read = v.safeParse(annotationAnchorSchema, { kind: 'point', x, y, width, height })
    return read.success ? read.output : undefined
  }
  return ROW.test(text) ? { kind: 'row', anchor: text } : undefined
}

/** Ob die gezeigte Fassung das Ziel eines Ankers hat; eine Stelle einer Custom-Seite hat sie nie sicher. */
function resolves(interaction: Interaction, anchor: ReadAnchor): boolean {
  if (anchor.kind === 'page') return true
  if (anchor.kind === 'point') return false
  if (anchor.kind === 'section') return hasSection(interaction.content, anchor.sectionId)
  return anchorKnown(quickFrameOf(interaction.content, interaction.schema)?.compose ?? [], anchor.anchor)
}

type Feedback = Extract<InteractionEvent, { kind: 'feedback' }>

/**
 * Die Markierungen einer Frage in der Folge ihrer Ereignisse; mehr als `MAX_ANNOTATIONS` lässt der Rahmen nicht zu
 * (`annotationLimit`), ältere Stände kürzt die Liste auf die neuesten.
 */
export function annotationsOf(interaction: Interaction): Annotation[] {
  return interaction.events
    .filter((event): event is Feedback => event.kind === 'feedback')
    .slice(-MAX_ANNOTATIONS)
    .flatMap((event) => {
      const anchor = readAnchor(event.payload.anchor)
      if (!anchor) return []
      const orphaned = event.version !== interaction.version && !resolves(interaction, anchor)
      return [
        {
          eventId: event.eventId,
          version: event.version,
          anchor,
          comment: event.payload.comment,
          ...(orphaned && { orphaned: true as const })
        }
      ]
    })
}

/**
 * Ob ein Anker zur gezeigten Fassung passt: die ganze Seite immer; ein Abschnitt nur in einem Baustein, dessen Inhalt
 * ihn genau einmal hat; eine Stelle nur auf einer Custom-Seite und nur im Bild, auf dem sie gesetzt wurde.
 */
export function annotationProblem(
  interaction: Interaction,
  anchor: AnnotationAnchor
): Refusal<'invalid_input'> | undefined {
  if (anchor.kind === 'page') return undefined
  const page = pageOf(interaction) !== undefined
  if (anchor.kind === 'section')
    return !page && hasSection(interaction.content, anchor.sectionId) ? undefined : refuse('invalid_input', '/anchor')
  return page && anchor.x <= anchor.width && anchor.y <= anchor.height ? undefined : refuse('invalid_input', '/anchor')
}
