import type { TabsMessages } from '../de/tabs'

/** Die Leiste der Tabs über dem Hauptbereich (app-rahmen/92, Plan `.scratch/app-rahmen/specs/tabs.md`). */
export const tabs: TabsMessages = {
  bar: 'Tabs',
  workspace: (n: number) => (n === 1 ? 'Workspace' : `Workspace ${n}`),
  newTab: 'New workspace tab',
  kinds: {
    workspace: (panes: number) => `Workspace, ${panes === 1 ? '1 pane' : `${panes} panes`}`,
    loose: 'temporary tab',
    kept: 'tab'
  },
  position: (n: number, of: number) => `Tab ${n} of ${of}`,
  allTabs: 'All tabs',
  search: 'Search tabs',
  noHits: 'No matches',
  moved: (n: number, of: number) => `Moved: tab ${n} of ${of}`,
  close: 'Close tab',
  keep: 'Keep tab',
  closeOthers: 'Close other tabs',
  saveAs: 'Save as workspace …',
  rename: 'Rename …',
  openInNewTab: 'Open in new tab',
  moveToTab: 'Move to tab …',
  moveTargets: 'Move to tab',
  menu: (title: string) => `Actions for ${title}`,
  page: 'Page',
  backgroundNeedsYou: (title: string) => `${title} needs you`,
  backgroundNeedYouBoth: (first: string, second: string) => `${first} and ${second} need you`,
  backgroundNeedYouMany: (n: number) => `${n} tabs need you`
}
