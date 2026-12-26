/** Anhänge einer Nachricht auf der Handyseite (Teil von `remote.ts`). */
export const remoteImages = {
  add: 'Hinzufügen',
  paste: 'Einfügen',
  pick: 'Foto',
  file: 'Datei',
  removeFile: (name: string): string => `${name} entfernen`,
  /** Bilder und Dateien zusammen. */
  count: (count: number): string => (count === 1 ? '1 Anhang' : `${count} Anhänge`),
  one: (at: number): string => `Bild ${at}`,
  remove: (at: number): string => `Bild ${at} entfernen`,
  attached: (count: number): string => (count === 1 ? '1 Bild' : `${count} Bilder`),
  ask: 'Was soll damit geschehen?',
  reading: 'Anhang wird vorbereitet',
  waits: 'Senden geht erst nach dem laufenden Auftrag.',
  full: '5 von 5 Anhängen',
  problem: {
    limit: 'Höchstens 5 Anhänge.',
    model: 'Dieses Modell liest keine Bilder.',
    unreadable: 'Bild nicht lesbar.',
    file: 'Nur Textdateien und Bilder.',
    large: 'Datei zu groß.',
    none: 'Kein Bild in der Zwischenablage.',
    denied: 'Kein Zugriff auf die Zwischenablage.',
    here: 'Hier geht nur Text.'
  }
}
