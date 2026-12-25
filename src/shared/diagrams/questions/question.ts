/** Eine Frage, die Menschen zu einem Projekt stellen, samt dem Bild, das sie am einfachsten beantwortet. */
export interface DiagramQuestion {
  id: string
  /** Zur Software selbst oder zur Entwicklung des Produkts. */
  area: 'software' | 'product'
  /** In den Worten des Nutzers; liest der Agent, darum englisch. */
  question: string
  /** Wo im Projekt die Antwort steht. */
  read: string
  /** Was das Bild zeigt und was es weglässt. */
  show: string
  /** Eine ganze, einfache Antwort zum Abschreiben: der Satz, seine Erklärung und das Diagramm dazu. */
  example: {
    title: string
    text: string
    diagram: Readonly<Record<string, unknown>> & { type: string }
    focus?: readonly string[]
  }
}
