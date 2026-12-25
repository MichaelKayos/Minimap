import type { diagramView as de } from '../de/diagram-view'

export const diagramView: typeof de = {
  title: 'Diagrams',
  loading: 'Drawing the diagram …',
  failed: 'Diagram not drawn',
  notFound: 'File not in the environment',
  openFailed: 'Place not opened',
  invalidAtStart: 'This file is not a valid diagram. The source is shown.',
  tooLarge: 'The diagram is too large to display. The beginning of the source is shown.'
}
