/**
 * Die Mindestversion von `git` (ADR 0016, 0017): `worktree add --lock` und
 * `worktree remove` gibt es ab 2.17, `--no-optional-locks` ab 2.15,
 * `status --porcelain=v2` ab 2.11.
 */
const MIN_GIT_VERSION: readonly [number, number] = [2, 17]

/** Die Version aus `git --version`, etwa „git version 2.43.0.windows.1“; sonst nichts. */
export function gitVersionOf(output: string): [number, number] | undefined {
  const found = /^git version (\d+)\.(\d+)/m.exec(output.trim())
  return found ? [Number(found[1]), Number(found[2])] : undefined
}

/** Reicht die Version aus `git --version`? Ist sie nicht lesbar, nicht. */
export function gitVersionSuffices(output: string, minimum = MIN_GIT_VERSION): boolean {
  const version = gitVersionOf(output)
  if (!version) return false
  return version[0] > minimum[0] || (version[0] === minimum[0] && version[1] >= minimum[1])
}
