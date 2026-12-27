import type { WhiteboardsMessages } from '../de/whiteboards'

/** The whiteboard library: overview, sidebar and storage scope (whiteboards/02). */
export const whiteboards: WhiteboardsMessages = {
  title: 'Whiteboards',
  all: 'All whiteboards',
  groups: 'Groups',
  noGroups: 'No groups',
  empty: 'No whiteboards yet',
  ungrouped: 'Ungrouped',
  search: 'Search whiteboards',
  noMatch: 'No matches',
  sideSearch: 'Search whiteboards and groups',
  hits: 'Results',
  /** Why a tile has no preview (whiteboards/03). */
  problem: {
    missing: 'File missing',
    outside: 'Outside the storage',
    unreadable: 'Not readable',
    tooLarge: 'Too large',
    invalid: 'Not a valid canvas'
  },
  scope: {
    label: 'Storage',
    project: 'Project',
    personal: 'Personal'
  },
  /** Group tree and assignments (whiteboards/04). */
  grouping: {
    newGroup: 'New group',
    newSubgroup: 'New subgroup',
    newSubgroupMenu: 'New subgroup …',
    edit: 'Edit group',
    editMenu: 'Edit group …',
    dissolve: 'Dissolve group',
    dissolveTitle: (name: string) => `Dissolve group “${name}”?`,
    dissolveBoards: 'Whiteboards assigned directly move to “Ungrouped”.',
    dissolveChildren: 'Subgroups move up one level.',
    dissolveConfirm: 'Dissolve',
    name: 'Name',
    parent: 'Parent group',
    topLevel: 'Top level',
    group: 'Group',
    assign: 'Assign group',
    assignMenu: 'Group …',
    create: 'Create',
    save: 'Save',
    cancel: 'Cancel',
    actions: (name: string) => `Actions for ${name}`,
    expand: (name: string) => `Expand ${name}`,
    collapse: (name: string) => `Collapse ${name}`,
    count: (count: number) => (count === 1 ? '1 whiteboard' : `${count} whiteboards`),
    refused: {
      empty: 'Name missing',
      taken: 'Name already used on this level',
      gone: 'Group no longer exists',
      loop: 'A group cannot move into its own subgroup'
    }
  },
  /** Pinning and reordering per view (whiteboards/05). */
  priority: {
    pin: 'Pin',
    unpin: 'Unpin',
    pinBoard: (name: string) => `Pin ${name}`,
    unpinBoard: (name: string) => `Unpin ${name}`,
    pinned: 'Pinned',
    others: 'Other whiteboards',
    noPins: 'None pinned',
    section: (name: string, count: number) => `${name} · ${count}`,
    forward: 'Move forward',
    backward: 'Move back'
  }
}
