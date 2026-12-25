/**
 * Die Diagrammdatei: ein Titel, ein Stand, beliebig viele Diagramme jedes Typs und die Story, die durch sie führt.
 * Fremde Daten; jedes Problem nennt Stelle und Regel, damit der Agent es ohne Rückfrage beheben kann.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../interactions/ids'
import { diagramProblem, type DiagramProblem, type DiagramView, type OpenDiagram } from './diagram-type'
import { formProblem } from './form-problem'
import { DIAGRAM_TYPES } from './types'

export const DIAGRAM_FORMAT = 'minimap-diagrams/1'

const stepSchema = v.strictObject({
  title: filledText(120),
  text: filledText(800),
  diagram: localIdSchema,
  view: v.optional(localIdSchema),
  focus: v.optional(v.pipe(v.array(filledText(80)), v.maxLength(50)))
})

const documentSchema = v.strictObject({
  format: v.literal(DIAGRAM_FORMAT),
  title: filledText(200),
  /** Der Commit, an dem das Projekt gelesen wurde. */
  revision: localIdSchema,
  language: v.optional(v.picklist(['de', 'en']), 'en'),
  diagrams: v.pipe(v.record(localIdSchema, v.looseObject({ type: v.string() })), v.minEntries(1), v.maxEntries(20)),
  story: v.optional(v.pipe(v.array(stepSchema), v.maxLength(30)), [])
})

/** Welche Stelle eines Diagramms gezeigt wird. */
export interface DiagramTarget {
  diagram: OpenDiagram
  view: DiagramView
  focus: readonly string[]
}

interface StoryStep extends DiagramTarget {
  title: string
  text: string
}

export interface DiagramDocument {
  title: string
  revision: string
  language: 'de' | 'en'
  diagrams: ReadonlyMap<string, OpenDiagram>
  story: readonly StoryStep[]
}

/** Sucht Diagramm, Sicht und Fokus zusammen; ohne Sicht gilt die erste. `at` ist die Stelle für Probleme. */
export function targetOf(
  diagrams: ReadonlyMap<string, OpenDiagram>,
  wanted: { diagram: string; view?: string | undefined; focus?: readonly string[] | undefined },
  at = ''
): DiagramTarget | DiagramProblem {
  const diagram = diagrams.get(wanted.diagram)
  if (!diagram) return { ...diagramProblem(`${at}/diagram`, 'unknown_diagram'), allowed: [...diagrams.keys()] }
  const view = wanted.view === undefined ? diagram.views[0] : diagram.views.find(({ id }) => id === wanted.view)
  if (!view) return { ...diagramProblem(`${at}/view`, 'unknown_view'), allowed: diagram.views.map(({ id }) => id) }
  const focus = wanted.focus ?? []
  const parts = new Set(diagram.partsOf(view.id))
  const unknown = focus.findIndex((id) => !parts.has(id))
  if (unknown < 0) return { diagram, view, focus }
  return { ...diagramProblem(`${at}/focus/${unknown}`, 'unknown_part'), allowed: [...parts] }
}

/** Liest eine Diagrammdatei aus fremden Daten. */
export function readDiagramDocument(value: unknown): DiagramDocument | DiagramProblem {
  const read = v.safeParse(documentSchema, value)
  if (!read.success) return formProblem(documentSchema, read.issues)
  const { title, revision, language } = read.output
  const diagrams = new Map<string, OpenDiagram>()
  for (const [id, { type: typeId, ...content }] of Object.entries(read.output.diagrams)) {
    const at = `/diagrams/${id}`
    const type = DIAGRAM_TYPES.find((each) => each.id === typeId)
    if (!type) return { ...diagramProblem(`${at}/type`, 'unknown_type'), allowed: DIAGRAM_TYPES.map((each) => each.id) }
    const open = type.open(content, { title, revision })
    if ('reason' in open) return { ...open, path: at + open.path }
    diagrams.set(id, open)
  }
  const story: StoryStep[] = []
  for (const [index, step] of read.output.story.entries()) {
    const target = targetOf(diagrams, step, `/story/${index}`)
    if ('reason' in target) return target
    story.push({ ...target, title: step.title, text: step.text })
  }
  return { title, revision, language, diagrams, story }
}
