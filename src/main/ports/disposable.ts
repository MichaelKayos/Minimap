/**
 * Was angemeldet ist, meldet sich mit `dispose` wieder ab: ein Zuhörer, eine
 * Route, ein Terminal im Bereich eines Fensters. Die eine Definition für den
 * Hauptprozess; Ports, Adapter, Funktionen und Zusammenbau nutzen sie (architecture/89).
 */
export interface Disposable {
  dispose(): void
}
