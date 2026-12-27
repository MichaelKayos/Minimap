export const tasks = {
  undo: 'Rückgängig',
  at: (line: number) => 'Aufgabe in Zeile ' + line,
  progress: (done: number, total: number) => done + ' von ' + total + ' erledigt'
}
