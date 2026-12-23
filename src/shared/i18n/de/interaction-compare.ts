/** Der Vergleich zweier Fassungen im Compose-Baum (agent-driven-interactions/36): Bedienung und Statuswörter. */
export const interactionCompare = {
  /** Die Gruppe „was gezeigt wird“: beide Seiten, eine Fassung oder der Diff. */
  shown: 'Ansicht',
  both: 'Beide',
  diff: 'Unterschiede',
  /** Schalter: die Seiten untereinander statt nebeneinander. */
  rows: 'Untereinander',
  ratio: 'Aufteilung',
  ratioValue: (first: number, second: number) => `${first} : ${second}`,
  sync: 'Gleich rollen',
  fullscreen: 'Vollbild',
  /** Unsichtbar an einer markierten Zeile: Sie steht so nur in dieser Fassung. */
  onlyIn: (label: string) => `Nur in ${label}`,
  counts: (removed: number, added: number) =>
    removed + added === 0 ? 'Keine Unterschiede' : `${removed} entfernt, ${added} hinzugefügt`
}

export type InteractionCompareMessages = typeof interactionCompare
