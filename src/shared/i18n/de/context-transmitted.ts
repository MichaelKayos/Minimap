/** Übermittelte Fassungen im Kontext-Popover (M15, Ticket 65; D07, D14, D40). */
export const contextTransmitted = {
  title: 'Arbeitsstände',
  groups: { draft: 'Entwurf', base: 'Grundkontext', loaded: 'Nachgeladen' },
  stages: { draft: 'Noch nicht gesendet', sent: 'Übermittelt', unclear: 'Übermittlung ungewiss' },
  sections: (count: number) => (count === 1 ? '1 Abschnitt' : `${count} Abschnitte`),
  newer: (revision: number) => `Neuere Fassung V${revision}`,
  revoked: 'Freigabe widerrufen',
  /** Ein übermittelter Abschnitt ist heute privat (S-37). */
  withdrawn: 'Zugriff widerrufen',
  untitled: 'Arbeitsstand',
  estimated: (tokens: string) => `ca. ${tokens} Tokens · Geschätzt`,
  unknown: 'Umfang unbekannt',
  /** Drei getrennte Werte je übermitteltem Stand (S-48). */
  values: { transmitted: 'Übermittelt', occupied: 'Belegt', billed: 'Abgerechnet', unknown: 'Unbekannt' }
}
