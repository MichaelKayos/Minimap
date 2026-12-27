/** Medien im nativen Verlauf (native-agent-sessions/51): Art, Quelle, Auszug, Grund und Zeitmarken. */
export const nativeMedia = {
  kind: {
    image: 'Bild',
    'pdf-page': 'PDF-Seite',
    audio: 'Audio',
    video: 'Video',
    transcript: 'Transkript'
  },
  source: 'Quelle',
  version: (revision: string) => `Version ${revision}`,
  noVersion: 'Version unbekannt',
  address: 'Adresse',
  presence: {
    excerpt: 'Auszug',
    original: 'Original',
    unchecked: 'Original nicht geprüft'
  },
  page: (page: number, count: number | undefined) => (count ? `Seite ${page} von ${count}` : `Seite ${page}`),
  range: (start: string, end: string) => `${start}–${end}`,
  from: (start: string) => `ab ${start}`,
  reason: {
    external: 'Extern · nicht geladen',
    'no-source': 'Kein lokales Original',
    'no-player': 'Keine Wiedergabe in der App',
    'no-viewer': 'Keine Anzeige in der App',
    type: 'Ungültiges Format',
    missing: 'Datei fehlt',
    'not-a-file': 'Keine Datei',
    outside: 'Außerhalb der Umgebung',
    'too-large': 'Zu groß für die Vorschau',
    failed: 'Nicht lesbar'
  },
  load: 'Vorschau laden',
  loading: 'Wird geladen',
  enlarge: 'Groß anzeigen',
  cues: 'Zeitmarken',
  cueReference: (time: string) => `Ab ${time} als Bezug übernehmen`,
  moreCues: 'Weitere Zeitmarken anzeigen'
}
