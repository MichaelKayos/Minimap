import type { Messages } from '../de'

/** Exchange copy of a work context as Markdown (M15, ticket 67; D15, D26, D29). */
export const workContextExchange: Messages['workContextExchange'] = {
  tab: 'Markdown',
  heading: 'Exchange copy',
  target: 'Checkout',
  noTarget: 'No checkout assigned',
  sections: 'Sections',
  derivations: 'Derived',
  withheld: (privateCount: number, notExported: number) =>
    `Excluded · ${privateCount} private · ${notExported} not cleared for export`,
  masked: (credentials: number, paths: number) =>
    `Entries excluded · ${credentials} with credentials · ${paths} with internal path`,
  refused: (count: number) => (count === 1 ? '1 derived document locked' : `${count} derived documents locked`),
  check: 'Review export',
  write: 'Write file',
  cancel: 'Cancel',
  differences: (count: number) => (count === 1 ? '1 difference' : `${count} differences`),
  states: {
    new: 'New file',
    update: 'Changes',
    same: 'Unchanged',
    protected: 'Protected',
    reconcile: 'Reconcile first'
  },
  causes: {
    foreign: 'Unknown file · reconcile first',
    changed: 'Changed outside · reconcile first',
    uncertain: 'Outcome uncertain · reconcile first',
    link: 'Target is a link'
  },
  changes: { added: 'New', changed: 'Changed', same: 'Unchanged', removed: 'Will be removed' },
  title: 'Title',
  hidden: 'Content hidden',
  unnamed: 'No longer cleared',
  technicalId: 'Technical ID',
  file: 'File',
  next: 'New',
  outcomes: {
    written: (path: string) => `Written · ${path}`,
    uncertain: 'Outcome uncertain · review again',
    failed: 'Not written',
    stopped: {
      target: 'Stopped · target changed',
      file: 'Stopped · file changed',
      content: 'Stopped · content or rights changed',
      protected: 'Stopped · file protected',
      undecided: 'Stopped · decision open',
      withdraw: 'Stopped · removal not confirmed'
    }
  },
  reconcile: {
    importCheck: 'Review import',
    /** Angebot nach einer Änderung der Datei von außen (S-41). */
    offer: 'Apply changes',
    importConfirm: 'Confirm import',
    states: {
      absent: 'No file',
      same: 'Nothing to take over',
      changes: 'Changes from the file',
      manual: 'Manual review',
      protected: 'Protected'
    },
    manual: {
      format: 'Unknown format',
      'other-context': 'File of another work context',
      duplicate: 'Duplicate IDs',
      unmarked: 'Content without ID',
      unknown: 'Unknown IDs'
    },
    unknownBase: 'No common base',
    ignored: (count: number) => (count === 1 ? '1 withheld part skipped' : `${count} withheld parts skipped`),
    changes: {
      added: 'New in the file',
      changed: 'Changed in the file',
      removed: 'Removed in the file',
      conflict: 'Conflict'
    },
    base: 'Common base',
    baseUnknown: 'Base unknown',
    local: 'Local version',
    file: 'File version',
    combine: 'Combine',
    combined: 'Combination',
    absent: 'Not present',
    choices: (name: string) => `Result for ${name}`,
    open: (count: number) => (count === 1 ? '1 decision open' : `${count} decisions open`),
    decided: 'All decided',
    stale: 'Preview outdated · review again',
    withdraw: (count: number) =>
      count === 1
        ? 'Remove 1 section no longer cleared from the file'
        : `Remove ${count} sections no longer cleared from the file`,
    outcomes: {
      imported: (conflicts: number) =>
        conflicts === 0
          ? 'Taken over'
          : `Taken over · ${conflicts} ${conflicts === 1 ? 'conflict' : 'conflicts'} in the content`,
      stopped: {
        target: 'Stopped · target changed',
        file: 'Stopped · file changed',
        content: 'Stopped · content or rights changed',
        undecided: 'Stopped · decision open',
        manual: 'Stopped · manual review needed'
      }
    }
  }
}
