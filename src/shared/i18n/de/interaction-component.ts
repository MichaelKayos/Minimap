/**
 * Eigene Komponenten (agent-driven-interactions/60): der Kopf des Bausteins `component` mit Version, die Zahl als
 * Feld und die Definitionen des Agenten im Katalog „Komponenten“ mit Versionswahl und Feldern. Status als Wort.
 */
export const interactionComponent = {
  heading: (title: string, version: number) => `${title} · Version ${version}`,
  /** Ein getippter Text, der keine endliche Zahl ist; er wird nicht gesendet. */
  notNumber: 'Keine Zahl',
  catalog: 'Eigene Komponenten',
  version: 'Version',
  versionOf: (version: number) => `Version ${version}`,
  fields: 'Felder',
  kinds: { text: 'Text', notes: 'Notizen', number: 'Zahl', choice: 'Auswahl', many: 'Mehrfachauswahl' },
  optional: 'Optional',
  required: 'Pflicht'
}

export type InteractionComponentMessages = typeof interactionComponent
