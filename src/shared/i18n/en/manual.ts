import type { ManualMessages } from '../de/manual'

export const manual: ManualMessages = {
  help: { sessions: 'Session status help', first: 'Feature backlog help', move: 'Help moving tickets' },
  home: 'Overview',
  catalog: 'Article list',
  close: 'Close article list',
  english: 'EN',
  fallback: 'This article is only available in English.',
  toc: 'On this page',
  groups: {
    tutorial: 'Tutorials',
    'how-to': 'How-to guides',
    reference: 'Reference',
    explanation: 'Explanation'
  },
  questions: {
    tutorial: 'How do I get started?',
    'how-to': 'How do I complete a task?',
    reference: 'What can I look up?',
    explanation: 'How does the board work?'
  },
  search: 'Search manual',
  clear: 'Clear search',
  empty: 'No results',
  results: (count) => `Articles (${count})`
}
