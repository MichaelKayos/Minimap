export const reviewList = {
  count: (n: number) => n + ' zu prüfen',
  expand: (name: string, count: number) => name + ' · ' + count + ' zu prüfen',
  progress: (verified: number, total: number) => verified + ' von ' + total + ' nachgewiesen',
  running: 'Prüfung läuft',
  started: 'Prüfung begonnen',
  waiting: 'Ungeprüft',
  outside: 'Nicht mehr in der Prüfliste',
  recommendation: (word: string) => 'Review empfiehlt „' + word + '“',
  chip: 'zur Prüfung',
  title: 'Zu prüfen',
  empty: 'Nichts zu prüfen',
  less: 'Weniger anzeigen',
  more: (count: number) => 'und ' + count + ' weitere',
  criteria: (met: number, total: number) => met + ' von ' + total + ' Kriterien',
  since: (when: string) => 'Zur Prüfung seit ' + when,
  unknown: 'Wartezeit unbekannt'
}
