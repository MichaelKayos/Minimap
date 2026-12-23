export type Worktree = {
  path: string
  head: string
  branch?: string
  detached: boolean
  locked: boolean
  prunable: boolean
  main: boolean
}
export function worktreeFolder(branch: string): string | undefined
export function parseWorktrees(text: string): Worktree[]
export function tidyCandidates(
  worktrees: Worktree[],
  context: {
    root: string
    current: string
    facts: (path: string) => { dirty: boolean; merged: boolean; recent: boolean }
  }
): { path: string; branch?: string; reason: 'merged' | 'prunable' }[]
export function prBranch(pr: number, name: string): string | undefined
export function prOf(
  branch: string | undefined,
  prs: { number: number; headRefName: string }[]
): { number: number; role: 'head' | 'part' } | undefined
export function listLines(
  rows: {
    path: string
    branch?: string
    pr?: { number: number; role: 'head' | 'part' }
    dirty: boolean
    ahead?: number
    behind?: number
  }[],
  root: string
): string[]
