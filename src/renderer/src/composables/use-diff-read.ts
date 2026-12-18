import { computed, shallowRef } from 'vue'
import type { GitPatch } from '../../../shared/git/git-bar'
import { diffReadOf, diffShown, sameDiffAnswer, type DiffAnswer, type DiffRead } from '../git-bar/diff-read'
import { latest } from '../util/latest'

/**
 * Liest den Diff eines Feldes (git/06, worktree-management/30): `ask` fragt den
 * Hauptprozess, nur die letzte Antwort zählt, und beim Neulesen bleibt der Stand
 * bis zur Antwort, bei gleichem Inhalt auch danach. `failed` erfährt, wenn die Anfrage selbst scheitert (`git`).
 */
export function useDiffRead<T extends GitPatch, R extends string>(
  ask: () => Promise<DiffAnswer<T, R>>,
  failed: (error: unknown) => void
) {
  const read = shallowRef<DiffRead<T, R | 'git'>>()
  const next = latest()

  async function load(): Promise<void> {
    const current = next()
    let answer: DiffRead<T, R | 'git'>
    try {
      const result = await ask()
      if (current() && sameDiffAnswer(read.value, result)) return
      answer = diffReadOf(result)
    } catch (error) {
      failed(error)
      answer = { kind: 'failed', reason: 'git' }
    }
    if (current()) read.value = answer
  }

  const shown = computed(() => diffShown(read.value))
  return {
    load,
    /** Die Antwort, wenn es einen Diff gibt. */
    answer: computed(() => shown.value.answer),
    view: computed(() => shown.value.view),
    /** Die gezählten Zeilen dazu und weg. */
    counts: computed(() => shown.value.counts),
    truncated: computed(() => shown.value.truncated),
    reason: computed(() => shown.value.reason)
  }
}
