/** Work contexts and worktrees (M15, ticket 75): assignment and working copy. */
export const workContextAssignments = {
  checkouts: 'Worktrees',
  noCheckouts: 'No working copy linked',
  checkout: 'Working copy',
  assignCheckout: 'Assign working copies',
  contexts: 'Linked work contexts',
  noContexts: 'No work context assigned',
  context: 'Work context',
  assign: 'Assign',
  unassign: (name: string) => `Remove assignment to ${name}`,
  statuses: { present: 'Present', missing: 'Missing', replaced: 'Replaced', unknown: 'Not checkable' },
  current: 'Current working copy',
  currentShort: 'Current',
  choose: 'Use as working copy',
  sessionIn: 'Session in',
  currentAt: 'Current working copy:'
}
