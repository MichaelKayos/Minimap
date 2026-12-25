/** Die Whiteboard-Bibliothek: Übersicht, Seitenleiste und Speicherbereich (whiteboards/02). */
export const whiteboards = {
  title: 'Whiteboards',
  all: 'Alle Whiteboards',
  groups: 'Gruppen',
  noGroups: 'Keine Gruppen',
  empty: 'Noch keine Whiteboards',
  ungrouped: 'Ohne Gruppe',
  search: 'Whiteboards suchen',
  noMatch: 'Keine Treffer',
  /** Die Suche der Seitenleiste über Boards und Gruppen (whiteboards/08). */
  sideSearch: 'Whiteboards und Gruppen suchen',
  hits: 'Treffer',
  /** Warum eine Kachel keine Vorschau hat (whiteboards/03). */
  problem: {
    missing: 'Datei fehlt',
    outside: 'Außerhalb des Bereichs',
    unreadable: 'Nicht lesbar',
    tooLarge: 'Zu groß',
    invalid: 'Kein gültiges Canvas'
  },
  scope: {
    label: 'Speicherbereich',
    project: 'Projekt',
    personal: 'Persönlich'
  },
  /** Gruppenbaum und Zuordnungen (whiteboards/04). */
  grouping: {
    newGroup: 'Neue Gruppe',
    newSubgroup: 'Neue Untergruppe',
    newSubgroupMenu: 'Neue Untergruppe …',
    edit: 'Gruppe bearbeiten',
    editMenu: 'Gruppe bearbeiten …',
    dissolve: 'Gruppe auflösen',
    dissolveTitle: (name: string) => `Gruppe „${name}“ auflösen?`,
    dissolveBoards: 'Direkt zugeordnete Whiteboards wechseln zu „Ohne Gruppe“.',
    dissolveChildren: 'Untergruppen rücken eine Ebene nach oben.',
    dissolveConfirm: 'Auflösen',
    name: 'Name',
    parent: 'Übergeordnete Gruppe',
    topLevel: 'Oberste Ebene',
    group: 'Gruppe',
    assign: 'Gruppe zuordnen',
    assignMenu: 'Gruppe …',
    create: 'Erstellen',
    save: 'Speichern',
    cancel: 'Abbrechen',
    actions: (name: string) => `Aktionen für ${name}`,
    expand: (name: string) => `${name} aufklappen`,
    collapse: (name: string) => `${name} zuklappen`,
    count: (count: number) => (count === 1 ? '1 Whiteboard' : `${count} Whiteboards`),
    refused: {
      empty: 'Name fehlt',
      taken: 'Name in dieser Ebene schon vergeben',
      gone: 'Gruppe nicht mehr vorhanden',
      loop: 'Eine Gruppe kann nicht in ihre eigene Untergruppe'
    }
  },
  /** Anheften und Umordnen je Ansicht (whiteboards/05). */
  priority: {
    pin: 'Anheften',
    unpin: 'Loslösen',
    pinBoard: (name: string) => `${name} anheften`,
    unpinBoard: (name: string) => `${name} loslösen`,
    pinned: 'Angeheftet',
    others: 'Weitere Whiteboards',
    noPins: 'Keine angeheftet',
    section: (name: string, count: number) => `${name} · ${count}`,
    forward: 'Nach vorne',
    backward: 'Nach hinten'
  }
}

export type WhiteboardsMessages = typeof whiteboards
