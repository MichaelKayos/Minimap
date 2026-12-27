/**
 * Entwürfe der Pakete (Port `PackageDrafts`, agent-driven-interactions/12) ohne Dateien: Pakete stehen als Texte je
 * Paketordner im Speicher, Inline-HTML wird `index.html`. `refuse` lässt das nächste `stage` scheitern, `skip` gibt
 * dem nächsten Entwurf ausgelassene Dateien mit. `bound` und `discarded` halten fest, was mit Entwürfen geschah.
 */
import type { PackageDrafts, PackageReason, SkipCause } from '../../src/main/ports/interaction-packages'

export function fakePackageDrafts(packages: Record<string, Record<string, string>> = {}) {
  let drafts = 0
  let refusal: PackageReason | undefined
  let skipped: { path: string; cause: SkipCause }[] = []
  const bound: { draftId: string; interactionId: string; version: number }[] = []
  const discarded: string[] = []
  const staged: string[] = []
  const encode = (text: string) => new TextEncoder().encode(text)
  const port: PackageDrafts = {
    async stage(request) {
      const reason = refusal
      refusal = undefined
      if (reason) return { reason }
      const texts = 'inline' in request ? { [request.entry]: request.inline } : packages[request.packagePath]
      if (!texts) return { reason: 'missing' }
      const id = `entwurf-${++drafts}`
      staged.push(id)
      const files = new Map(Object.entries(texts).map(([path, text]) => [path, encode(text)]))
      const draft = { id, root: `/entwuerfe/${id}`, digest: String(drafts).padStart(64, '0'), files, skipped }
      skipped = []
      return draft
    },
    async bind(draftId, { interactionId, version }) {
      bound.push({ draftId, interactionId, version })
      return { root: `/staende/${interactionId}/v${version}`, digest: '0'.repeat(64) }
    },
    async discard(draftId) {
      discarded.push(draftId)
    },
    async sweep() {}
  }
  return {
    ...port,
    bound,
    discarded,
    staged,
    refuse: (reason: PackageReason) => void (refusal = reason),
    skip: (list: { path: string; cause: SkipCause }[]) => void (skipped = list)
  }
}
