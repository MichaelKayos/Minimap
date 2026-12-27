/**
 * Zeichnet Mermaid-Diagramme mit Pele als SVG, ohne DOM, also auch im
 * Arbeits-Thread. Der Text ist nicht vertrauenswürdig: Pele maskiert ihn,
 * lädt keine Bilder und lässt nur Links ins Netz zu.
 */
import { PeleError, renderAsync } from 'pele/lazy'

/** Wie `--sans`, `--mono` und die Schriftgröße der App: Gemessen wird mit der Schrift, die man sieht. */
const SANS = '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif'
const MONO = '"Cascadia Mono", Consolas, Menlo, monospace'

export type Diagram = { svg: string } | { error: string; line: number; column: number }

/** Ist der Code-Block ein Diagramm? Das erste Wort hinter dem Zaun entscheidet. */
export const isDiagram = (info: string): boolean => /^mermaid$/i.test(info.trim().split(/\s+/)[0] ?? '')

// Mehrere Diagramme auf einer Seite dürfen keine IDs teilen.
let count = 0

export async function renderDiagram(code: string, document = false): Promise<Diagram> {
  try {
    const { svg } = await renderAsync(code, {
      idPrefix: `diagram-${++count}-`,
      fontFamily: SANS,
      fontFamilyMono: MONO,
      fontSize: 14,
      images: false,
      links: !document,
      linkSchemes: ['http', 'https']
    })
    return { svg }
  } catch (error) {
    if (error instanceof PeleError) return { error: error.message, line: error.line, column: error.column }
    throw error
  }
}
