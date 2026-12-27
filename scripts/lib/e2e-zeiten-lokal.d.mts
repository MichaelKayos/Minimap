export declare function ghOutcome(outcome: {
  error?: Error | undefined
  status: number | null
  stdout?: string | null
  stderr?: string | null
}): { stdout: string } | { message: string }
export declare function planDownload(
  id: number,
  view: unknown,
  names: string
): { label: string; artifacts: string[] } | { message: string }
