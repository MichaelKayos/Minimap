export const documentFind = {
  title: 'Find in document',
  headings: 'Headings',
  previous: 'Previous match',
  next: 'Next match',
  close: 'Close search',
  word: 'Whole words',
  regex: 'Regular expression',
  caseSensitive: 'Match case',
  invalid: 'Invalid regular expression',
  timeout: 'The search took too long. Simplify the expression.',
  short: { word: 'W', caseSensitive: 'Aa', regex: '.*' },
  count: (index: number, total: number, limited: boolean) => index + ' of ' + total + (limited ? '+' : ''),
  heading: (level: number, title: string) => 'H' + level + ' · ' + title
}
