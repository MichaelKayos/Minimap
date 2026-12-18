/**
 * Wie eine Zeile im Verlauf der Git-Leiste einen Commit nennt (git/06): ein
 * Pull-Request-Merge mit Nummer und Branch statt „Merge pull request … from …“,
 * die Namen am Commit ohne den aktuellen Branch, der Hash kurz.
 */

/** Ein Commit kurz, wie `git log --oneline` ihn meist zeigt. */
export const shortHash = (hash: string): string => hash.slice(0, 7)

const PULL_REQUEST = /^Merge pull request #(\d+) from (?:[^/\s]+\/)?(\S+)/

/** Nummer und Branch eines Pull-Request-Merges, sonst nichts. */
export function pullRequestOf(subject: string): { number: string; branch: string } | undefined {
  const found = PULL_REQUEST.exec(subject)
  return found ? { number: `#${found[1]}`, branch: found[2]! } : undefined
}

/** Ein Name am Commit; `head` ist der losgelöste `HEAD`, `upstream` der Upstream des Branches. */
interface RefLabel {
  name: string
  kind: 'head' | 'upstream' | 'other'
}

/** Die Namen, die eine Zeile zeigt: der aktuelle Branch steht schon im Kopf der Leiste. */
export function refLabels(refs: readonly string[], branch: string | null, upstream: string | null): RefLabel[] {
  return refs
    .filter((name) => name !== branch)
    .map((name) => ({ name, kind: name === 'HEAD' ? 'head' : name === upstream ? 'upstream' : 'other' }))
}
