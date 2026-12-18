async function job(): Promise<void> {}
job()
setTimeout(job, 10)
export function word(kind: 'a' | 'b' | 'c'): string {
  switch (kind) {
    case 'a':
      return 'A'
    case 'b':
      return 'B'
    default:
      return '?'
  }
}
