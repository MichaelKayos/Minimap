export const tasks = {
  undo: 'Undo',
  at: (line: number) => 'Task on line ' + line,
  progress: (done: number, total: number) => done + ' of ' + total + ' complete'
}
