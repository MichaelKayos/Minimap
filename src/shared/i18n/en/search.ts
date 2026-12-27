import type { SearchMessages } from '../de/search'

export const search: SearchMessages = {
  journal: 'Search native sessions',
  open: 'Search',
  openSessions: 'Search sessions',
  openTitle: (keys: string) => `Search (${keys})`,
  label: 'Search',
  field: 'Search',
  placeholder: (folder: string) => `Search in “${folder}”`,
  placeholderStart: 'Search',
  close: 'Close search',
  hits: 'Results',
  filters: 'Filters',
  noMatch: (query: string) => `Nothing matches “${query}”.`,
  textBusy: 'Searching …',
  textFailed: 'Text search failed.',
  textMissing: 'Text search failed: ripgrep is missing.',
  textFound: (lines: number, files: number, chats = 0, more = false) =>
    `${more ? `${lines}+ matches` : lines === 1 ? '1 match' : `${lines} matches`} in ${[
      ...(files || !chats ? [files === 1 ? '1 file' : `${files} files`] : []),
      ...(chats ? [chats === 1 ? '1 chat' : `${chats} chats`] : [])
    ].join(' and ')}`,
  textLine: (line: number) => `Line ${line}`,
  textMessage: (index: number) => `Message ${index}`,
  tabs: {
    all: 'All',
    sessions: 'Sessions',
    actions: 'Actions',
    tickets: 'Tickets',
    files: 'Files',
    chats: 'Chats',
    text: 'Text'
  },
  groups: {
    quick: 'Quick actions',
    recent: 'Recently used',
    /** Auf der Startseite: die zuletzt geöffneten Ordner (Q26). */
    opened: 'Recently opened',
    sessions: 'Sessions',
    tickets: 'Tickets',
    files: 'Files',
    actions: 'Actions',
    chats: 'Chats',
    worktrees: 'Worktrees',
    shells: 'Terminals',
    folders: 'Folders'
  },
  /** Zustand als Wort und Kontext der Treffer aus Sessions und Tickets (suche/03). */
  hit: {
    archived: 'archived',
    closed: 'closed',
    feature: 'Feature',
    epic: 'Epic'
  },
  more: (group: string) => `All ${group.toLowerCase()}`
}
