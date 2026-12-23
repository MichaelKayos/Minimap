/**
 * Änderungsfolgen (agent-driven-interactions/58): die geänderte Stelle, ihre möglichen Verbraucher mit Distanz und
 * die Prüfbereiche. Erreichbar heißt nur möglicherweise betroffen, nie fehlerhaft; nichts startet einen Test.
 */
export const interactionImpact = {
  graph: 'Abhängigkeiten',
  root: 'Änderung an',
  tests: 'Prüfbereiche',
  start: 'Ausgangspunkt',
  direct: 'Möglicherweise betroffen · direkt',
  indirect: (steps: number) => `Möglicherweise betroffen · indirekt, ${steps} Schritte`,
  unreachable: 'Nicht erreichbar',
  uses: 'nutzt'
}

export type InteractionImpactMessages = typeof interactionImpact
