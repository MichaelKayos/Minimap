/** Work contexts (M15, ticket 57): lifecycle, archive, links and folder assignment. */
export const workContextLifecycle = {
  state: 'State',
  menu: (state: string) => `Change state ${state}`,
  actions: {
    pause: 'Pause',
    resume: 'Resume',
    complete: 'Complete',
    archive: 'Archive',
    restore: 'Restore'
  },
  reopen: 'Reopen',
  confirmComplete: 'Complete work context?',
  keepWorking: 'Keep working',
  notices: { paused: 'Automation paused', completed: 'Read only', archived: 'Read only' },
  archive: 'Archive',
  archiveList: 'Archived work contexts',
  emptyArchive: 'No archived work contexts',
  links: {
    title: 'Links',
    none: 'No links',
    kinds: { feature: 'Feature', ticket: 'Ticket', branch: 'Branch', file: 'File' },
    statuses: { current: 'Current', changed: 'Changed', missing: 'Missing', unknown: 'Not checkable' },
    elsewhere: 'Other working copy',
    kind: 'Link type',
    ref: 'Reference',
    add: 'Link',
    remove: (label: string) => `Remove ${label}`,
    adopt: 'Adopt version'
  },
  relink: {
    title: 'Assign folder',
    causes: { moved: 'Moved', 'path-reused': 'Path reused', unreadable: 'Git folder unreadable' },
    start: 'Assign',
    choices: 'Choose project',
    project: (path: string, count: number) => `${path} · ${count === 1 ? '1 context' : `${count} contexts`}`,
    previous: 'Previous',
    newProject: 'New project',
    confirm: 'Assign',
    cancel: 'Cancel'
  }
}
