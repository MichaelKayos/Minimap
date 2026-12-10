export function changedArgs(
  argv: string[],
  env?: Record<string, string | undefined>
): { args: string[] } | { error: string }
