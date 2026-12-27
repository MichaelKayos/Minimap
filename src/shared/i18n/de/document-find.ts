export const documentFind = {
  title: 'Im Dokument suchen',
  headings: 'Überschriften',
  previous: 'Vorheriger Treffer',
  next: 'Nächster Treffer',
  close: 'Suche schließen',
  word: 'Ganze Wörter',
  regex: 'Regulärer Ausdruck',
  caseSensitive: 'Groß- und Kleinschreibung',
  invalid: 'Ungültiger regulärer Ausdruck',
  timeout: 'Die Suche dauerte zu lange. Bitte den Ausdruck vereinfachen.',
  short: { word: 'W', caseSensitive: 'Aa', regex: '.*' },
  count: (index: number, total: number, limited: boolean) => index + ' von ' + total + (limited ? '+' : ''),
  heading: (level: number, title: string) => 'H' + level + ' · ' + title
}
