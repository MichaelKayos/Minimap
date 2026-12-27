/**
 * Der Typ `mermaid`: alles, wofür Mermaid eine Schreibweise hat, gezeichnet mit Pele ohne DOM. Der Text ist nicht
 * vertrauenswürdig: Pele maskiert ihn, und Bilder und Links sind aus. Eine Sicht, kein Fokus, keine Belege.
 */
import * as v from 'valibot'
import { filledText } from '../../interactions/ids'
import { diagramProblem, type DiagramType } from '../diagram-type'
import { formProblem } from '../form-problem'
import { DIAGRAM_FONT, THEME_COLORS, type DiagramTheme } from '../theme'

const contentSchema = v.strictObject({
  title: v.optional(filledText(200)),
  code: filledText(20_000)
})

/** Pele färbt über CSS-Variablen; sie gelten nur in diesem Bild. */
const variablesOf = (theme: DiagramTheme): string => {
  const color = THEME_COLORS[theme]
  return `--pele-bg:${color.page};--pele-fg:${color.text};--pele-muted:${color.muted};--pele-line:${color.line};--pele-accent:${color.tone.focus};--pele-surface:${color.box};--pele-surface-alt:${color.box};--pele-border:${color.boundary}`
}

export const mermaidDiagram: DiagramType = {
  id: 'mermaid',
  purpose:
    'Everything Mermaid has a notation for: flowchart, sequenceDiagram, stateDiagram-v2, erDiagram, classDiagram, gantt, timeline, mindmap, journey, gitGraph, architecture-beta and more. Use it for behaviour, data and schedules; use c4 for structure on several levels.',
  rules: [
    'code is Mermaid source. Images and links are not drawn.',
    'One view, no focus and no sources: name the evidence in the text of the story step.',
    'Keep it under about 15 nodes; split a larger one into several diagrams.'
  ],
  example: {
    title: 'Ticket states',
    code: 'stateDiagram-v2\n  [*] --> Open\n  Open --> InReview: work finished\n  InReview --> Open: changes requested\n  InReview --> Closed: accepted\n  Closed --> [*]'
  },
  open(content, context) {
    const read = v.safeParse(contentSchema, content)
    if (!read.success) return formProblem(contentSchema, read.issues)
    const { code, title = context.title } = read.output
    return {
      views: [{ id: 'main', kind: 'mermaid', title }],
      hints: [],
      sources: [],
      partsOf: () => [],
      async draw(_viewId, { theme }) {
        // Erst hier geladen: Wer nur die Liste der Typen braucht, lädt den Zeichner nicht mit.
        const { PeleError, render } = await import('pele')
        try {
          const drawn = render(code, {
            idPrefix: 'mermaid-',
            fontFamily: DIAGRAM_FONT,
            fontSize: 16,
            images: false,
            links: false,
            responsive: false
          })
          const { width, height } = drawn
          return { title, subtitle: '', width, height, svg: `<g style="${variablesOf(theme)}">${drawn.svg}</g>` }
        } catch (error) {
          if (error instanceof PeleError) return diagramProblem('/code', 'syntax', error.line)
          throw error
        }
      }
    }
  }
}
