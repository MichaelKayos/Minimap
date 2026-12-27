async function job(): Promise<void> {}
void job()
job().catch(() => undefined)
export async function run(): Promise<void> {
  await job()
}
export function word(kind: 'a' | 'b'): string {
  switch (kind) {
    case 'a':
      return 'A'
    case 'b':
      return 'B'
  }
}
