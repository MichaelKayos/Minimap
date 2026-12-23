export type Run = { ok: boolean; out: string; err: string }
export type WorktreeContext = {
  cwd: string
  now: () => number
  log: (line: string) => void
  git: (args: string[], options?: { cwd?: string }) => Run
  gh: (args: string[]) => Run
  npmInstall: (cwd: string) => boolean
  fs: {
    exists: (path: string) => boolean
    linkKind: (path: string) => 'none' | 'folder' | 'link'
    unlink: (path: string) => void
    symlink: (target: string, path: string) => void
    mtimeMs: (path: string) => number | undefined
  }
}
export type CommandResult = { ok: boolean; message?: string }
export function openPrs(ctx: WorktreeContext): { number: number; headRefName: string }[]
export function runWorktree(ctx: WorktreeContext, command: string | undefined, rest: string[]): CommandResult
