/**
 * Gemeinsame Mindestversion für die Entwicklung (D23). Der Vergleich mit
 * HEAD braucht --no-lazy-fetch, damit Lesen keinen Download auslöst.
 */
const MIN_GIT_VERSION: readonly [number, number] = [2, 45]
export const gitMinimum = MIN_GIT_VERSION.join('.')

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
