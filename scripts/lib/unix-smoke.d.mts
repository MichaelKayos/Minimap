// Typen für tests/unit/scripts/unix-smoke.test.ts.
export declare function macSmokeProfile(
  work: string,
  breakTerminal: boolean
): {
  project: string
  profile: string
  env: { HOME: string; ZDOTDIR: string; CFFIXED_USER_HOME: string; CLAUDE_CONFIG_DIR: string; PATH: string }
}
export declare function unixProcesses(output: string, group: number, work: string): { pid: number; name: string }[]

export declare function runUnixSmoke(
  program: string,
  breakTerminal: boolean,
  platform: 'linux' | 'darwin',
  launch?: string
): Promise<void>
