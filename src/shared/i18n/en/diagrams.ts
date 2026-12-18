import type { Messages } from '../de'
export const diagrams: Messages['diagrams'] = {
  diagram: 'Mermaid diagram',
  theme: 'Diagram colors',
  themes: { document: 'Document', light: 'Light', dark: 'Dark', paper: 'Paper' },
  source: 'Source',
  show: 'Diagram',
  copy: 'Copy source',
  large: 'Full screen',
  svg: 'SVG',
  png: 'PNG',
  copied: 'Source copied',
  failed: 'Could not process the diagram.',
  save: 'Export',
  name: 'File name without extension',
  title: (format) => `Export diagram as ${format}`,
  destination: (path) => `Save next to “${path}”. Existing files are kept.`,
  saved: (path) => `Saved to “${path}”`,
  defaultName: 'Diagram'
}
