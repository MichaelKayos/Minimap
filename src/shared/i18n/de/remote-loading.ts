/** Worauf eine Ansicht der Handyseite wartet (Teil von `remote.ts`, remote-control/374). */
export const remoteLoading = {
  chats: 'Chats kommen vom Rechner',
  messages: 'Nachrichten kommen vom Rechner',
  /** Am Ende eines Chats, der gerade aufgeht (remote-control/339). */
  chat: {
    project: 'Projekt wird geöffnet …',
    history: 'Verlauf wird geladen …',
    messages: 'Neue Nachrichten werden geladen …'
  },
  earlier: 'Ältere Nachrichten kommen vom Rechner',
  details: 'Angaben kommen vom Rechner',
  picture: 'Bild kommt vom Rechner',
  work: 'Arbeit kommt vom Rechner',
  done: 'Erledigtes kommt vom Rechner',
  features: 'Features kommen vom Rechner',
  inbox: 'Inbox kommt vom Rechner',
  projects: 'Projekte kommen vom Rechner',
  agents: 'Agenten kommen vom Rechner',
  projectChecks: 'Checks kommen vom Rechner',
  pages: 'Berichte kommen vom Rechner',
  page: 'Bericht kommt vom Rechner',
  changes: 'Änderungen kommen vom Rechner',
  document: 'Dokument kommt vom Rechner',
  /** Nach einigen Sekunden, statt des Satzes darüber. */
  late: 'Der Rechner braucht länger.',
  /** Teile einer Arbeit, die von der Plattform kommen, etwa „GitHub“. */
  checks: (platform: string): string => `Prüfungen kommen von ${platform}`,
  discussion: (platform: string): string => `Kommentare kommen von ${platform}`,
  platformLate: (platform: string): string => `${platform} braucht länger. Alles andere geht schon.`,
  /** Neben dem Alter ist wenig Platz. */
  platformSlow: (platform: string): string => `${platform} braucht länger.`,
  /** Hinter dem Alter dessen, was schon dasteht. */
  newer: (from: string): string => `Neues kommt von ${from}`,
  newerHere: 'Neues kommt vom Rechner',
  /** Jemand verlangte den Abgleich; mit Git und, wo es das gibt, der Plattform. */
  sync: 'Abgleich mit dem Git-Server läuft',
  syncLate: 'Der Git-Server braucht länger. Alles andere geht schon.',
  /** Davor steht nichts, dahinter das Alter: „Stand: vor 3 Min.“ */
  stand: 'Stand:',
  /** Kurz für „Erneut versuchen“. */
  again: 'Erneut',
  fresh: 'Aktualisiert'
}
