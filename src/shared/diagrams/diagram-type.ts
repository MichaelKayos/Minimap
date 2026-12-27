/**
 * Was ein Diagrammtyp mitbringt. Ein neuer Typ ist eine Datei unter `types/` und eine Zeile in `types/index.ts`; Prüfung,
 * Bild, Story, Kommandos und die Anleitung für den Agenten nehmen ihn danach ohne weitere Änderung
 * (Rezept: docs/howto/neuer-diagrammtyp.md).
 */
import type { C4Rule } from '../interactions/c4/model'
import type { InputRule } from '../interactions/reasons'
import type { InteractionArchitectureMessages } from '../i18n/de/interaction-architecture'
import type { Scene } from './scene'
import type { DiagramTheme } from './theme'

/** Die Regeln neben denen des C4-Modells, mit denen eine Diagrammdatei scheitern kann. */
type DocumentRule =
  /** Der Diagrammtyp steht nicht in der Liste. */
  | 'unknown_type'
  /** Ein Schritt der Story nennt ein Diagramm, das es in der Datei nicht gibt. */
  | 'unknown_diagram'
  /** Die Sicht gibt es in diesem Diagramm nicht. */
  | 'unknown_view'
  /** Der Fokus nennt ein Teil, das die Sicht nicht zeigt. */
  | 'unknown_part'
  /** Der Quelltext eines Diagramms ist ungültig; `line` nennt die Zeile. */
  | 'syntax'
  /** Die Form stimmt nicht; dieselben Regeln wie bei den Werkzeugen der Interaktionen. */
  | InputRule

/** Ein abgewiesener Inhalt: Stelle als JSON-Pointer, verletzte Regel und, was dort gültig wäre. */
export interface DiagramProblem {
  reason: 'invalid_input'
  path: string
  rule: C4Rule | DocumentRule
  line?: number
  /** Bei `unknown_field` der Name des Felds. */
  field?: string
  /** Die gültigen Werte oder Felder an dieser Stelle. */
  allowed?: readonly string[]
  /** Bei `outside_boundary` die Grenze der Sicht und die, in der das Teil liegt. */
  boundary?: { view: string; part: string }
}

export const diagramProblem = (path: string, rule: DiagramProblem['rule'], line?: number): DiagramProblem => ({
  reason: 'invalid_input',
  path,
  rule,
  ...(line !== undefined && { line })
})

/** Eine Sicht eines Diagramms: eine Detailstufe oder ein Blickwinkel auf dieselben Daten. */
export interface DiagramView {
  id: string
  kind: string
  title: string
}

/** Die Wörter aus dem Katalog, die in Bildern vorkommen. */
export type DiagramWords = Pick<
  InteractionArchitectureMessages,
  | 'viewKind'
  | 'elementKind'
  | 'assumption'
  | 'legendBoundary'
  | 'legendLink'
  | 'legendAssumedLink'
  | 'link'
  | 'revision'
  | 'environment'
  | 'stepped'
>

interface DrawOptions {
  words: DiagramWords
  theme: DiagramTheme
}

/** Eine Zeichnung: eine Szene, oder fertiges SVG eines fremden Zeichners samt Größe. */
type Drawing = {
  title: string
  /** Die Zeile unter dem Titel, ohne den Stand. */
  subtitle: string
} & ({ scene: Scene } | { svg: string; width: number; height: number })

/** Ein gelesenes, gültiges Diagramm. */
export interface OpenDiagram {
  /** Die erste Sicht gilt, wenn keine genannt ist. */
  views: readonly [DiagramView, ...DiagramView[]]
  /** Hinweise auf Lücken, die das Bild nicht verhindern. */
  hints: readonly { rule: string; target: string }[]
  /** Die Teile mit ihrem Beleg `pfad:zeile`; ohne Beleg eine Annahme. */
  sources: readonly { id: string; label: string; source?: string | undefined }[]
  /** Die IDs, die der Fokus in dieser Sicht nennen darf. */
  partsOf(viewId: string): readonly string[]
  draw(viewId: string, options: DrawOptions): Promise<Drawing | DiagramProblem>
}

/** Titel und Stand der Datei, falls der Inhalt keine eigenen nennt. */
interface DiagramContext {
  title: string
  revision: string
}

export interface DiagramType {
  id: string
  /** Wofür der Typ da ist und wie sein Inhalt aussieht; liest der Agent, darum englisch. */
  purpose: string
  rules: readonly string[]
  /** Ein vollständiger, gültiger Inhalt zum Abschreiben. */
  example: Readonly<Record<string, unknown>>
  /** Eine Stelle des Beispiels für einen Schritt der Story mit Sicht und Fokus. */
  exampleStep?: { view: string; focus: readonly string[] }
  /** Liest fremde Daten; Pfade eines Problems beginnen am Inhalt. */
  open(content: Readonly<Record<string, unknown>>, context: DiagramContext): OpenDiagram | DiagramProblem
}
