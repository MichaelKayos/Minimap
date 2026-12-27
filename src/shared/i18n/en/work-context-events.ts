import type { Messages } from '../de'

/** Work contexts (M15, ticket 62): technical facts, held results and the completion proposal. */
export const workContextEvents: Messages['workContextEvents'] = {
  kinds: {
    test: 'Tests',
    files: 'Changed',
    run: 'Run',
    commit: 'Commit',
    merge: 'Merge',
    ci: 'CI',
    ticket: 'Ticket',
    'feature-done': 'Feature completed',
    blocker: 'Blocker',
    session: 'Session',
    compaction: 'Compaction'
  },
  outcomes: {
    passed: 'passed',
    failed: 'failed',
    completed: 'completed',
    interrupted: 'interrupted',
    unknown: 'result unknown'
  },
  bindings: { target: 'Write target', none: 'Released' },
  states: { applied: 'Applied', held: 'Held', recorded: 'Recorded', discarded: 'Discarded' },
  title: 'Events',
  refresh: 'Update work context',
  refreshing: 'Updating',
  none: 'No events',
  held: (count: number) => (count === 1 ? '1 result held' : `${count} results held`),
  resume: {
    title: 'Continue work',
    skip: 'Without applying',
    take: 'Apply and continue',
    takeOnly: 'Apply',
    skipOnly: 'Discard'
  },
  closing: {
    title: 'Complete work context?',
    causes: { merge: 'Pull request merged', 'feature-done': 'Feature completed' },
    openTasks: (count: number) => (count === 1 ? '1 open task' : `${count} open tasks`),
    openLinks: 'Open references',
    later: 'Later',
    continue: 'Keep working',
    complete: 'Complete'
  }
}
