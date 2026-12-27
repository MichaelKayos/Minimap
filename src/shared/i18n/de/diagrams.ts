export const diagrams = {
  diagram: 'Mermaid-Diagramm',
  theme: 'Diagrammfarben',
  themes: { document: 'Dokument', light: 'Hell', dark: 'Dunkel', paper: 'Papier' },
  source: 'Quelle',
  show: 'Diagramm',
  copy: 'Quelle kopieren',
  large: 'Vollbild',
  svg: 'SVG',
  png: 'PNG',
  copied: 'Quelle kopiert',
  failed: 'Diagramm konnte nicht verarbeitet werden.',
  save: 'Exportieren',
  name: 'Dateiname ohne Endung',
  title: (format: string) => `Diagramm als ${format} exportieren`,
  destination: (path: string) => `Neben „${path}“ speichern. Bestehende Dateien bleiben erhalten.`,
  saved: (path: string) => `Gespeichert unter „${path}“`,
  defaultName: 'Diagramm'
}
