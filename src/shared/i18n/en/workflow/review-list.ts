import type { Messages } from '../../de'
export const reviewList: Messages['workflow']['reviewList'] = {
  count: (n: number) => n + ' to review',
  expand: (name, count) => name + ' · ' + count + ' to review',
  progress: (verified, total) => verified + ' of ' + total + ' verified',
  running: 'Review in progress',
  started: 'Review started',
  waiting: 'Not reviewed',
  outside: 'No longer in the review list',
  recommendation: (word) => 'Review recommends “' + word + '”',
  chip: 'for review',
  title: 'To review',
  empty: 'Nothing to review',
  less: 'Show less',
  more: (count) => 'and ' + count + ' more',
  criteria: (met, total) => met + ' of ' + total + ' criteria',
  since: (when) => 'In review since ' + when,
  unknown: 'Waiting time unknown'
}
