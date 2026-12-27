/**
 * Ausfallstrategien (agent-driven-interactions/56): Dienst, Versuchsdauer und Erholung mit synthetischen Werten, die
 * gewählte Strategie und die gerechnete Zeitachse. Jeder Versuch trägt seinen Ausgang als Wort.
 */
export const interactionFailure = {
  service: 'Dienst',
  attempt: 'Versuchsdauer',
  recovery: 'Verfügbar ab',
  ms: (value: number) => `${value.toLocaleString('de-DE')} ms`,
  strategy: 'Bei Fehler',
  strategies: { retry: 'Wiederholen', abort: 'Abbrechen', cache: 'Lokale Kopie' },
  retries: 'Zusätzliche Versuche',
  pause: 'Pause in ms',
  timeline: 'Ablauf · simuliert',
  number: 'Versuch',
  start: 'Start',
  end: 'Ende',
  status: 'Ausgang',
  ok: 'Erfolgreich',
  timeout: 'Zeitüberschreitung',
  outcome: {
    recovered: (ms: string) => `Erholt nach ${ms}`,
    aborted: (ms: string) => `Abbruch nach ${ms}`,
    cached: (ms: string) => `Lokale Kopie nach ${ms} · möglicherweise veraltet`
  }
}

export type InteractionFailureMessages = typeof interactionFailure
