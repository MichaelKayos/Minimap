/** Liest eine Diagrammdatei für die Ansicht: ihre Schritte und welcher Stand der Vorschau daraus folgt. */
import { readDiagramDocument, type DiagramTarget } from '../../../shared/diagrams/document'
import type { FilePreview } from '../../../shared/explorer'
import type { ViewMode } from '../preview/file-view'

interface StoryStop extends DiagramTarget {
  title: string
  text: string
}

export interface ShownStory {
  title: string
  revision: string
  stops: readonly StoryStop[]
}

/** Die Story aus dem Text einer Datei; `undefined`, wenn er keine gültige Diagrammdatei ist. */
function storyOf(text: string): ShownStory | undefined {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return undefined
  }
  const document = readDiagramDocument(value)
  if ('reason' in document) return undefined
  const { title, revision, diagrams, story } = document
  // Ohne Story ist jede Sicht ein Schritt, in der Folge der Datei.
  const views = [...diagrams.values()].flatMap((diagram) =>
    diagram.views.map((view): StoryStop => ({ diagram, view, focus: [], title: view.title, text: '' }))
  )
  return { title, revision, stops: story.length ? story : views }
}

/** Der Stand der Ansicht zu dem, was die Vorschau liest, und die Story dazu. */
export function readStory(preview: FilePreview): { mode: ViewMode; story?: ShownStory } {
  if (preview.kind !== 'text') return { mode: 'unavailable' }
  if (preview.truncated) return { mode: 'tooLarge' }
  const story = storyOf(preview.text)
  return story ? { mode: 'readOnly', story } : { mode: 'invalidAtStart' }
}
