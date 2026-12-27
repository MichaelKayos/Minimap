import { ref } from 'vue'
import { followValue } from '../../../shared/contract/follow-value'
import type { OrphanedSandbox, OrphanKeepReply } from '../../../shared/sandbox/orphan'
import { orphanKept, type ActionFailure } from '../start/start-page'
import { latest } from '../util/latest'

/** Woher die verwaisten kommen und wer sie behält; die Startseite reicht API und Store herein. */
interface OrphanServices {
  subscribe: (listener: (list: OrphanedSandbox[]) => void) => () => void
  request: () => Promise<OrphanedSandbox[]>
  foreignWriters: () => Promise<string[]>
  keep: (path: string) => Promise<OrphanKeepReply>
}

/**
 * Die verwaisten Sandboxes der Startseite (sandbox-projekt/06): folgt ihrer Liste, sieht nach Sessions außerhalb und
 * führt „Behalten …“ aus, eines nach dem anderen. Löschen geht wie bei jeder Sandbox (`useSandboxRemoval`).
 */
export function useOrphans(services: OrphanServices) {
  const orphans = ref<OrphanedSandbox[]>([])
  /** Die Pfade, in denen Fremdes arbeitet oder es sich nicht nachsehen lässt. */
  const foreign = ref<ReadonlySet<string>>(new Set())
  /** Diese verschiebt Minimap gerade. */
  const moving = ref<string>()
  const next = latest()

  /** Bis zur neuen Antwort gilt die alte. */
  async function look(): Promise<void> {
    const isLatest = next()
    const found = orphans.value.length > 0 ? await services.foreignWriters().catch(() => []) : []
    if (isLatest()) foreign.value = new Set(found)
  }

  function follow(): () => void {
    return followValue(services.subscribe, services.request, (list) => {
      // Ohne verwaiste bleibt alles, wie es ist: Die Startseite liest sonst jede Änderung zweimal.
      if (list.length > 0 || orphans.value.length > 0) orphans.value = list
    })
  }

  /** Der Hinweis dazu, wenn es einen gibt. */
  async function keep(path: string): Promise<ActionFailure | undefined> {
    if (moving.value !== undefined) return undefined
    moving.value = path
    try {
      return await orphanKept(() => services.keep(path))
    } finally {
      moving.value = undefined
    }
  }

  return { orphans, foreign, moving, look, follow, keep }
}
