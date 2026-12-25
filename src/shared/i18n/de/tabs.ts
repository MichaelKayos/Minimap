/** Die Leiste der Tabs über dem Hauptbereich (app-rahmen/92, Plan `.scratch/app-rahmen/specs/tabs.md`). */
export const tabs = {
  /** Name der `tablist`. */
  bar: 'Tabs',
  /** Titel eines unbenannten Workspace-Tabs (app-rahmen/93): „Workspace“, ab dem zweiten „Workspace 2“. */
  workspace: (n: number) => (n === 1 ? 'Workspace' : `Workspace ${n}`),
  /** „+“ in der Leiste. */
  newTab: 'Neuer Workspace-Tab',
  /** Die Art im Namen eines Tabs, nach dem Titel. */
  kinds: {
    workspace: (panes: number) => `Workspace, ${panes === 1 ? '1 Feld' : `${panes} Felder`}`,
    loose: 'loser Tab',
    kept: 'Tab'
  },
  position: (n: number, of: number) => `Tab ${n} von ${of}`,
  /** „Alle Tabs“ rechts in der Leiste: eine Liste mit Suche (app-rahmen/99). */
  allTabs: 'Alle Tabs',
  search: 'Tabs suchen',
  noHits: 'Keine Treffer',
  /** Die Ansage nach Mod+Umschalt+Bild auf/ab (app-rahmen/99). */
  moved: (n: number, of: number) => `Verschoben: Tab ${n} von ${of}`,
  close: 'Tab schließen',
  keep: 'Tab behalten',
  closeOthers: 'Andere Tabs schließen',
  saveAs: 'Als Workspace speichern …',
  rename: 'Umbenennen …',
  /** Im Kontextmenü von Kachel, Baum und Explorer (Entscheidung 5). */
  openInNewTab: 'In neuem Tab öffnen',
  /** Im ⋯-Menü eines Felds (app-rahmen/100): öffnet die Liste der Ziele, die Workspace-Tabs und einen neuen. */
  moveToTab: 'In Tab verschieben …',
  /** Name der Liste der Ziele. */
  moveTargets: 'In Tab verschieben',
  menu: (title: string) => `Aktionen für ${title}`,
  /** Titel, wenn der Tab nichts Benanntes zeigt. */
  page: 'Seite',
  /** Die leise Ansage, wenn ein Tab im Hintergrund dich zu brauchen beginnt (app-rahmen/97), gebündelt. */
  backgroundNeedsYou: (title: string) => `${title} braucht dich`,
  backgroundNeedYouBoth: (first: string, second: string) => `${first} und ${second} brauchen dich`,
  backgroundNeedYouMany: (n: number) => `${n} Tabs brauchen dich`
}

export type TabsMessages = typeof tabs
