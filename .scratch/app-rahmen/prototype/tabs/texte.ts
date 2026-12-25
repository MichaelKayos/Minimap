/**
 * Neue Texte des Clickdummys app-rahmen/tabs, Deutsch und Englisch. Beim Bau ziehen sie in den Katalog
 * (`src/shared/i18n/<sprache>/tabs.ts`); bis dahin wählt `words()` nach der Sprache der App.
 */
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'

const de = {
  bar: 'Tabs',
  workspace: (n: number) => (n === 1 ? 'Workspace' : `Workspace ${n}`),
  loose: 'loser Tab',
  kept: 'Tab',
  workspaceKind: (panes: number) => `Workspace, ${panes === 1 ? '1 Feld' : `${panes} Felder`}`,
  position: (n: number, of: number) => `Tab ${n} von ${of}`,
  newTab: 'Neuer Workspace-Tab',
  allTabs: 'Alle Tabs',
  search: 'Tabs suchen',
  noHits: 'Kein Tab',
  close: 'Tab schließen',
  closeOthers: 'Andere Tabs schließen',
  keep: 'Tab behalten',
  saveAs: 'Als Workspace speichern …',
  rename: 'Umbenennen …',
  name: 'Name des Workspace',
  menu: (title: string) => `Aktionen für ${title}`,
  moved: (n: number, of: number) => `Verschoben: Tab ${n} von ${of}`,
  backgroundNeedsYou: (title: string) => `${title} braucht dich`,
  pages: {
    grid: 'Sessions',
    archive: 'Archiv',
    ended: 'Beendet',
    settings: 'Einstellungen',
    studio: 'Studio',
    costs: 'Kosten',
    review: 'Review',
    worktree: 'Worktree',
    workContext: 'Arbeitsstand',
    workflows: 'Workflows',
    board: 'Board',
    starting: 'Neue Session',
    page: 'Seite'
  }
}

type Words = typeof de

const en: Words = {
  bar: 'Tabs',
  workspace: (n) => (n === 1 ? 'Workspace' : `Workspace ${n}`),
  loose: 'temporary tab',
  kept: 'Tab',
  workspaceKind: (panes) => `Workspace, ${panes === 1 ? '1 pane' : `${panes} panes`}`,
  position: (n, of) => `Tab ${n} of ${of}`,
  newTab: 'New workspace tab',
  allTabs: 'All tabs',
  search: 'Search tabs',
  noHits: 'No tab',
  close: 'Close tab',
  closeOthers: 'Close other tabs',
  keep: 'Keep tab',
  saveAs: 'Save as workspace …',
  rename: 'Rename …',
  name: 'Workspace name',
  menu: (title) => `Actions for ${title}`,
  moved: (n, of) => `Moved: tab ${n} of ${of}`,
  backgroundNeedsYou: (title) => `${title} needs you`,
  pages: {
    grid: 'Sessions',
    archive: 'Archive',
    ended: 'Ended',
    settings: 'Settings',
    studio: 'Studio',
    costs: 'Costs',
    review: 'Review',
    worktree: 'Worktree',
    workContext: 'Work state',
    workflows: 'Workflows',
    board: 'Board',
    starting: 'New session',
    page: 'Page'
  }
}

export const words = (): Words => (currentLanguage() === 'en' ? en : de)
