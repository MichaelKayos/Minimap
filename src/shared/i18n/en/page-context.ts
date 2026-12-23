import type { Messages } from '../de'

export const pageContext: Messages['sidebar']['pageContext'] = {
  chip: 'Page',
  include: 'Send page along',
  exclude: 'Do not send page',
  quickActions: 'Quick actions',
  heading: 'What I am looking at:',
  facts: {
    line: (line: number): string => `Line ${line}`,
    selection: (from: number, to: number): string =>
      from === to ? `Selection in line ${from}` : `Selection lines ${from}–${to}`,
    status: (word: string): string => `Status: ${word}`,
    unknownStatus: 'unknown',
    ticket: (ticket: string): string => `Ticket: ${ticket}`,
    filter: (filter: string): string => `Filter: ${filter}`,
    beside: (label: string): string => `Beside: ${label}`,
    base: {
      head: 'against HEAD',
      index: 'in the index',
      worktree: 'in the working folder',
      commit: 'of a commit',
      stash: 'of a stash',
      branch: 'against the branch'
    }
  },
  pages: {
    grid: 'All sessions',
    file: 'File',
    session: 'Session',
    shell: 'Terminal',
    diff: 'Changes',
    run: 'Workflow run',
    board: 'Board',
    features: 'Feature backlog',
    workflows: 'Workflows',
    review: 'Review',
    worktree: 'Worktree',
    page: 'Page'
  },
  actions: {
    explainFile: ['Explain file', 'Explain what this file does and how it relates to the rest.'],
    reviewFile: ['Review file', 'Review this file for bugs, gaps and unclear parts.'],
    reviewDiff: ['Review changes', 'Review these changes for bugs and risks.'],
    commitMessage: ['Suggest commit message', 'Suggest a commit message for these changes.'],
    summarizeSession: ['Summarize session', 'Summarize what has happened in this session so far and what is open.'],
    nextTicket: ['Next ticket', 'Which ticket of this feature should be implemented next, and why?'],
    featureStatus: ['Feature status', 'Summarize the status of this feature: done, open, blocked.'],
    prioritize: ['Order backlog', 'Suggest an order for the visible features.'],
    sessionsStatus: ['Session status', 'Which sessions need me right now, and what is there to do for each?'],
    explainTerminal: ['Explain output', 'Explain the latest output in this terminal.'],
    explainPage: ['Explain page', 'Explain what I see on this page and what I can do here.']
  }
}
