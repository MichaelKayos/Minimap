/** Permanently deleting a work context (M15, ticket 72; clickdummy path 10). */
const counted = (one: string, many: string) => (count: number) => (count === 1 ? `1 ${one}` : `${count} ${many}`)

export const workContextDeletion = {
  open: 'Delete permanently …',
  title: 'Delete permanently?',
  counts: {
    revisions: counted('version', 'versions'),
    milestones: counted('milestone', 'milestones'),
    suggestions: counted('open suggestion', 'open suggestions'),
    links: counted('link', 'links'),
    conflicts: counted('open conflict', 'open conflicts'),
    drafts: counted('draft', 'drafts'),
    grants: counted('grant', 'grants'),
    sessions: counted('session', 'sessions'),
    derivations: counted('derived document', 'derived documents'),
    dependents: counted('dependent derived document', 'dependent derived documents')
  },
  consequence:
    'All local content, grants and drafts of this work context are lost. Chats, tickets, external files and Git history remain.',
  archiveInstead: 'Archive instead',
  cancel: 'Cancel',
  confirm: 'Delete permanently',
  /** Exported files (67) stay; removing them is a step of its own. */
  files: (count: number) => (count === 1 ? 'This exported file remains:' : `These ${count} exported files remain:`),
  changed: 'Changed meanwhile · Scope checked again',
  /** The short local success notice; the name is never stored (D45). */
  done: (name: string) => `“${name}” was permanently deleted.`,
  /** An open draft went with the work context another window deleted (S-62); without its name. */
  draftLost: 'Unsaved draft lost · work context deleted',
  /** A reference to a deleted work context, without its former name. */
  removed: 'Source deleted',
  storage: 'Storage',
  restored: {
    state: 'Reapplied after restore',
    contexts: (count: number) => (count === 1 ? '1 work context deleted' : `${count} work contexts deleted`),
    grants: (count: number) => (count === 1 ? '1 grant revoked' : `${count} grants revoked`)
  }
}
